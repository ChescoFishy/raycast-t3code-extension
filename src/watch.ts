import type { Peer } from "./connection";
import type { Machine, Provider, Resources, Source, Thread } from "./model";
import { Rpc, Session } from "./rpc";

export type View = "threads" | "providers" | "environments" | "overview";
export type ShellEvent =
  | { kind: "snapshot"; snapshot: { threads: Thread[] }; resolvedRepositoryIdentityRoots?: string[] }
  | { kind: "thread.updated"; location: string; thread: Thread }
  | { kind: "thread.patched"; location: string; threadId: string; patch: Partial<Thread> }
  | { kind: "thread.removed"; threadId: string };

type ConfigEvent =
  | { type: "snapshot"; config: { providers: Provider[] } }
  | { type: "providerStatuses"; payload: { providers: Provider[] } }
  | { type: "usageLimitSourcesUpdated"; payload: { sources: Source[] } }
  | { type: "hostPressureUpdated"; payload: Record<string, unknown> };

export function applyShell(threads: Map<string, Thread>, event: ShellEvent) {
  switch (event.kind) {
    case "snapshot":
      // T3 also sends project-only metadata snapshots with no thread rows.
      if (event.resolvedRepositoryIdentityRoots && !event.snapshot.threads.length) return false;
      threads.clear();
      for (const t of event.snapshot.threads) threads.set(t.id, t);
      break;
    case "thread.updated":
      if (event.location === "active") threads.set(event.thread.id, event.thread);
      else threads.delete(event.thread.id);
      break;
    case "thread.patched": {
      const prior = threads.get(event.threadId);
      if (event.location !== "active") threads.delete(event.threadId);
      else if (prior) threads.set(event.threadId, { ...prior, ...event.patch });
      break;
    }
    case "thread.removed":
      threads.delete(event.threadId);
      break;
    default:
      return false;
  }
  return true;
}

export function watch(
  session: Session,
  view: View,
  update: (patch: Partial<Machine>) => void,
  offline: (unauthorized: boolean) => void,
  onLinks?: (links: Peer[]) => void,
) {
  const timers: NodeJS.Timeout[] = [];
  const monitor = view === "environments" || view === "overview";
  let stopped = false;
  const threads = new Map<string, Thread>();
  function publish(patch: Partial<Machine>) {
    if (!stopped) update({ online: true, connected: true, ...patch });
  }

  const rpc = new Rpc(
    session,
    (client) => {
      client.subscribe<ShellEvent>(
        "orchestration.subscribeShell",
        { omitIdleSubagents: true, omitOlderSettled: true },
        (event) => {
          if (applyShell(threads, event)) publish({ threads: [...threads.values()] });
        },
      );
      if (view !== "threads") {
        client.subscribe<ConfigEvent>(
          "subscribeServerConfig",
          {
            omitKeybindings: true,
            workspaceSnapshotsOnDemand: true,
            providerCatalogsOnDemand: true,
            usageLimitSources: view !== "environments",
            hostPressure: monitor,
          },
          (event) => {
            switch (event.type) {
              case "snapshot":
                publish({ providers: event.config.providers });
                break;
              case "providerStatuses":
                publish({ providers: event.payload.providers });
                break;
              case "usageLimitSourcesUpdated":
                publish({ sources: event.payload.sources });
                break;
              case "hostPressureUpdated":
                publish({ severe: Object.values(event.payload).includes("severe") });
                break;
            }
          },
        );
      }
      if (monitor) {
        const sample = () =>
          client.request<Resources>("server.getHostResources", {}, 4500).then(
            (resources) => publish({ resources }),
            () => publish({ resources: undefined }),
          );
        void sample();
        timers.push(setInterval(sample, 5000));
      }
      if (onLinks) {
        const discover = () =>
          client.request<{ links: Peer[] }>(monitor ? "peerLinks.list" : "peerLinks.names").then(
            ({ links }) => {
              if (!stopped) onLinks(links);
            },
            () => {
              // Keep the last known peers during a transient discovery failure.
            },
          );
        void discover();
        timers.push(setInterval(discover, 30000));
      }
    },
    (unauthorized) => {
      timers.forEach(clearInterval);
      if (!stopped) offline(unauthorized);
      stopped = true;
    },
  );
  return () => {
    stopped = true;
    timers.forEach(clearInterval);
    rpc.close();
  };
}
