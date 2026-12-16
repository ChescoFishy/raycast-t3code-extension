import { Action, ActionPanel, Form, Icon, popToRoot, showToast, Toast } from "@raycast/api";
import { memo, useState } from "react";
import { providerRows } from "./model";
import { providerIcon } from "./presentation";
import {
  accountLabels,
  defaults,
  providerKey,
  providerName,
  ProviderRow,
  RingSettings,
  selectedRows,
  UsagePool,
} from "./provider-rings";

import { saveSettings, useRingSettings } from "./ring-settings";
import { useActivity } from "./use-activity";

const swatches = new Map([
  ["#7dcafb", "Sky"],
  ["#618fff", "Blue"],
  ["#baa5ff", "Lavender"],
  ["#a274ff", "Purple"],
  ["#fa8dc5", "Pink"],
  ["#fc7979", "Coral"],
  ["#ffa958", "Orange"],
  ["#f7d75c", "Yellow"],
  ["#9dde64", "Lime"],
  ["#54d699", "Green"],
  ["#4adbd3", "Teal"],
  ["#acb4c5", "Silver"],
]);

function ColorField({
  title,
  automatic,
  id,
  value,
  onChange,
}: {
  title: string;
  automatic: string;
  id: string;
  value: string;
  onChange: (color: string) => void;
}) {
  const [custom, setCustom] = useState(!!value && !swatches.has(value));
  return (
    <>
      <Form.Dropdown
        id={id}
        title={title}
        value={custom ? "custom" : value || "auto"}
        onChange={(v) => {
          setCustom(v === "custom");
          if (v !== "custom") onChange(v === "auto" ? "" : v);
        }}
      >
        <Form.Dropdown.Item value="auto" title={automatic} icon={Icon.Circle} />
        {[...swatches].map(([hex, name]) => (
          <Form.Dropdown.Item key={hex} value={hex} title={name} icon={{ source: Icon.CircleFilled, tintColor: hex }} />
        ))}
        <Form.Dropdown.Item value="custom" title="Custom Hex" icon={Icon.Pencil} />
      </Form.Dropdown>
      {custom && (
        <Form.TextField id={id + "Hex"} title="Hex color" placeholder="#38BDF8" value={value} onChange={onChange} />
      )}
    </>
  );
}

type AccountOption = ProviderRow & { identity: string };
const emptyPool: UsagePool = { name: "", accounts: [] };

function PoolFields({
  index,
  pool,
  options,
  missing,
  update,
}: {
  index: number;
  pool: UsagePool;
  options: { id: string; driver: string; title: string }[];
  missing: string[];
  update: (change: Partial<UsagePool>) => void;
}) {
  return (
    <>
      <Form.TextField
        id={"poolName" + index}
        title={"Pool " + (index + 1)}
        placeholder="Name, e.g. Claude Max"
        value={pool.name}
        onChange={(name) => update({ name })}
      />
      <Form.TagPicker
        id={"poolMembers" + index}
        title="Members"
        placeholder="Select accounts"
        value={pool.accounts}
        onChange={(accounts) => update({ accounts })}
      >
        {options.map((o) => (
          <Form.TagPicker.Item key={o.id} value={o.id} title={o.title} icon={providerIcon(o.driver)} />
        ))}
        {missing.map((id, i) => (
          <Form.TagPicker.Item
            key={id}
            value={id}
            title={"Offline or filtered account " + (i + 1)}
            icon={Icon.Circle}
          />
        ))}
      </Form.TagPicker>
    </>
  );
}

function Editor({ rows, initial, loading }: { rows: AccountOption[]; initial: RingSettings; loading: boolean }) {
  const [style, setStyle] = useState(initial.style);
  const [pools, setPools] = useState(initial.pools);
  const [firstText, setFirstText] = useState(initial.textColors[0]);
  const [secondText, setSecondText] = useState(initial.textColors[1]);
  const [providers, setProviders] = useState(initial.providers);
  const [grouping, setGrouping] = useState(initial.grouping);
  const [calculation, setCalculation] = useState(initial.calculation);
  const [first, setFirst] = useState(initial.colors[0]);
  const [second, setSecond] = useState(initial.colors[1]);
  const [weights, setWeights] = useState<Record<string, string>>({});
  const options = [...new Set([...rows.map(providerKey), ...initial.providers])].sort();
  const selected = selectedRows(rows, providers);
  const labels = accountLabels(selected);
  const weighted = grouping !== "separate" && calculation === "weighted";

  const poolFields =
    pools.length < 6 && (!pools.length || pools[pools.length - 1].accounts.length) ? [...pools, emptyPool] : pools;
  function updatePool(index: number, change: Partial<UsagePool>) {
    setPools((current) => {
      const next = [...current];
      next[index] = { ...(current[index] ?? emptyPool), ...change };
      return next;
    });
  }
  function accountTitle(row: AccountOption) {
    return labels.get(row.id) + " · " + (row.identity || row.machine);
  }

  async function save() {
    const colors: RingSettings["colors"] = style === "none" ? initial.colors : [first.trim(), second.trim()];
    const textColors: RingSettings["textColors"] = [firstText.trim(), secondText.trim()];
    if ([...colors, ...textColors].some((c) => c && !/^#[0-9a-f]{6}$/i.test(c))) {
      await showToast({ style: Toast.Style.Failure, title: "Use a six-digit hex color such as #38BDF8" });
      return;
    }
    const overrides = { ...initial.weights };
    if (weighted) {
      for (const row of selected) {
        const raw = weights[row.id];
        if (raw === undefined) continue;
        if (!raw.trim()) delete overrides[row.id];
        else if (!Number.isFinite(Number(raw)) || Number(raw) <= 0 || Number(raw) > 1000000) {
          await showToast({
            style: Toast.Style.Failure,
            title: "Enter a positive weight up to 1,000,000",
            message: labels.get(row.id),
          });
          return;
        } else overrides[row.id] = Number(raw);
      }
    }
    const named = pools.filter((p) => p.accounts.length).map((p) => ({ ...p, name: p.name.trim() }));
    if (grouping === "pools" && named.some((p) => !p.name)) {
      await showToast({ style: Toast.Style.Failure, title: "Name each pool that has accounts" });
      return;
    }
    await saveSettings({
      style,
      providers,
      grouping,
      calculation,
      weights: overrides,
      colors,
      textColors,
      pools: grouping === "pools" ? named : initial.pools,
    });
    await showToast({ style: Toast.Style.Success, title: "Provider usage saved" });
    await popToRoot();
  }
  return (
    <Form
      navigationTitle="Configure Provider Usage"
      isLoading={loading}
      actions={
        <ActionPanel>
          <Action.SubmitForm title="Save Usage Settings" onSubmit={save} />
          <Action
            title="Restore Defaults"
            icon={Icon.ArrowCounterClockwise}
            onAction={async () => {
              await saveSettings(defaults);
              await showToast({ style: Toast.Style.Success, title: "Provider usage reset" });
              await popToRoot();
            }}
          />
        </ActionPanel>
      }
    >
      <Form.Dropdown id="style" title="Display" value={style} onChange={(v) => setStyle(v as RingSettings["style"])}>
        <Form.Dropdown.Item value="none" title="Percentages only" />
        <Form.Dropdown.Item value="rings" title="Twin rings" />
        <Form.Dropdown.Item value="nested" title="Nested rings" />
      </Form.Dropdown>
      <Form.TagPicker
        id="providers"
        title="Providers"
        placeholder="All providers"
        value={providers}
        onChange={setProviders}
      >
        {options.map((key) => (
          <Form.TagPicker.Item key={key} value={key} title={providerName(key)} icon={providerIcon(key)} />
        ))}
      </Form.TagPicker>
      <Form.Dropdown
        id="grouping"
        title="Accounts"
        value={grouping}
        onChange={(v) => setGrouping(v as RingSettings["grouping"])}
      >
        <Form.Dropdown.Item value="separate" title="One row per account" />
        <Form.Dropdown.Item value="pools" title="Custom pools" />
        <Form.Dropdown.Item value="provider" title="One row per provider" />
        <Form.Dropdown.Item value="all" title="One row for all selected accounts" />
      </Form.Dropdown>
      {grouping !== "separate" && (
        <Form.Dropdown
          id="calculation"
          title="Quota left"
          value={calculation}
          onChange={(v) => setCalculation(v as RingSettings["calculation"])}
        >
          <Form.Dropdown.Item value="weighted" title="Weight by subscription (0–100%)" />
          <Form.Dropdown.Item value="sum" title="Add percentages (100% per account)" />
        </Form.Dropdown>
      )}
      {grouping === "pools" && (
        <>
          <Form.Separator />
          <Form.Description
            title="Custom pools"
            text="Name a pool and select its members to add another pool. Other accounts stay separate. Clear all members to remove a pool. Up to six rows are shown."
          />
          {poolFields.map((pool, index) => {
            const taken = new Set(pools.flatMap((p, i) => (i === index ? [] : p.accounts)));
            const visible = selected.filter((row) => !taken.has(row.id));
            const missing = pool.accounts.filter((id) => !visible.some((row) => row.id === id));
            return (
              <PoolFields
                key={index}
                index={index}
                pool={pool}
                options={visible.map((row) => ({ id: row.id, driver: row.driver, title: accountTitle(row) }))}
                missing={missing}
                update={(change) => updatePool(index, change)}
              />
            );
          })}
        </>
      )}
      <Form.Separator />
      {style !== "none" && (
        <>
          <ColorField
            title={style === "nested" ? "Outer ring" : "First ring"}
            automatic="Default (Sky)"
            id="first"
            value={first}
            onChange={setFirst}
          />
          <ColorField
            title={style === "nested" ? "Inner ring" : "Second ring"}
            automatic="Default (Lavender)"
            id="second"
            value={second}
            onChange={setSecond}
          />
        </>
      )}
      <ColorField
        title="First percentage"
        automatic={style === "nested" ? "Match outer ring" : "Default text"}
        id="firstText"
        value={firstText}
        onChange={setFirstText}
      />
      <ColorField
        title="Second percentage"
        automatic={style === "nested" ? "Match inner ring" : "Default text"}
        id="secondText"
        value={secondText}
        onChange={setSecondText}
      />
      <Form.Description text="Low quota turns orange at 25% and red at 10%. Hover over a percentage for details." />
      {weighted && (
        <>
          <Form.Separator />
          <Form.Description
            title="Plan weights"
            text="Use 1 for a standard subscription and 5 for five times the quota. Leave blank to use the detected multiplier or 1 when unknown."
          />
          {selected.map((row) => (
            <Form.TextField
              key={row.id}
              id={"weight-" + row.id}
              title={labels.get(row.id)}
              info={accountTitle(row)}
              placeholder={"Automatic · " + row.multiplier + "×"}
              value={weights[row.id] ?? initial.weights[row.id]?.toString() ?? ""}
              onChange={(v) => setWeights((prev) => ({ ...prev, [row.id]: v }))}
            />
          ))}
        </>
      )}
      {grouping !== "separate" && !weighted && (
        <Form.Description
          title="Added totals"
          text="80% + 60% shows 140% left out of 200%. The ring is 70% full. Only matching periods are added."
        />
      )}
    </Form>
  );
}

// Quota and thread updates don't change the editor. Keep its fields stable
// while typing, even when another account starts working.
const StableEditor = memo(
  Editor,
  (a, b) =>
    a.initial === b.initial &&
    a.loading === b.loading &&
    a.rows.length === b.rows.length &&
    a.rows.every((row, i) => {
      const next = b.rows[i];
      return (
        row.id === next.id &&
        row.identity === next.identity &&
        row.driver === next.driver &&
        row.name === next.name &&
        row.machine === next.machine &&
        row.multiplier === next.multiplier
      );
    }),
);

export default function ConfigureUsage() {
  const initial = useRingSettings();
  const { machines, loading } = useActivity("providers");
  const identities = new Map<string, string>();
  const rows = providerRows(machines, identities)
    .map((row) => ({ ...row, identity: identities.get(row.id) ?? "" }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  return initial ? <StableEditor initial={initial} rows={rows} loading={loading} /> : <Form isLoading />;
}
