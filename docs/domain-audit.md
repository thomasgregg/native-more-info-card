# Testing across entity domains

The browser test opens one simulated entity from each of the [67 documented domains](entity-views.md) in both the card and Home Assistant’s More Info dialog. It compares the components Home Assistant selects for each entity. The test also opens the available shared views. Separate interaction tests exercise the two capability-specific views and selected device commands.

## Architecture

The default view accepts any valid entity ID and mounts Home Assistant’s
`ha-more-info-info` component. Home Assistant chooses and loads the controls
for the entity. The card inspects the rendered preview to decide which
visibility switches to offer. Unrecognized or nested controls keep their
native behavior.

## Lab validation

The lab runs the latest stable Home Assistant Core with its matching frontend. The [Chromium comparison](../tests/domain-audit.spec.ts) fails if any documented domain is missing. It also checks any extra domains supplied by the lab. The [lab setup](../tests/ha/install-stable.sh) checks the installed Core release for new entity platforms, entity integrations and direct uses of `EntityComponent`. Integrations that write states directly can still introduce other domains.

| View | Entities checked | What the test checks |
| --- | ---: | --- |
| More Info | 67 | The native component structure matches the dialog. The test also measures overflow at two card widths. |
| Details | 67 | The information rows contain the selected entity ID. |
| Related | 67 | The administrator can open the related items component. Results can be empty. |
| Add to | 67 | The administrator can open the native action list. |
| History & activity | 65 | The history chart finishes loading. Home Assistant omits this view for cameras and configurators. |
| Voice assistants | 43 | The native voice settings load for each entity registered in this lab. |

The counts describe the simulated entities and administrator account in this run. For example, another integration can register an entity that the demo supplies without a registry entry. That changes whether **Voice assistants** appears.

The [interaction suite](../tests/domain-functional.spec.ts) also opens **Browse media** on a player that supports browsing and **Clean areas** on a vacuum with mapped rooms. It checks playback requests, saves a voice alias and maps a room with the picker open. It then verifies that selecting the room sends no command until the user starts cleaning and that the demo vacuum enters the cleaning state. It also checks representative commands and state changes for timers, counters, lights, fans, media players, climate entities and humidifiers. These tests run in Chromium, Firefox and WebKit.

### Layout and behavior

In More Info, all 67 examples fit at 420 px. At 246 px, 65 fit. The two exceptions were Assist chat (`ha-assist-chat`) and the media player’s bottom controls (`.bottom-controls`). The tests also measure the other seven views at both widths. These widths are test inputs. See [native width requirements](../README.md#native-width-requirements) for dashboard guidance.

The test checks for JavaScript errors, unsolicited service calls and failed WebSocket requests. It records two expected cases where Home Assistant can return `not_found`.

- The entity registry has no entry for some simulated entities.
- The [frontend](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/data/logbook.ts) can request activity for an image. [Core filters out images](https://github.com/home-assistant/core/blob/88cf139e2cae5a6b00e7c4ee747b0cf28178b572/homeassistant/components/logbook/const.py) and [returns an empty result](https://github.com/home-assistant/core/blob/88cf139e2cae5a6b00e7c4ee747b0cf28178b572/homeassistant/components/logbook/websocket_api.py) without creating a subscription. The test accepts a failed unsubscribe only after observing that empty result for the same image stream. If the browser also reports an unhandled promise rejection, the test checks for the corresponding `Subscription not found.` error and records it alongside Home Assistant’s own `system_log.write` diagnostic. Any device command still fails the test.

Each [validation run](https://github.com/thomasgregg/native-more-info-card/actions/workflows/validate.yml) records the selected entities, components, views, layout measurements and errors in the `native-ha-evidence` artifact.

### How the lab supplies entities

Home Assistant’s demo integration and [YAML configuration](../tests/ha/domain-audit.yaml) supply most entities, including an inactive alert and a weekly schedule. The [lab integration](../tests/ha/custom_components/native_info_lab/__init__.py) supplies a setup request, a local image, a running countdown, an AI task, an Assist satellite, infrared and radio receivers, a to-do list and a wake word detector. The lab also scans a test tag and supplies a moisture sensor for the plant. For Homematic and Remember The Milk it supplies local states without connecting to a hub or an account.

## Native exceptions and limitations

- The camera preview requests an authenticated still. Assist mounts the native chat with interaction disabled. The lab checks both paths separately from normal dashboard rendering.
- In More Info, **By area** opens the native room picker in a dialog. Back returns to the dashboard. With [Clean areas](../README.md#choose-rooms-to-clean) selected, the picker stays in the card. The siren’s advanced controls still open in Home Assistant’s own dialog.
- Assist and media player recommend a full-width Sections card. Give these controls enough space to keep their native layout.
- These tests cover selected actions. Physical devices, integration-specific capabilities and other permission combinations need separate checks.

## Reproduce

Run `npm run build` then `bash tests/ha/run.sh .ha-test/domains tests/domain-audit.spec.ts` after [setting up the latest stable Home Assistant](architecture.md#run-the-isolated-ha-test) in `.ha-venv`. The script starts a disposable loopback-only HA instance and includes the fixture integration. CI runs this matrix and the interaction suite before release.

## Visibility audit

The shared role map recognizes native component tags, including light color and color-temperature pickers, water-heater temperature, lawn-mower status, valve buttons and timer duration. Some button groups are plain HTML. Timer and counter actions and fan, vacuum and lawn mower buttons use narrow, audited native wrapper signatures. Unknown layouts fail open. No generic `.buttons`, `.actions` or descendant-button hiding rule is applied. Light and climate mode selectors remain native and visible because they affect which main control is selected. Lock, alarm, update and other protected actions are intentionally not inferred from generic HTML buttons.

