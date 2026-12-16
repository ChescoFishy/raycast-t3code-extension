import { Color, Icon, Widget } from "@raycast/api";
import { threadRows } from "../model";
import { CardActions } from "../presentation";
import { useActivity } from "../use-activity";

export default function Threads() {
  const { machines, loading, error } = useActivity("threads");
  const rows = threadRows(machines);
  return (
    <Widget.List layout="rows" isLoading={loading} actions={<CardActions url={rows[0]?.url} />}>
      <Widget.EmptyState title={error ?? ""} />
      {rows.slice(0, 12).map((t) => {
        const color = t.input ? Color.Orange : Color.Blue;
        return (
          <Widget.List.Item
            key={t.id}
            id={t.id}
            icon={{
              value: { source: t.input ? Icon.SpeechBubbleImportant : Icon.CircleProgress, tintColor: color },
              tooltip: t.machine,
            }}
            title={t.name}
            accessories={[{ text: { value: t.input ?? "Working", color }, tooltip: t.machine }]}
            actions={<CardActions url={t.url} />}
          />
        );
      })}
    </Widget.List>
  );
}
