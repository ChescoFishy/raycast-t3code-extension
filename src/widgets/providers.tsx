import { Color, Icon, Widget } from "@raycast/api";
import { providerRows } from "../model";
import { CardActions, quotas, usePulse } from "../presentation";
import { useActivity } from "../use-activity";

export default function Providers() {
  const { machines, loading, error } = useActivity("providers");
  const rows = providerRows(machines).slice(0, 12);
  const pulse = usePulse(rows.some((p) => p.active));
  return (
    <Widget.List layout="rows" isLoading={loading} actions={<CardActions />}>
      <Widget.EmptyState title={error ?? "No providers enabled"} />
      {rows.map((p) => (
        <Widget.List.Item
          key={p.id}
          id={p.id}
          title={p.name}
          icon={{
            value: p.active ? pulse : { source: Icon.Gauge, tintColor: Color.SecondaryText },
            tooltip: (p.active ? "Working · " : "") + p.machine,
          }}
          accessories={quotas(p.windows, p.hint)}
          actions={<CardActions id={p.id} />}
        />
      ))}
    </Widget.List>
  );
}
