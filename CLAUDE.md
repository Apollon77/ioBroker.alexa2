# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

`iobroker.alexa2` is an ioBroker adapter that remote-controls Amazon Echo / Alexa devices through the (undocumented)
Alexa web APIs. The whole Amazon communication — login/cookie handling incl. the login proxy, REST calls and the push
connection — is done by the npm library **`alexa-remote2`** (and its dependency `alexa-cookie2`). This adapter maps
devices, player, notifications (alarms/reminders/timers), lists, routines, history and Smart-Home devices to ioBroker
objects/states and turns state writes back into `alexa-remote2` calls.

TypeScript (CommonJS output). Sources live in `src/`, the runnable code is the compiled `build/` (`package.json`
`main` is `build/main.js`). `build/` is gitignored — run the build before starting the adapter or the integration
tests.

## Commands

```bash
npm run build                             # build-adapter ts (type check + esbuild) -> build/
npm run watch                             # same in watch mode
npm run check                             # type check only (tsconfig.json, noEmit)
npm run lint                              # oxlint + format check with oxfmt (@iobroker/ox-config)
npx oxlint --fix                          # autofix
npm run format                            # format with oxfmt

npm run test:ts                           # unit tests (src/**/*.test.ts)
npm run test:package                      # validates package.json / io-package.json / admin JSON (fast)
npm run test:integration                  # starts a real js-controller + adapter instance
npm run translate                         # translate admin/i18n/en.json into the other languages
npm run release patch                     # @alcalzone/release-script, moves README changelog into io-package news
```

There is deliberately **no `prepare` script** — `npm ci` does not build. Because `build/` is neither committed nor
built on install, `common.nogit` is `true` in `io-package.json`: the adapter can only be installed from npm.
The integration test aborts if a js-controller is already running on the machine.

## Layout

| Path | Content |
| --- | --- |
| `src/main.ts` | the whole adapter: one `Alexa2Adapter extends utils.Adapter` class (~8000 lines) |
| `src/lib/constants.ts` | `KNOWN_DEVICE_TYPES` (device type id -> name/icon/commandSupport) and the command/control state definitions |
| `src/lib/smarthomedevices.ts` | Smart-Home capability -> state definitions, color tables, `configureCapabilityObject()` |
| `src/lib/help.ts` | answer of the `help` message — keep in sync with `processMessage()` |
| `src/lib/statusTexts.ts` | translated status line for the config dialog (`getStatusInfoText` message) |
| `src/lib/health.ts` | findings for the system health page of admin >= 8.4 (`getHealth` message, `common.supportedMessages.health`): login needed, cookie without CSRF token, login no longer renewed |
| `src/lib/deviceManagement.ts` | device manager of admin (`@iobroker/dm-utils`): a card per Echo and per player (Echos and multiroom groups). Controls and actions only write the adapter's own states (ack=false); `onReady()` passes the adapter side as `AlexaDmService` |
| `src/lib/deviceHistory.ts` | voice history per device for the device manager, with request sharing and limit |
| `src/lib/speakText.ts` | parser for `<volume>;<text>` of `Commands.speak` / `Commands.announcement` |
| `src/lib/confirmedValues.ts` | last value with `ack` of each own state, written back when a write is rejected |
| `src/lib/volume.ts` | `toVolume()`: the volume check of alexa-remote2 (truncate, 0–100) |
| `src/lib/dmTexts.ts` | translated texts of the device manager |
| `src/lib/types.ts` | `AlexaDevice`, `AlexaRemoteInstance` and the shapes of the Amazon responses the code relies on |
| `src/lib/adapter-config.d.ts` | augments `ioBroker.AdapterConfig` — keep in sync with `native` in io-package.json and admin/jsonConfig.json |
| `src/types/nearest-color.d.ts` | typings for `nearest-color` |
| `admin/jsonConfig.json` | the configuration dialog, translations in flat `admin/i18n/<lang>.json` |
| `admin/icons/*.png` | device icons referenced from `KNOWN_DEVICE_TYPES` |

## Architecture

### Startup

`onReady()` → `initSentry()` → `loadExistingAccessories()` (reads all own objects into `existingStates`; whatever is
still left there after the initial sync is deleted) → `checkInstanceObject()` → `main()`. `main()` builds the
`alexa-remote2` options, registers all `ws-*` push event handlers and calls `alexa.init()`. After a successful init a
long callback chain fetches music providers, routines, lists, volumes, sounds, skills and then creates all states:
`createStates()` → `createSmarthomeStates()` → `queryAllSmartHomeDevices()` → `initCommUsers()` → subscribe →
`updateHistory()` → `updateDeviceConfigurationStates()` → push connection → `updatePlayerStatus()`.

The callback style is intentional and was kept 1:1 during the TypeScript migration — ordering matters (objects are
queued and written by `processObjectQueue()`).

### Objects and state changes

- All objects are created via `setOrUpdateObject(id, obj, value?, stateChangeCallback?, createNow?)`. Arguments shift
  (`value` may be the callback). Objects are cached in `adapterObjects`; unchanged objects are not rewritten.
- The `stateChangeCallback` is stored in `stateChangeTrigger[id]`. `onStateChange()` checks the datatype against
  `common.type` and calls the trigger — that is the whole "write a state → do something at Amazon" mechanism.
- A write with invalid input must not stay without `ack` (admin's system health reports it as an unconfirmed
  command): the trigger logs the reason and calls `restoreConfirmedValue(id)`, which writes the last value with `ack`
  back (`ConfirmedValues`, filled by `onStateChange()`). The datatype check does the same. A failure at Amazon or a
  rate limit is no invalid input and leaves the write unconfirmed.
- `deleteObject(id)` removes an object and, for non-states, all children.

### Login / cookie

`alexa-remote2` logs in via a local proxy (`proxyOwnIp`, `proxyPort`, `proxyListenBind`, `proxyOverrideIp`). While the
proxy is needed, `proxyUrl` is set and shown in the admin (`getStatusInfo` / `getStatusInfoText` messages, and as a
finding with a link on the system health page via `getHealth`). On a new cookie the adapter writes `cookie`, `csrf`,
`macDms`, `cookieData` into its own `native` (→ restart).
Registration data is persisted by alexa-remote2 in `formerDataStore<namespace>.json` in the **adapter root**.

The settings dialog must not write `native` back as it was when the dialog was opened, this would overwrite a new login.
Admin saves only the changed settings since json-config 10.1.19, this is why `globalDependencies` requires admin >= 8.3.15.

### Files in the adapter root

`__dirname` is `build/`, but all runtime files stay in the adapter root (`ADAPTER_DIR = join(__dirname, '..')`):
`formerDataStore<ns>.json`, `crashCheck-<ns>.json` (adapter disables itself after 3 crashes in a row),
`cachedDevices.<ns>.json`, `cachedDeviceStates.<ns>.json`, and `package.json` (version for the user agent). Do not move
them — existing installations would lose their login.

### Smart-Home devices

Request counters (`shdCounters`) wrap `alexa.querySmarthomeDevices` / `executeSmarthomeDeviceAction`; more than 1000
calls (or 500 via skills) per hour disable the adapter. Only devices with `#includeInAllQuery` are polled.

### Timers

Always `this.setTimeout` / `this.setInterval` (adapter-core, auto-cleared on unload), never the globals.

## Conventions

- **Behaviour is load-bearing.** State IDs, roles, `native` keys and `sendTo` commands (`getStatusInfo`,
  `sendSequenceCommand`, `getStatusInfoText`, `help`) are used by user scripts.
- Kept bugs / oddities from the JS version are marked with `// NOTE:` in the code (`grep -n "// NOTE:" src`). Fix them in
  separate commits.
- Amazon responses are undocumented: types in `src/lib/types.ts` only cover the fields the code reads,
  deeper/dynamic parts are `AmazonJson`.
- Call signatures that are looser than the typings of alexa-remote2 are added in `AlexaRemoteInstance` /
  `AlexaRemoteCalls` in `src/lib/types.ts`. `declare module 'alexa-remote2'` does not work, the CommonJS typings use
  `export =`.

## Release flow

Changelog lives in `README.md` under the `### **WORK IN PROGRESS**` placeholder; `release-script` (config in
`.releaseconfig.json`) moves it into `io-package.json` `common.news`. CI (`.github/workflows/test-and-release.yml`)
uses the ioBroker testing actions: type check + lint + unit and package tests, adapter tests on Node 22/24/26 ×
Linux/Windows/macOS with `build: true`, and npm deploy on version tags.
