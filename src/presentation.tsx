import {
  Action,
  ActionPanel,
  Color,
  environment,
  Icon,
  Image,
  launchCommand,
  LaunchType,
  open,
  Widget,
} from "@raycast/api";
import {
  defaultMetrics,
  Device,
  health,
  Machine,
  MachineMetric,
  period,
  quotaLabel,
  remainingPercent,
  summaryWindows,
} from "./model";
import type { RingSettings, RingWindow } from "./provider-rings";
import { meterColor, quotaMeters, quotaWarning } from "./quota-meter";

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

export function CardActions({ id, url, configureUsage }: { id?: string; url?: string; configureUsage?: boolean }) {
  return (
    <ActionPanel>
      {url && <ThreadAction url={url} />}
      <OverviewAction id={id} />
      {configureUsage && (
        <Action
          title="Configure Provider Usage"
          icon={Icon.Gear}
          onAction={() => launchCommand({ name: "configure-rings", type: LaunchType.UserInitiated })}
        />
      )}
    </ActionPanel>
  );
}

const devices: Record<Device, string> = {
  laptop: "devices/laptop.svg",
  desktop: "devices/desktop.svg",
  server: "devices/server.svg",
  linux: "devices/linux.svg",
  cloud: "devices/cloud.svg",
  "mac-mini": "devices/mac-mini.svg",
  "mac-studio": "devices/mac-studio.svg",
};

export function deviceIcon(device: Device = "server", tintColor: Color.ColorLike = Color.PrimaryText) {
  return { source: devices[device] ?? devices.server, tintColor };
}

const logos = new Map<string, Image.ImageLike>([
  ["codex", { source: "providers/codex.svg", tintColor: Color.PrimaryText }],
  ["claudeAgent", { source: "providers/claude.svg", tintColor: "#D97757" }],
  ["antigravity", "providers/antigravity.png"],
  ["gemini", "providers/gemini.png"],
  ["anthropic", { source: "providers/anthropic.svg", tintColor: Color.PrimaryText }],
  ["ollama", { source: "providers/ollama.svg", tintColor: Color.PrimaryText }],
  ["openrouter", { source: "providers/openrouter.svg", tintColor: Color.PrimaryText }],
]);

export function providerIcon(driver: string, fallback = Icon.Gauge) {
  return logos.get(driver === "openai" ? "codex" : driver) ?? { source: fallback, tintColor: Color.SecondaryText };
}

function needsConnection(machine: Machine) {
  return !machine.local && !machine.connected;
}

export function machineIcon(machine: Machine) {
  const { status } = health(machine);
  const color = status === "Inactive" ? Color.SecondaryText : status === "Overloaded" ? Color.Red : Color.Green;
  const detail = needsConnection(machine) ? "Not connected · Click to connect" : status;
  return { value: deviceIcon(machine.device, color), tooltip: machine.name + " · " + detail };
}

// Raycast lines accessories up in columns across rows, so every machine gets the same
// columns, and each icon has its own column so digit counts don't shift it.
export function metrics(machine: Machine, selected: MachineMetric[] = defaultMetrics): Widget.Accessory[] {
  const h = health(machine);
  const unavailable = needsConnection(machine)
    ? "Not connected · Connect in T3 Code Activity"
    : !machine.online
      ? "Offline"
      : undefined;
  const reading = (value: string, alert = parseInt(value) >= 90) =>
    unavailable ? "—" : { value, color: alert ? Color.Red : Color.SecondaryText };
  const readings: Record<MachineMetric, [Icon | Image.Asset, string, Widget.Text]> = {
    cpu: [Icon.ComputerChip, "CPU usage", reading(h.cpu)],
    memory: ["memory.svg", "Memory used", reading(h.ram)],
    diskUsage: [Icon.HardDrive, "Disk used", reading(h.disk)],
    diskSpace: [Icon.HardDrive, "Free disk space", reading(h.diskFree, false)],
    threads: [
      Icon.SpeechBubble,
      "Active threads",
      unavailable ? "—" : { value: String(h.running ?? "—"), color: h.running ? Color.Green : Color.SecondaryText },
    ],
  };
  return selected.flatMap((key) => {
    const [icon, label, text] = readings[key];
    const tooltip = unavailable ? label + " · " + unavailable : label;
    return [
      {
        // The bundled RAM glyph needs a tint; built-in icons already use the accessory color.
        icon: unavailable || key === "memory" ? { source: icon, tintColor: Color.SecondaryText } : icon,
        tooltip,
      },
      { text: typeof text === "string" ? { value: text, color: Color.SecondaryText } : text, tooltip },
    ];
  });
}

export const workingSpinner = "working.svg";

export function quotaText(w: RingWindow, suffix = "") {
  const left = remainingPercent(w);
  const warning = quotaWarning(left);
  return {
    value: Math.round(w.totalLeft ?? left) + "%" + suffix,
    color: warning === "red" ? Color.Red : warning === "orange" ? Color.Orange : Color.PrimaryText,
  };
}

export function quotas(
  windows: RingWindow[],
  hint: string,
  spinner?: Image.ImageLike,
  settings?: RingSettings,
): Widget.Accessory[] {
  const accessories: Widget.Accessory[] = spinner ? [{ icon: spinner, tooltip: "Working" }] : [];
  if (!windows.length) return [...accessories, { text: hint }];
  const summary: RingWindow[] = windows[0]?.breakdown ? windows : summaryWindows(windows);
  const { style, colors, textColors } = settings ?? {};
  const meters =
    style && style !== "none" ? quotaMeters(style, summary.map(remainingPercent), environment.appearance, colors) : [];
  if (style === "nested") {
    const tooltip = summary
      .map((w, i) => (i === 0 ? "Outer" : "Inner") + " · " + period(w) + " · " + quotaText(w).value + " left")
      .join("\n");
    accessories.push({ icon: meters[0], tooltip });
  }
  for (const [i, w] of summary.entries()) {
    const text = quotaText(w);
    const unit = period(w);
    const tooltip =
      quotaLabel(w) +
      " · " +
      text.value +
      " left" +
      (w.breakdown ? " " + w.breakdown : "") +
      (w.resetsAt ? " · Resets " + new Date(w.resetsAt).toLocaleString() : "");
    if (unit.length <= 5) accessories.push({ text: { value: unit, color: Color.SecondaryText }, tooltip });
    // Keep icons and text separate so changing digit counts don't move the rings.
    if (style === "rings") accessories.push({ icon: meters[i], tooltip });
    const left = remainingPercent(w);
    const custom = textColors?.[i];
    const color = quotaWarning(left)
      ? text.color
      : custom || (style === "nested" ? meterColor(left, i, environment.appearance, colors) : text.color);
    accessories.push({ text: { value: text.value, color }, tooltip });
  }
  return accessories;
}
