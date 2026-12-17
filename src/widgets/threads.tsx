import { useEffect, useMemo, useState } from "react";
import { Color, getPreferenceValues, Icon, Widget } from "@raycast/api";
import { elapsedTime, threadRows } from "../model";
import { CardActions, deviceIcon, providerIcon, workingSpinner } from "../presentation";
import { projectIcon, subagentIcon } from "../project-icon";
import { useActivity } from "../use-activity";

export default function Threads() {
  const { machines, loading, error } = useActivity("threads");
  // The elapsed-time timer re-renders every second. Only rebuild rows when machines change.
  const rows = useMemo(() => threadRows(machines).slice(0, 6), [machines]);
  const { showProjectIcon, showLocalDevice, showRemoteDevices } = getPreferenceValues<Preferences.Widgets.Threads>();
  const [now, setNow] = useState(Date.now);
  const timing = rows.some((t) => t.startedAt);
  useEffect(() => {
    if (!timing) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [timing]);
  return (
    <Widget.List layout="rows" isLoading={loading} actions={<CardActions url={rows[0]?.url} />}>
      <Widget.EmptyState title={error ?? (loading ? "Checking threads…" : "No active threads")} />
      {rows.map((t) => {
        const accessories: Widget.Accessory[] = [];
        if (t.local ? showLocalDevice : showRemoteDevices)
          accessories.push({ icon: deviceIcon(t.device), tooltip: t.machine });
        if (t.subagents > 0)
          accessories.push({
            icon: subagentIcon,
            text: String(t.subagents),
            tooltip: t.subagents === 1 ? "1 subagent running" : t.subagents + " subagents running",
          });
        const elapsed = elapsedTime(t.startedAt, now);
        if (t.input) accessories.push({ text: { value: t.input, color: Color.Orange }, tooltip: t.machine });
        if (!t.input || elapsed)
          accessories.push({ icon: workingSpinner, text: elapsed, tooltip: "Working on " + t.machine });
        accessories.push({ icon: providerIcon(t.model.brand, Icon.ComputerChip), tooltip: t.model.label });
        return (
          <Widget.List.Item
            key={t.id}
            id={t.id}
            icon={
              showProjectIcon && t.project
                ? { value: projectIcon(t.project, t.favicon), tooltip: t.project.title }
                : undefined
            }
            title={t.name}
            accessories={accessories}
            actions={<CardActions url={t.url} />}
          />
        );
      })}
    </Widget.List>
  );
}
