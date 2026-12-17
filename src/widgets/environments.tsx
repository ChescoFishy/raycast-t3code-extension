import { getPreferenceValues, Widget } from "@raycast/api";
import { useMemo } from "react";
import { useHiddenMachines } from "../hidden-machines";
import { arrangeMachines, chosenMetrics } from "../model";
import { CardActions, machineIcon, metrics } from "../presentation";
import { useActivity } from "../use-activity";

export default function Environments() {
  const { machines, loading, error } = useActivity("environments");
  const { metric1, metric2, metric3, connectedFirst } = getPreferenceValues<Preferences.Widgets.Environments>();
  const { hidden } = useHiddenMachines("environments", machines);
  const selected = chosenMetrics([metric1, metric2, metric3]);
  const shown = useMemo(() => arrangeMachines(machines, connectedFirst, hidden), [machines, connectedFirst, hidden]);
  return (
    <Widget.List layout="rows" isLoading={loading || !hidden} actions={<CardActions hideEnvironments />}>
      <Widget.EmptyState title={error ?? "No environments"} />
      {shown.slice(0, 12).map((m) => (
        <Widget.List.Item
          key={m.id}
          id={m.id}
          title={m.name}
          icon={machineIcon(m)}
          accessories={metrics(m, selected)}
          actions={<CardActions id={m.id} hideEnvironments />}
        />
      ))}
    </Widget.List>
  );
}
