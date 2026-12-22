<h1 align="center">Native More Info Card</h1>

<div align="center">

**Home Assistant's native entity controls, directly on your dashboard.**

[![Release](https://img.shields.io/github/v/release/thomasgregg/native-more-info-card?label=release)](https://github.com/thomasgregg/native-more-info-card/releases)
[![Validation](https://github.com/thomasgregg/native-more-info-card/actions/workflows/validate.yml/badge.svg)](https://github.com/thomasgregg/native-more-info-card/actions/workflows/validate.yml)
[![License](https://img.shields.io/github/license/thomasgregg/native-more-info-card)](LICENSE)
[![Home Assistant](https://img.shields.io/badge/Home%20Assistant-2026.12.2%2B-03a9f4)](#compatibility)

[Features](#features) · [Installation](#installation) · [Configuration](#configuration) · [Examples](#examples) · [Architecture](#architecture-and-development) · [Compatibility](#compatibility)

<img src="docs/images/hero.webp" alt="An annotated native shutter showing configurable groups, alongside overlapping light, climate, vacuum, timer and humidifier cards." width="100%">

</div>

Instead of opening an entity’s More Info dialog every time, access its native Home Assistant controls directly on your dashboard. Native More Info Card uses Home Assistant’s own frontend components, so the controls look and behave just as they do in More Info.

**All entity domains can be selected.** Home Assistant determines which native More Info components to display, including default state/history views and specialized controls for lights, climate, covers, switches, media players and many more. The card does not maintain a domain whitelist.

## Features

- Home Assistant’s native controls and state views for any entity domain, including covers, lights, climate, fans, switches and sensors.
- Native actions and confirmation behavior, adapted to the entity’s supported features.
- Native state, last-changed information, history, activity and favorites where available.
- Optional [Details](#entity-details) below the controls for the entity ID, timestamps, attributes and read-only YAML.
- Option to hide [individual group members](#group-members) while keeping the group controls (beta).
- Configurable visibility for each logical group, plus an optional entity name or custom title.
- A visual card editor that adapts to the selected entity; previews cannot operate devices.
- Responsive layout in Sections and Masonry dashboards; natural height without internal scrollbars.
- Native light, dark, system and custom themes.
- English, German and French card configuration, with Home Assistant's own translations for native controls.
- Frontend-only: no integration, additional entities, polling, external service, telemetry or backend configuration.

## Installation

Requires **Home Assistant 2026.12.2 or newer**.

### Marketplace (recommended)

Native More Info Card is available as a custom repository. Default Marketplace catalog inclusion requires review.

[![Open Native More Info Card in Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=thomasgregg&repository=native-more-info-card&category=plugin)

Open the repository with the button above, or add it manually:

1. Open **Settings → Marketplace** and select **Add from link**.
2. Enter `https://github.com/thomasgregg/native-more-info-card` and select **Dashboard** if prompted.
3. Open **Native More Info Card** and install the latest stable version.
4. Refresh the browser or Companion app frontend after installation.

### Manual installation

1. Download [native-more-info-card.js](https://github.com/thomasgregg/native-more-info-card/releases/latest/download/native-more-info-card.js) from the latest stable release.
2. Place the file in `/config/www/`.
3. Under **Settings → Dashboards → Resources**, add `/local/native-more-info-card.js` with type **JavaScript module**. Enable Advanced Mode in your profile if Resources is not visible.
4. Refresh the frontend.

Use either Marketplace or manual installation, not both. If migrating from a manually installed build, remove its old resource entry after the Marketplace-managed resource is installed. The existing card YAML does not need to change.

### Add a card

Edit your dashboard and select **Add card**.

- **By entity** — Choose an entity, then select **Native More Info Card** under community suggestions. The card uses the entity you chose. Suggestions skip missing, unavailable, unknown or restored entities and entities with custom More Info overrides.
- **By card** — Search for **Native More Info**. The preview uses a dimmable light, position-adjustable blind, shade, shutter or curtain, thermostat or speed-controlled fan when available. It checks unused entities first and skips hidden, diagnostic, configuration and identifiable group entities. You can change the selection to any supported entity. If the field is empty, choose an entity before saving.

You can also use the Manual card editor.

```yaml
type: custom:native-more-info-card
entity: cover.living_room
```

## Configuration

Choose an entity to see the controls it supports. Here, **Show name** is on and the custom title is **Office shutter**. Setting **Details** to **Collapsed** adds a row below the favorite positions.

<img src="docs/images/card-editor-dialog.png" alt="Home Assistant card editor with Details set to Collapsed and a closed Details row below the Office shutter controls." width="100%">

The preview cannot operate devices. In the editor, tap **Details** to expand or collapse it and **{}** to view read-only YAML. These actions leave the selected starting position unchanged. After saving, tap **Details** on the dashboard to open or close it.

The asterisk next to **Details** means the editor always keeps a selection. **Hidden** is the default. Choosing it removes `details` from the card YAML.

| Option | Default | Description |
| --- | --- | --- |
| `entity` | Required | Home Assistant entity ID |
| `show_name` | `false` | Display a card title |
| `name` | Entity name | Override the title when Show name is enabled |
| `show_state` | `true` | Native state and last-changed time |
| `show_control` | `true` | Recognized native main control (for covers, the graphical position or tilt control) |
| `show_buttons` | `true` | Recognized native action-button group (when available) |
| `show_favorites` | `true` | Native favorites or presets, when available |
| `show_secondary_controls` | `true` | Recognized additional native controls |
| `show_members` | `true` | Show [individual group members](#group-members) below the group controls (beta). |
| `show_history` | `true` | Native history when available |
| `show_logbook` | `true` | Native activity when available |
| `details` | `hidden` | Initial display of [Details](#entity-details). Choose `hidden`, `collapsed` or `expanded`. |

Leaving the name blank follows the entity's current friendly name. A custom name is local to the card and never renames the entity. Turning off Show name preserves the custom name for later use.

Turning off **Show action buttons** hides the entire row, including actions such as Stop or Pause. They remain available in Home Assistant’s More Info dialog. If a control is temporarily unavailable, the editor keeps its saved setting.

## Examples

### Entity details

Use **Details** to check a shutter’s position, see when it last changed or copy its entity ID without leaving the dashboard. This option is included in stable releases from **v0.2.0**. Existing cards keep their layout until you enable it.

The left panel shows the shutter card with **Details** collapsed. The right panel shows just the section that opens when you tap **Details**.

<img src="docs/images/shutter-details.png" alt="The shutter is 100% open with Details collapsed on the left. The expanded section on the right shows its entity ID, state, timestamps and attributes." width="100%">

| Editor setting | YAML | When the card loads |
| --- | --- | --- |
| **Hidden** (default) | Omit `details` or use `details: hidden` | The card has no Details row. |
| **Collapsed** | `details: collapsed` | Tap **Details** to see the entity information. |
| **Expanded** | `details: expanded` | The information is already visible. Tap **Details** to close it. |

To reproduce the example, replace `cover.lab_shutter` with your own entity ID.

```yaml
type: custom:native-more-info-card
entity: cover.lab_shutter
details: collapsed
```

To hide the state above the controls, add `show_state: false`. You can still see the state and attributes in **Details**. Tap the braces button (`{}`) to switch between the grouped rows and read-only YAML. Each card opens and closes independently. Closing **Details** resets the view to the grouped rows.

### Full cover control

Select an entity in the visual editor. The card detects the recognized native component groups available for that entity and exposes the corresponding visibility switches. The native groups are visible by default; the optional card name is off by default.

<img src="docs/images/adaptive-visibility.webp" alt="The same simulated shutter with all native groups visible on the left and only its optional name and graphical control visible on the right. The annotated groups are name, state and last changed, graphical control, action buttons and favorite positions." width="100%">

The full card shows the optional name and all available native controls:

```yaml
type: custom:native-more-info-card
entity: cover.living_room
show_name: true
name: Shutter
```

### Compact graphical control

Using the same entity, turn off **Show state**, **Show action buttons**, and **Show favorite positions** in the visual editor. The native graphical control and optional name remain visible, and the card fits its remaining content.

```yaml
type: custom:native-more-info-card
entity: cover.living_room
show_name: true
name: Shutter
show_state: false
show_buttons: false
show_favorites: false
```

No custom CSS or separate control implementation is needed. The underlying entity is unchanged.

### Gate with action buttons

Hide state and favorites while retaining the graphical gate and its action buttons.

```yaml
type: custom:native-more-info-card
entity: cover.driveway_gate
show_name: true
name: Driveway gate
show_state: false
show_favorites: false
```

### Group members

**Available in [v0.4.0-beta.2](https://github.com/thomasgregg/native-more-info-card/releases/tag/v0.4.0-beta.2).** If you use Marketplace, select this beta and refresh your dashboard after installation.

Both cards control the same four living room lamps. The card on the left also lets you adjust each bulb separately. If you usually control the lamps together, you can save dashboard space by hiding the individual tiles, as shown on the right.

<img src="docs/images/group-members.png" alt="Two Living room cards. With Show group members on, four individual bulb tiles appear below the dimmer and power button. With it off, only the group controls remain." width="100%">

**In the visual editor**, select the group entity and turn off **Show group members**. The preview updates immediately. You can toggle the switch to compare both layouts before selecting **Save**.

**In YAML**, add `show_members: false` to your card. To reproduce the right-hand example, replace `light.living_room` with your light group’s entity ID.

```yaml
type: custom:native-more-info-card
entity: light.living_room
show_name: true
show_members: false
```

Omit `show_members` or set it to `true` to restore the tiles. The setting affects only this card. You can always open the group’s full **More Info** dialog to adjust a single bulb.

**Don’t see the switch?** It appears only when Home Assistant shows a grid of member tiles for the selected entity. This also works for cover and switch groups with that grid. Old-style `group.*` entities use a separate list and don’t have this option.

### Visibility beyond covers

The same configuration is valid across entity domains:

```yaml
type: custom:native-more-info-card
entity: light.living_room
show_name: true
```

Replace the entity with a climate, fan, switch, sensor or any other entity.
Visibility switches appear when their recognized component is rendered. The same option names are used across domains; not every entity has every role.

| Example | Native components |
| --- | --- |
| Light | Brightness, color and color-temperature controls, effects, favorite colors |
| Climate / humidifier | Target and current temperature or humidity, mode selection |
| Fan | Speed or on/off control, direction, oscillation, presets |
| Vacuum | Status animation, command buttons, speed, area selection |
| Timer / counter | Duration or value and native action buttons |
| Sensor / binary sensor | State and native history or activity |
| Camera / media player | Native media controls and content, subject to the entity's capabilities |

For a vacuum, hide its command row while retaining the status and the native secondary selector:

```yaml
type: custom:native-more-info-card
entity: vacuum.downstairs
show_name: true
show_buttons: false
```

For a light, use the same main-control visibility setting regardless of whether the native brightness or color picker is currently selected:

```yaml
type: custom:native-more-info-card
entity: light.living_room
show_name: true
show_control: false
```

This does not hide the native mode switcher or power action. Visibility is deliberately limited to recognized component groups, not individual buttons, security prompts or arbitrary CSS selectors.

### Half-width Sections card

```yaml
type: custom:native-more-info-card
entity: cover.office
show_state: false
show_favorites: false
grid_options:
  columns: 6
  rows: auto
```

## Layout and sizing

Cards default to the full width of a section and fit their content. You can change their width in Home Assistant's **Layout** tab. **Fit height to content** is recommended, because the card calculates the height of its visible native controls, including changes in theme, language and width.

Numeric row counts use the measured preview height as a minimum, so an undersized cell can expand instead of clipping the contents. The native cover graphical control scales to the available width. Other components retain their native geometry. The card does not replace Home Assistant's layout editor.

### Native width requirements

Assist and media players recommend a full-width Sections card (12 columns).
Their native controls fit the tested 420 px width but can overflow at 246 px.
Use a wider card where possible; smaller mobile screens may still be constrained.
The card does not clip the native content, scale it down or add scrollbars.

The preview requests a camera snapshot through Home Assistant without opening a live player. A snapshot can wake the camera depending on its integration. Assist loads the native chat without accepting input. Both render normally on the dashboard.
Native child-view actions such as vacuum room selection open the original
More Info dialog directly at the requested native child view. Back from that first child returns to the dashboard, while deeper child views retain HA’s native Back navigation. Ordinary More Info dialogs are unchanged. If the dialog is dirty, protected by another modal, or a future HA version changes its structure, standard HA navigation remains the fallback. Standard dialogs such
as Siren advanced controls open normally.

### Home Assistant's eight-row editor limit

In the tested Home Assistant version, the graphical row picker can represent no more than eight rows. This is a limit of the editor visualization, not the card's actual height.

| Natural content height | Minimum represented in the picker |
| --- | --- |
| 3 rows | 3 rows |
| 5 rows | 5 rows |
| 8 rows | 8 rows |
| More than 8 rows | 8 rows |

A card can still grow beyond eight rows without clipping or internal scrolling. With **Fit height to content** enabled, this picker limit does not affect the dashboard. Explicit YAML grid constraints can override Home Assistant's recommended minimum.

## Themes and languages

The card inherits the active Home Assistant theme, including custom themes and automatic system dark mode. It uses native typography, colors and card surfaces, without an independent theme or color scheme.

The configuration editor and card-specific messages are translated into **English, German and French**. Home Assistant provides the translations for the embedded controls, state values and timestamps. Other languages use native translations where available, with English fallback for card-specific messages. Right-to-left direction is inherited from Home Assistant.

Theme and language changes update the existing native controls without remounting them.

## Architecture and development

### Native-first design

Home Assistant already knows which controls an entity supports, how to render them, and how to execute their actions. Reimplementing that logic independently for each domain would duplicate feature detection, device-class behavior, animations, confirmations, translations and service handling. It would also require the card to track every change to those controls in new Home Assistant releases.

Instead, Native More Info Card **embeds the real native Information view** and adds a small, shared layer for dashboard layout and configurable visibility.

```mermaid
flowchart TD
    Preview["Edit preview<br/>Recognized control groups"] -.->|Available visibility toggles| Editor["Visual editor<br/>ha-form"]
    Editor --> Config["Card configuration<br/>Entity, name, visibility and Details"]
    YAML["YAML"] --> Config
    Config --> Card["Native More Info Card"]
    Hass["Home Assistant frontend<br/>Live state and attributes"] --> Card
    Registry["Entity registry<br/>Read-only metadata"] --> Card
    Card -->|Entity ID and hass| Controls["Native controls<br/>ha-more-info-info → more-info-content"]
    Card -->|Same entity ID and hass| Details["Optional Details<br/>ha-more-info-details when expanded"]
    Controls -->|Native actions| Services["Home Assistant services"]
    Controls --> Adapter["Visibility adapter<br/>Show or hide recognized groups<br/>Leave other controls unchanged"]
    Adapter --> Dashboard["Dashboard card"]
    Details --> Dashboard
```

### How it works

| Layer | Responsibility |
| --- | --- |
| **Entity data** | The card receives Home Assistant's existing live `hass` context, including entity state, attributes, device class and supported features; it reads extended entity registry metadata as needed. No independent polling or backend integration. |
| **Native rendering** | The card mounts HA's [`ha-more-info-info`](https://github.com/home-assistant/frontend/blob/20261125.5/src/dialogs/more-info/ha-more-info-info.ts) component and passes it the entity ID and unchanged HA context. Home Assistant's own router chooses and lazy-loads the appropriate More Info view. The same native controls handle actions, permissions, gestures, animation and localization. |
| **Details** | [NativeDetails](src/native-details.ts) mounts Home Assistant’s `ha-more-info-details` only while the section is open. It uses the same entity and live state as the controls. |
| **Role discovery** | The [shared inspector](src/native-roles.ts) recognizes logical groups (state, graphical control, action buttons, favorites, secondary controls and others) from the rendered native component hosts. An audited cover profile handles cover-specific layout and capabilities. There is no domain whitelist for rendering. |
| **Adaptive editor** | The native controls in the edit preview stay inert and report the recognized roles for that entity to HA's `ha-form` editor via a [dialog-scoped bridge](src/visibility-preview-bridge.ts). Before discovery completes, or where no safe preview can be mounted, the editor uses conservative capability-based options. Changing entities does not discard stored visibility preferences. |
| **Visibility and layout** | The [shared adapter](src/native-visibility.ts) applies scoped, reversible visibility changes to recognized native groups, without replacing their components or actions. A size observer reports intrinsic card height to the HA dashboard, with targeted compatibility handling for native width, padding and orphaned margins. |

### Designed to accommodate Home Assistant changes

- New native entity controls are rendered by Home Assistant itself; they do not require a separate card implementation.
- Existing native component roles can be recognized across domains. New or unrecognized structures remain visible rather than being hidden speculatively.
- The mounted native instance is retained across ordinary state, configuration and theme changes, preserving interactions.
- Dialog-only child views use Home Assistant's native dialog navigation. Previews show a camera still or the read-only Assist chat.
- If the internal Information view cannot be loaded, the card offers retry and access to the ordinary More Info dialog instead of inventing a substitute.

The native Information and Details views are **internal Home Assistant frontend components**. Changes to them in a future release may require a card update.

### Development and validation

The repository includes unit tests, mocked browser regressions and integration tests against an isolated real Home Assistant instance with demo integrations and additional isolated backend fixtures. Tests never connect to or operate real household devices.

See [architecture and test plan](docs/architecture.md) for design details and test execution, the [domain audit](docs/domain-audit.md) for coverage, and [contributing](CONTRIBUTING.md) for issue reporting and development. The [release checklist](docs/release-checklist.md) distinguishes automated checks from physical-device and Marketplace testing. Scheduled [compatibility checks](https://github.com/thomasgregg/native-more-info-card/actions/workflows/compatibility.yml) exercise current Core and its matching frontend without publishing a release. Contributions, translations and reproducible compatibility reports are welcome.

## Compatibility

| Area | Validation scope |
| --- | --- |
| Home Assistant | 2026.12.2 initial tested baseline (frontend 20261125.5) |
| Domains | All selectable; see [domain audit](docs/domain-audit.md) for lab coverage |
| Cover characteristics | Position, tilt, Stop, binary open/close, feature-dependent buttons and favorites |
| Dashboard | Sections and Masonry tested |
| Browser | Chromium at desktop and mobile viewport sizes, plus automated Firefox and WebKit checks |
| Themes | Default light/dark, system and custom themes |
| Languages | English, German, French; native translations and English fallback |

The [domain audit](docs/domain-audit.md) compares rendering across 55 domains. Automated command tests cover selected entities. Physical iOS and Android devices, desktop Safari, non-admin permissions and integration-specific camera or media behavior still need separate testing. Keep a physical emergency stop available wherever one is required.

If a native visibility layout changes unexpectedly, the card deliberately leaves those controls visible rather than hiding an unrecognized component. Unsupported entities are not rendered as cover controls.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Custom element doesn't exist | Check the resource URL, refresh the frontend and make sure only one card resource is loaded. |
| No card in the card picker | Verify the Marketplace installation or manual resource and reload the dashboard. |
| A visibility option is missing | The selected entity may not expose a recognized component for that capability. Check its normal More Info dialog. |
| Details is missing | In the editor, change **Details** from **Hidden** to **Collapsed** or **Expanded**. If the selector is missing, update to v0.2.0 or later and refresh the frontend. |
| Stop is missing | Enable **Show action buttons** on a cover that supports Stop. |
| The row picker shows fewer rows than the card needs | Enable Fit height to content. See the eight-row limitation above. |
| Controls look different after an HA update | Compare the entity's normal More Info dialog; report any card-specific regression. |

When reporting an issue, include the HA version, card version, browser/Companion app, entity domain and device class, relevant YAML, and a screenshot with personal details removed.

[Report an issue](https://github.com/thomasgregg/native-more-info-card/issues/new) · [Release history](https://github.com/thomasgregg/native-more-info-card/releases) · [Download analytics](https://thomasgregg.github.io/hacs-downloads/?project=native-more-info-card)

Download analytics use public GitHub release-asset counters, not data collected from your Home Assistant instance.

## Comparing More Info cards

[Compare Native More Info Card, Thomas Lovén’s More Info Card and UIX Forge](docs/comparison.md) side by side. The guide covers control visibility, Details, compatibility and how to migrate an existing `custom:more-info-card` configuration.

The [UIX More-info spark](https://uix.lf.technology/forge/sparks/more-info/) inspired the collapsible Details section in Native More Info Card.

## License

[MIT](LICENSE). Native More Info Card is an independent community project and is not affiliated with or endorsed by Home Assistant or the Open Home Foundation.
