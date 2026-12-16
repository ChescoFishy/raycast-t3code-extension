<img src="assets/icon.png" width="72" height="72" alt="">

# T3 Code for Raycast

Three [Raycast widgets](https://developers.raycast.com/api-reference/widget) and the **Show T3 Code Activity** and **Configure Provider Usage** commands for macOS. Tested against T3 Code 0.1.16 and built with Raycast API 2.17.1.

## Get started

1. Start T3 Code on this Mac. The extension uses the local T3 server and the CLI installed at `~/.t3/bin/t3`. If the CLI is missing, install it from T3 Code.
2. Open the built `dist/t3-code-widgets.rayext` file in Raycast, or use the development setup below.
3. Run **Manage Widgets** in Raycast, search for **T3 Code**, and add **Thread Updates**, **Provider Usage**, and **Environments**. Widen cards if long names get cut off.
4. For each linked machine, run **Show T3 Code Activity**, select its row under **Environments**, and choose **Connect Environment**. Check the machine name and confirm. This needs a full-access T3 link and a reachable HTTPS address. Until paired, the Environments card shows the machine greyed out with dashes.

## Reading the cards

- **Thread Updates** prioritizes questions, approvals, sign-in requests, guest messages, and plans ready for review across connected machines. When nothing needs attention, it shows working threads or “No active threads”. The left icon shows the T3 project. Hover over it for the project name. Threads on linked machines also show a device icon. The bot icon counts running subagents and disappears at zero. The timer shows seconds for the first minute, then whole minutes, then hours and minutes. The rightmost logo shows the selected model family or provider. Click a thread to open it.
- **Provider Usage** shows the percentage of quota left in up to two periods per account. For example, `5h` and `7d` show five-hour and seven-day quotas. If several models share a period, the card shows the lowest remaining percentage. Orange means 25% or less remains, and red means 10% or less. A spinning white ring indicates a working provider. Hover over the logo for machine names or a percentage for reset details. Select a provider in the overview for all its limits.
- **Environments** shows CPU usage, memory used, and active threads by default. Green means reachable, grey means inactive, and red means T3 reports severe pressure or CPU or memory usage is at least 90%. Every row uses the same columns. An offline or unpaired machine shows a grey icon and dashes; hover over it to see which. Click an unpaired machine to open the overview and connect it. A dash means no reading. A zero is a measured value.

The extension groups usage by provider, account and workspace across connected machines. It prefers the newest reading with usable limits. When a machine omits account details, multiple matching reset timestamps for the same provider instance can identify a shared quota. Identical percentages alone never merge accounts.

**Provider Usage** and **Thread Updates** each show up to six entries across all connected machines. **Environments** shows up to 12 machines. Open **Show T3 Code Activity** for the full lists. Thread and provider changes stream while the cards are visible. Resource readings refresh every five seconds and link discovery runs every 30 seconds. Raycast can briefly show its last saved card on reopening.

## Widget settings

Open a widget's settings in Raycast to change what it shows.

- **Thread Updates** can hide the project icon, show this Mac's device icon on local threads (off by default), or hide the device icons of linked machines.
- **Environments** shows up to three readings per machine, chosen under **Status 1** to **Status 3**: CPU usage, memory usage, free disk space, disk usage, or active threads. Choose **None** to show fewer. Only readings T3 Code reports are offered, so GPU and temperature readings aren't available.

## Configure provider usage

Run **Configure Provider Usage** in Raycast or open it from the **Provider Usage** action panel. Press **⌘ Return** to save. The unified widget keeps the Twin Rings pin and uses its saved settings first, then the old Nested Rings settings if available. If you pinned only the original text or Nested Rings widget, add **Provider Usage** in **Manage Widgets**.

- **Display** switches between percentages only, twin rings, and nested rings. In nested mode the outer ring represents the first period.
- **Providers** accepts multiple selections. Leave it empty to include every provider.
- **Accounts** defaults to one row per account. Combine accounts by provider, show all selected accounts in one row, or choose **Custom pools** to decide which accounts share each row.
- Each ring and each percentage can use its own preset or six-digit hex color such as `#38BDF8`. Low-quota warnings take priority.

### Split accounts into pools

For example, select **Claude**, **Custom pools**, and **Add percentages**. Name the first pool **Claude $500** and select the two $500 accounts under **Members**. A second pool appears. Name it **Claude $20** and select the $20 account. Prices are just labels. Membership follows the selected accounts.

Each account can belong to one pool. Unassigned accounts appear separately after the pools. Clear every member of a pool to remove it. Offline or filtered members keep their assignments. A pool with no visible members is hidden until one returns.

Combined rows use up to two matching periods. A missing reading is excluded from that period. Hover over a percentage to see which accounts contributed and when they reset.

- **Weight by subscription** averages remaining percentages in proportion to quota. A 1× account with 80% left and a 5× account with 20% left give 30% remaining. The extension recognizes explicit multipliers such as `5x` in a plan or sign-in label and otherwise uses 1×. Enter the relative quota of each subscription to override the weights. Clear a field to resume automatic weighting.
- **Add percentages** counts 100% per reporting account. Two accounts with 80% and 60% left show 140% out of 200%, so the ring is 70% full. Warnings use the fraction remaining.

## Access and compatibility

The extension checks the local server identity against T3's environment ID. It asks the CLI for an eight-hour session with `orchestration:read` and `access:read`. Raycast's [encrypted local storage](https://developers.raycast.com/api-reference/storage) holds sessions and linked machine names and IDs. T3's shell stream includes thread summaries. Raycast may cache displayed titles and metrics.

**Connect Environment** uses a temporary 45-second local session with `access:write` and `orchestration:read` to ask the linked server for a pairing code. Only the resulting remote `orchestration:read` session is saved. Revoke the Raycast session in the remote T3 Code access settings to disconnect it. Pair again after it expires. No provider API keys are needed.

The extension uses T3 Code's [version 2 orchestration protocol](https://github.com/pingdotgg/t3code/blob/v0.1.16/packages/contracts/src/rpc.ts). Future changes to T3's RPC or CLI may require an extension update.

## Development

Use Node.js 22.22.2 or newer, npm, and a widget-capable Raycast installation.

```sh
npm ci
npm run dev
```

Run `npm test`, `npm run typecheck`, and `npm run lint:local` for offline checks. Run `npm run build` for a local Raycast build or `npm run bundle` for the installable archive. The separate `npm run lint` command also validates the manifest's author against the Raycast Store.

Device and provider icon credits are in [the asset notices](assets/NOTICE.txt).
