<img src="assets/icon.png" width="72" height="72" alt="">

# T3 Code for Raycast

Three [Raycast widgets](https://developers.raycast.com/api-reference/widget) and a searchable **Show T3 Code Activity** command for macOS. Tested against T3 Code 0.1.16 and built with Raycast API 2.17.1.

## Get started

1. Start T3 Code on this Mac. The extension uses the local T3 server and the CLI installed at `~/.t3/bin/t3`. If the CLI is missing, install it from T3 Code.
2. Open the built `dist/t3-code-widgets.rayext` file in Raycast, or use the development setup below.
3. Run **Manage Widgets** in Raycast, search for **T3 Code**, and add **Thread Updates**, **Provider Usage**, and **Environments**. Widen cards if long names get cut off.
4. For each linked machine, run **Show T3 Code Activity**, select its row under **Environments**, and choose **Connect Environment**. Check the machine name and confirm. This needs a full-access T3 link and a reachable HTTPS address. Until paired, the row shows link availability and dashes for unknown metrics.

## Reading the cards

- **Thread Updates** prioritizes questions, approvals, sign-in requests, guest messages, and plans ready for review across connected machines. It shows working threads only when nothing needs attention. Click a thread to open it in T3 Code. When idle there are no rows. Raycast reserves space for the card.
- **Provider Usage** shows the percentage **used** in up to two quota periods per enabled provider instance. When several models have limits for the same period, the highest percentage appears. Animated green bars mark providers with active work. Hover for the machine or reset time. Open the overview and select a provider for all its limits. If usage access is missing, review provider permissions in T3 Code.
- **Environments** shows CPU, memory used, and running thread count in that order. Green means reachable, grey means inactive, and red means T3 reports severe pressure or CPU or memory usage is at least 90%. Memory usage is total minus available memory, divided by total memory. A dash means no reading. A zero is a measured value.

Raycast displays up to 12 rows per widget. Use the overview for the full list. Thread and provider changes stream while the cards are visible. Resource readings refresh every five seconds and link discovery runs every 30 seconds. Raycast can briefly show its last saved card on reopening.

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
