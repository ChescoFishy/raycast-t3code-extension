export interface Thread {
  id: string;
  title: string;
  providerInstanceId: string;
  updatedAt: string;
  status: string;
  blockedOnThreadWait?: boolean;
  interactionMode?: string;
  activityRunStatus?: string | null;
  pendingRuntimeRequest?: { kind: string; blocking?: boolean; createdAt: string } | null;
  pendingGuestMessageCount?: number;
  hasActionableProposedPlan?: boolean;
  archivedAt?: string | null;
  deletedAt?: string | null;
}

export interface Quota {
  kind: string;
  label: string;
  usedPercent: number;
  resetsAt?: string;
}

interface Limits {
  windows: Quota[];
  needsUsageAccess?: boolean;
  unavailable?: unknown;
}

export interface Provider {
  instanceId: string;
  displayName?: string;
  driver: string;
  enabled: boolean;
  usageLimits?: Limits;
}

export interface Source {
  id: string;
  label: string;
  accounts: { id: string; driver: string; usageLimits: Limits }[];
  quotaAccounts?: { id: string; label: string; providerInstanceId?: string; windows: Quota[] }[];
}

export interface Resources {
  cpuUtilization: number | null;
  totalMemoryBytes: number;
  availableMemoryBytes: number;
}

export interface Machine {
  id: string;
  name: string;
  online: boolean;
  local?: boolean;
  connected?: boolean;
  threads?: Thread[];
  providers?: Provider[];
  sources?: Source[];
  resources?: Resources;
  severe?: boolean;
}

function needsInput(t: Thread) {
  const kind = t.pendingRuntimeRequest?.kind;
  if (kind === "auth_refresh") return "Sign in";
  if (kind === "user_input" || kind === "mcp-elicitation") return "Input";
  if (kind && kind !== "dynamic_tool_call") return "Approval";
  if (t.pendingGuestMessageCount) return "Review";
  if (t.hasActionableProposedPlan && t.interactionMode === "plan" && !working(t)) return "Plan";
}

export function working(t: Thread) {
  if (t.archivedAt || t.deletedAt || t.blockedOnThreadWait) return false;
  if (
    t.pendingRuntimeRequest &&
    t.pendingRuntimeRequest.kind !== "dynamic_tool_call" &&
    t.pendingRuntimeRequest.blocking !== false
  )
    return false;
  return ["preparing", "starting", "running", "waiting"].includes(t.activityRunStatus ?? t.status);
}

export function threadRows(machines: Machine[]) {
  const rows = machines
    .filter((m) => m.online)
    .flatMap((m) =>
      (m.threads ?? []).flatMap((t) => {
        if (t.archivedAt || t.deletedAt) return [];
        const input = needsInput(t);
        if (!input && !working(t)) return [];
        return [
          {
            id: m.id + "/" + t.id,
            name: t.title || "Untitled thread",
            machine: m.name,
            input,
            time: t.pendingRuntimeRequest?.createdAt ?? t.updatedAt,
            url: "t3code://threads/" + encodeURIComponent(m.id) + "/" + encodeURIComponent(t.id),
          },
        ];
      }),
    );
  const waiting = rows.filter((row) => row.input);
  return (waiting.length ? waiting : rows).sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
}

export function providerRows(machines: Machine[]) {
  return machines
    .filter((m) => m.online)
    .flatMap((m) => {
      const busy = new Set(m.threads?.filter(working).map((t) => t.providerInstanceId));
      const row = (id: string, name: string, limits?: Limits, instanceId?: string) => ({
        id: m.id + "/" + id,
        name,
        machine: m.name,
        active: !!instanceId && busy.has(instanceId),
        windows: (limits?.windows ?? []).filter((w) => Number.isFinite(w.usedPercent)),
        hint: limits?.needsUsageAccess ? "Allow usage" : limits?.unavailable ? "Unavailable" : "No limits",
      });
      const providers = (m.providers ?? [])
        .filter((p) => p.enabled || busy.has(p.instanceId))
        .map((p) => row(p.instanceId, p.displayName || p.driver, p.usageLimits, p.instanceId));
      for (const source of m.sources ?? []) {
        source.accounts.forEach((a, i) =>
          providers.push(
            row(source.id + "/account/" + a.id, source.label + " · " + a.driver + " " + (i + 1), a.usageLimits),
          ),
        );
        for (const a of source.quotaAccounts ?? []) {
          providers.push(row(source.id + "/quota/" + a.id, a.label, { windows: a.windows }, a.providerInstanceId));
        }
      }
      return providers;
    })
    .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
}

// Multiple model-specific limits may share a window. Surface the most used one.
export function summaryWindows(windows: Quota[]) {
  const byKind = new Map<string, Quota>();
  for (const window of windows) {
    const key = window.kind === "other" ? window.label : window.kind;
    if ((byKind.get(key)?.usedPercent ?? -1) < window.usedPercent) byKind.set(key, window);
  }
  return [...byKind.values()].slice(0, 2);
}

export function health(m: Machine) {
  const r = m.online ? m.resources : undefined;
  const cpu = r?.cpuUtilization;
  const ram = r && r.totalMemoryBytes > 0 ? 1 - r.availableMemoryBytes / r.totalMemoryBytes : null;
  const overloaded = m.severe || (cpu ?? 0) >= 0.9 || (ram ?? 0) >= 0.9;
  return {
    status: !m.online ? "Inactive" : overloaded ? "Overloaded" : "Active",
    cpu: percent(cpu),
    ram: percent(ram),
    running: m.online ? m.threads?.filter(working).length : undefined,
  };
}

function percent(value?: number | null) {
  return value != null && Number.isFinite(value) ? Math.round(100 * Math.min(1, Math.max(0, value))) + "%" : "—";
}
