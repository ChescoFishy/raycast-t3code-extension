import { getPreferenceValues, Widget } from "@raycast/api";
import { chosenMetrics } from "../model";
import { CardActions, machineIcon, metrics } from "../presentation";
import { useActivity } from "../use-activity";

export default function Environments() {
  const { machines, loading, error } = useActivity("environments");
  const { metric1, metric2, metric3 } = getPreferenceValues<Preferences.Widgets.Environments>();
  const selected = chosenMetrics([metric1, metric2, metric3]);
  return (
    <Widget.List layout="rows" isLoading={loading} actions={<CardActions />}>
      <Widget.EmptyState title={error ?? "No environments"} />
      {machines.slice(0, 12).map((m) => (
        <Widget.List.Item
          key={m.id}
          id={m.id}
          title={m.name}
          icon={machineIcon(m)}
          accessories={metrics(m, selected)}
          actions={<CardActions id={m.id} />}
        />
      ))}
    </Widget.List>
  );
}
