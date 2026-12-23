# Universal domain support — validation

The structural audit compares the default More Info view with the native dialog. Separate functional tests open the seven [alternate views](../README.md#choose-a-view) and exercise selected commands.

## Architecture

The default view accepts any valid entity ID and mounts Home Assistant’s
`ha-more-info-info` component. Home Assistant chooses and loads the controls
for the entity. The card inspects the rendered preview to decide which
visibility switches to offer. Unrecognized or nested controls keep their
native behavior.

## Lab validation

Home Assistant Core 2026.12.3, frontend 20261125.7, Chromium, simulated entities,
420 px and 246 px card widths. All 55 domains in the extended matrix matched native dialog component structure with no JavaScript errors or unsolicited service calls.

Two examples overflowed at 246 px.

- Conversation (Assist): `ha-assist-chat`.
- Media player: `.bottom-controls`.

Neither overflowed at 420 px. No domain-specific responsive overrides were
added. Some unregistered demo entities reported expected registry `not_found`
responses in both native dialog and card.

The configurator, image and timer-list views use real Home Assistant backend fixtures: a configurator request (deprecated in HA, planned removal in 2027.10), a local image entity, and a real in-memory timer-list entity with a running countdown. Domain/device capabilities not represented by these fixtures still need dedicated validation.

CI checks commands and state changes for timers, counters, lights, fans, media players, climate entities and humidifiers. It also tests action-row visibility and runs browser and native interaction tests in Firefox and WebKit. See the [CI runs](https://github.com/thomasgregg/native-more-info-card/actions/workflows/validate.yml) for actual results. These are additions to the 55-domain Chromium structural audit, not a claim that all 55 domains have exhaustive functional coverage.

## Native exceptions and limitations

- The camera preview requests an authenticated still. Assist mounts the native chat with interaction disabled. The lab checks both paths separately from normal dashboard rendering.
- In More Info, **By area** opens the native room picker in a dialog. Back returns to the dashboard. With [Clean areas](../README.md#clean-areas) selected, the picker stays in the card. The siren’s advanced controls still open in Home Assistant’s own dialog.
- Assist and media player recommend a full-width Sections card. Preserve native layout and use sufficient width; no new width overrides, clipping or card scrollbars.
- Functional testing is representative, not exhaustive: physical devices, integration-specific capabilities and every security/permission combination remain unverified.

## Reproduce

Run `npm run build` then `bash tests/ha/run.sh .ha-test/domains tests/domain-audit.spec.ts` after [setting up the latest stable Home Assistant](architecture.md#run-the-isolated-ha-test) in `.ha-venv`. The script starts a disposable loopback-only HA instance and includes the fixture integration. CI runs this matrix and the interaction suite before release.


## Visibility audit

The shared role map recognizes native component tags, including light color and color-temperature pickers, water-heater temperature, lawn-mower status, valve buttons and timer duration. Some button groups are plain HTML: timer/counter actions and fan/vacuum/lawn-mower buttons use narrow, audited native wrapper signatures. Unknown layouts fail open. No generic `.buttons`, `.actions` or descendant-button hiding rule is applied. Light and climate mode selectors remain native and visible because they affect which main control is selected. Lock, alarm, update and other protected actions are intentionally not inferred from generic HTML buttons.

