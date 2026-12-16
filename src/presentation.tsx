import { Action, ActionPanel, Color, Icon, launchCommand, LaunchType, open, Widget } from "@raycast/api";
import { useEffect, useState } from "react";
import { health, Machine, Quota, summaryWindows } from "./model";

export function OverviewAction({ id }: { id?: string }) {
  return (
    <Action
      title="Show T3 Code Activity"
      icon={Icon.List}
      onAction={() =>
        launchCommand({
          name: "overview",
          type: LaunchType.UserInitiated,
          context: { id },
        })
      }
    />
  );
}

export function ThreadAction({ url }: { url: string }) {
  return <Action title="Open Thread in T3 Code" icon="icon.png" onAction={() => open(url)} />;
}

export function CardActions({ id, url }: { id?: string; url?: string }) {
  return (
    <ActionPanel>
      {url && <ThreadAction url={url} />}
      <OverviewAction id={id} />
    </ActionPanel>
  );
}

export function machineIcon(machine: Machine) {
  const { status } = health(machine);
  const tintColor = status === "Inactive" ? "#98989F" : status === "Overloaded" ? Color.Red : Color.Green;
  return { value: { source: Icon.CircleFilled, tintColor }, tooltip: status };
}

export function metrics(machine: Machine) {
  const { cpu, ram, running } = health(machine);
  return [
    { icon: Icon.ComputerChip, text: cpu, tooltip: "CPU utilization" },
    { icon: Icon.MemoryStick, text: ram, tooltip: "Memory used" },
    { icon: Icon.SpeechBubble, text: String(running ?? "—"), tooltip: "Running threads" },
  ];
}

const frames = [
  Icon.StackedBars1,
  Icon.StackedBars2,
  Icon.StackedBars3,
  Icon.StackedBars4,
  Icon.StackedBars3,
  Icon.StackedBars2,
];
export function usePulse(active: boolean) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setFrame((n) => (n + 1) % frames.length), 210);
    return () => clearInterval(timer);
  }, [active]);
  return { source: frames[frame], tintColor: Color.Green };
}

export function quotaText(w: Quota) {
  return {
    value: Math.round(w.usedPercent) + "%",
    color: w.usedPercent >= 90 ? Color.Red : w.usedPercent >= 75 ? Color.Orange : Color.PrimaryText,
  };
}

export function quotas(windows: Quota[], hint: string): Widget.Accessory[] {
  if (!windows.length) return [{ text: hint }];
  return summaryWindows(windows).map((w) => {
    const unit =
      ({ session: "Session", weekly: "Week", monthly: "Month" } as Record<string, string>)[w.kind] ?? w.label;
    return {
      text: { ...quotaText(w), value: unit + " " + quotaText(w).value },
      tooltip: w.label + " used" + (w.resetsAt ? " · Resets " + new Date(w.resetsAt).toLocaleString() : ""),
    };
  });
}
