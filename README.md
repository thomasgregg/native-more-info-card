<h1 align="center">Native More Info Card</h1>

<div align="center">

**Home Assistant's native entity controls, directly on your dashboard.**

[![Release](https://img.shields.io/github/v/release/thomasgregg/native-more-info-card?label=release)](https://github.com/thomasgregg/native-more-info-card/releases)
[![Validation](https://github.com/thomasgregg/native-more-info-card/actions/workflows/validate.yml/badge.svg)](https://github.com/thomasgregg/native-more-info-card/actions/workflows/validate.yml)
[![License](https://img.shields.io/github/license/thomasgregg/native-more-info-card)](LICENSE)
[![Home Assistant](https://img.shields.io/badge/Home%20Assistant-2026.12.2%2B-03a9f4)](#compatibility)

[Features](#features) · [Installation](#installation) · [Configuration](#configuration) · [Examples](#examples) · [Layout and sizing](#layout-and-sizing)

[Using the card](#using-the-card) · [Compatibility](#compatibility) · [Troubleshooting](#troubleshooting) · [Architecture](#architecture-and-development) · [Comparison](#comparing-more-info-cards)

<img src="docs/images/hero.webp" alt="An annotated native shutter showing configurable groups, alongside overlapping light, climate, vacuum, timer and humidifier cards." width="100%">

</div>

Instead of opening an entity’s More Info dialog every time, access its native Home Assistant controls directly on your dashboard. Native More Info Card uses Home Assistant’s own frontend components, so the controls look and behave just as they do in More Info.

**All entity domains can be selected.** Home Assistant determines which native More Info components to display, including default state/history views and specialized controls for lights, climate, covers, switches, media players and many more. The card does not maintain a domain whitelist.

## Features

- Use Home Assistant’s own controls, gestures and confirmations across all entity domains.
- Show a custom title and choose which [controls and status information](#configuration) appear.
- Keep a group’s shared controls and hide the [individual member tiles](#group-members).
- Expand [Details](#entity-details) to see the entity ID, timestamps, attributes and read-only YAML.
- Fit the card to its content in [Sections and Masonry](#layout-and-sizing) dashboards.
- Follow Home Assistant’s [theme and language](#themes-and-languages).

The card runs entirely in the frontend. It requires no extra integration, entities or external services and adds no polling or telemetry.

## Installation

### Marketplace (recommended)

[![Open Native More Info Card in Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=thomasgregg&repository=native-more-info-card&category=plugin)

1. Open the custom repository with the button above. Alternatively, go to Settings → Marketplace → Add from link, enter `https://github.com/thomasgregg/native-more-info-card` and choose Dashboard if asked.
2. Install Native More Info Card.
3. Refresh your browser or reload the Companion app frontend.

### Manual installation

1. Download [native-more-info-card.js](https://github.com/thomasgregg/native-more-info-card/releases/latest/download/native-more-info-card.js) from the latest stable release or choose a build from [GitHub Releases](https://github.com/thomasgregg/native-more-info-card/releases).
2. Copy the file to `/config/www/`.
3. In Settings → Dashboards → Resources, add `/local/native-more-info-card.js` as a JavaScript module. If Resources is missing, enable Advanced Mode in your profile.
4. Refresh the frontend.

Switching to Marketplace? Once it has installed the card, remove the old manual resource entry. Your card YAML stays the same.

### Add a card

Edit your dashboard and select Add card.

- By card — Search for Native More Info, choose an entity and save.
- By entity — Choose the entity first, then select Native More Info Card from the community suggestions.

For YAML, open the Manual card editor and replace the example ID with your own.

```yaml
type: custom:native-more-info-card
entity: light.living_room
```

## Configuration

| Option | Default | What it does |
| --- | --- | --- |
| `entity` | Required | Selects the Home Assistant entity. |
| `view` | `info` | Selects the [primary view](#choose-a-view) in the beta. |
| `show_name` | `false` | Shows a title above the controls. |
| `name` | Entity name | Overrides the title on this card when Show name is on. |
| `show_state` | `true` | Shows the state and last-changed time. Turn it off to hide both, even when the entity is unknown or unavailable. |
| `show_control` | `true` | Shows the main control, such as a [light slider](#light-presets) or [shutter graphic](#compact-graphical-control). |
| `show_buttons` | `true` | Shows the [action row](#vacuum-status), including Stop or Pause where available. |
| `show_favorites` | `true` | Shows favorite colors, positions or presets. |
| `show_secondary_controls` | `true` | Shows additional controls, such as a vacuum’s fan speed selector. |
| `show_members` | `true` | [Show group members](#group-members) displays a tile for each member below the shared controls. |
| `show_history` | `true` | Shows the history graph. |
| `show_logbook` | `true` | Shows recent events under Activity. |
| `details` | `hidden` | Sets the initial view of [Details](#entity-details). Choose `hidden`, `collapsed` or `expanded`. |

### Choose a view

Available in the **0.5.0 beta**. Select the entity first, then choose **View**. The selected screen fills the card. Only the default **More Info** view uses the control visibility switches and optional expandable Details row. Switching back restores those settings. Show name and Name work across views.

| View | YAML value | Availability |
| --- | --- | --- |
| More Info | `info` | Default for all entities. Omit `view` for the same behavior. |
| Media browser | `media_browser` | Players with media browsing. Browse folders and use Back to return. Selecting media can immediately start playback on the chosen player. |
| Clean areas | `clean_areas` | Vacuums with area cleaning. Configure mappings in HA, select rooms in order and press Start. |
| History & activity | `history` | Uses HA’s combined view for one entity. HA may show just one section, depending on the entity and loaded integrations. |
| Details | `details` | Native state information and attributes as the entire card. |
| Related | `related` | Administrators can inspect linked items such as automations, devices and scripts. |
| Add to | `add_to` | HA destinations for administrators and actions exposed by supported Companion clients. |
| Voice assistants | `voice_assistants` | Administrators with a registered entity. Changes to exposure and aliases affect the real entity. |

```yaml
type: custom:native-more-info-card
entity: media_player.kitchen
view: media_browser
show_name: true
```

```yaml
type: custom:native-more-info-card
entity: vacuum.downstairs
view: clean_areas
```

Save the card to use the selected view. The editor preview is passive. Changing to an incompatible entity in the editor restores More Info. A saved view unavailable to the current viewer shows a message instead of switching to different controls. If a native component fails to load, try Retry or open More Info. The media browser has its own scrolling library. Give it a full-width section on narrow dashboards.

### Visual editor example

The editor shows only the options available for the selected entity. Here the shutter has a custom title and Details starts collapsed.

<img src="docs/images/card-editor-dialog.png" alt="Home Assistant card editor with Details set to Collapsed and a closed Details row below the Office shutter controls." width="100%">

- Leave Name blank to follow the entity’s friendly name. Turning off Show name preserves a custom title.
- Select a group with member tiles to see [Show group members](#group-members). The preview updates as you toggle it.
- The asterisk beside Details means a choice is required. Choose Hidden to remove the row and restore the default.
- Expand Details or tap `{}` to view YAML in the [preview](#editor-preview). These actions leave the saved starting view unchanged.

## Examples

[Basic card](#basic-card) · [Group members](#group-members) · [Light presets](#light-presets) · [Vacuum](#vacuum-status) · [Shutter](#compact-graphical-control) · [Gate](#gate-with-action-buttons) · [Details](#entity-details) · [Half width](#half-width-sections-card)

### Basic card

Only the entity ID is required. Home Assistant automatically displays the appropriate native controls for the selected entity.

This example displays a thermostat.

```yaml
type: custom:native-more-info-card
entity: climate.hallway
```

Replace `climate.hallway` with your own entity ID. The same configuration works across all entity domains.

<p align="center">
  <img src="docs/images/domain-gallery.png" alt="Home Assistant controls for a shutter, light, thermostat, humidifier, vacuum and timer." width="680">
</p>

### Group members

To use one dimmer for four bulbs, select the light group and turn off Show group members. The slider and power button still control all four lights. Open the group’s full More Info dialog to adjust an individual bulb.

<img src="docs/images/group-members.png" alt="Two Living room cards. With Show group members on, four individual bulb tiles appear below the dimmer and power button. With it off, only the group controls remain." width="100%">

To get the card on the right, use your group’s entity ID.

```yaml
type: custom:native-more-info-card
entity: light.living_room
show_name: true
show_members: false
```

Turn the switch back on or omit `show_members` to restore the tiles. The switch appears for groups with a native tile grid, including light, cover and switch groups. Old-style `group.*` entities use a different list.

### Light presets

If you usually choose from saved colors, turn off Show main control. The card on the right keeps the power button, mode selector and favorites. The large brightness slider or color picker stays hidden as you change modes.

<img src="docs/images/light-presets.png" alt="The same light with the brightness slider on the left and a shorter card with power, modes and favorite colors on the right." width="100%">

```yaml
type: custom:native-more-info-card
entity: light.living_room
show_name: true
name: Light
show_control: false
```

### Vacuum status

Turn off Show action buttons to hide the command row. The card on the right still shows the vacuum’s status, fan speed and room selection.

<img src="docs/images/vacuum-status.png" alt="Two docked vacuum controls. The right card omits the row of action buttons and keeps Fan speed and Cleaning by area." width="100%">

```yaml
type: custom:native-more-info-card
entity: vacuum.downstairs
show_name: true
name: Vacuum
show_buttons: false
```

### Compact graphical control

The shutter on the left shows all its controls. To get the layout on the right, turn off Show state, Show action buttons and Show favorite positions. Shutters that support both position and tilt keep the mode selector.

<img src="docs/images/shutter-controls.png" alt="The same shutter with all controls on the left and only the title, graphic and position or tilt selector on the right." width="100%">

```yaml
type: custom:native-more-info-card
entity: cover.living_room
show_name: true
name: Shutter
show_state: false
show_buttons: false
show_favorites: false
```

For the full control, remove the three lines set to `false`.

### Gate with action buttons

Turn off Show state to hide the status and timestamp. The gate graphic and the Open and Close buttons stay visible, as shown on the right.

<img src="docs/images/gate-actions.png" alt="Two driveway gate cards with Open and Close buttons. The card on the right hides the state and last-changed time." width="100%">

```yaml
type: custom:native-more-info-card
entity: cover.driveway_gate
show_name: true
name: Driveway gate
show_state: false
show_favorites: false
```

### Entity details

Expand Details to copy the entity ID, check the last change or inspect attributes. The state remains available here even if you hide the header above the controls.

<img src="docs/images/shutter-details.png" alt="The shutter is 100% open with Details collapsed on the left. The expanded section on the right shows its entity ID, state, timestamps and attributes." width="100%">

Choose Collapsed to show the row on the left. Tap it to see the information on the right.

```yaml
type: custom:native-more-info-card
entity: cover.lab_shutter
details: collapsed
```

Use `details: expanded` to show the information immediately, or omit `details` to hide the row. Tap `{}` to view read-only YAML. Closing Details restores the grouped view.

## Layout and sizing

In a Sections dashboard, open the Layout tab to set the width. The card starts at 12 columns, the full width of a section. Leave Fit height to content enabled so it adjusts when you change the width, visible controls, theme or language. Masonry uses the measured card height automatically.

### Half-width Sections card

Give each card 6 columns in the same section. Both devices in this example have Open and Close buttons, so the cards line up at their natural height. Use the YAML below for the shutter and the same `grid_options` for the [gate](#gate-with-action-buttons).

<p align="center">
  <img src="docs/images/half-width.png" alt="A driveway gate and an office shutter side by side, each using six columns of a section." width="504">
</p>

```yaml
type: custom:native-more-info-card
entity: cover.office
show_name: true
name: Office shutter
show_state: false
show_favorites: false
grid_options:
  columns: 6
  rows: auto
```

### Native width requirements

In a Sections dashboard, the card requests a minimum of 6 columns for most entities and 12 columns for Assist and media players. The cover graphic scales to fit. Other controls follow Home Assistant’s layout, so check the preview at your chosen width.

In our [layout tests](docs/domain-audit.md), 53 of the 55 examples fit at 246 px, including lights, thermostats, fans, covers, sensors and vacuums. Only the Assist chat and the media player’s bottom controls overflowed. All 55 examples fit at 420 px.

### Home Assistant's eight-row editor limit

The row picker stops at eight. The dashboard can still grow taller when Fit height to content is on. For fixed rows, the editor uses the measured preview height as a minimum. Explicit YAML constraints can override it.

## Using the card

### What each entity shows

You can select entities from any Home Assistant domain, including those from custom integrations. Open an entity’s More Info dialog to see which controls Home Assistant provides. If there are no dedicated controls, the card shows the standard information available for that entity, such as its state and history.

| Example entity | Native controls and information |
| --- | --- |
| Light | Brightness, color, color temperature, effects and favorites |
| Cover | Position, tilt, action buttons and favorite positions |
| Climate or humidifier | Current and target temperature or humidity, mode selection |
| Fan | Speed, power, direction, oscillation and presets |
| Vacuum | Status animation, commands, fan speed and room selection |
| Timer or counter | Duration or value and action buttons |
| Sensor or binary sensor | State, history and activity |

The card offers switches for recognized groups of controls. Individual buttons, confirmation prompts and unfamiliar controls keep their native behavior.

Turning off Show action buttons hides the whole row, including Stop on a shutter. You can still use Stop in the full More Info dialog. The editor remembers your choices if a control temporarily disappears.

### Editor preview

The preview blocks device commands while you edit. Cameras request a still image, which can wake a camera depending on its integration. Assist loads the chat with input disabled. On the dashboard, both use their normal native views.

### Navigation

Actions such as choosing rooms for a vacuum open the relevant screen in Home Assistant’s More Info dialog. Back from that first screen returns to the dashboard. Deeper screens and ordinary dialogs use Home Assistant’s usual navigation.

### Themes and languages

The card inherits Home Assistant’s typography, text direction and theme, including custom themes and [dark mode](docs/images/dark-mode.png). The editor and card messages support English, German and French, with English fallback. Home Assistant translates the native controls, states and timestamps.

## Compatibility

Requires Home Assistant 2026.12.2 or newer. Sections and Masonry dashboards are supported. The [55-domain audit](docs/domain-audit.md) compares what the card renders with Home Assistant’s More Info dialog. Automated tests also exercise selected commands using simulated devices in Chromium, Firefox and WebKit.

Physical phones, desktop Safari, non-admin permissions and integration-specific camera or media behavior need [separate checks](docs/release-checklist.md). Keep a physical emergency stop available wherever one is required.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The picker omits the card or reports “Custom element doesn't exist” | Check the [installation](#installation), confirm only one card resource is loaded and refresh the frontend. |
| No card suggestion for an entity | Use Add card → By card, search for Native More Info and select the entity manually. |
| A visibility switch is missing | Compare the entity’s [native controls](#what-each-entity-shows) with the preview. For groups, check for a [member grid](#group-members). |
| Details is missing | Set [Details](#entity-details) to Collapsed or Expanded. |
| Stop is missing | Enable Show action buttons on a cover that supports Stop. |
| The row picker shows too few rows | Enable Fit height to content. See the [eight-row limit](#home-assistants-eight-row-editor-limit). |
| Controls look different after a Home Assistant update | Compare the full More Info dialog. If the card no longer recognizes a control, it leaves it visible. |

[Report an issue](https://github.com/thomasgregg/native-more-info-card/issues/new) with your Home Assistant and card versions, browser or Companion app, entity domain and device class, relevant YAML and a screenshot with personal details removed.

## Architecture and development

### Native-first design

Home Assistant renders the controls and handles permissions, confirmations and service calls. The card mounts one selected view and measures it for the dashboard. The default Information view applies your visibility settings and loads optional Details when expanded.

```mermaid
flowchart TD
    Config["Visual editor or YAML"] --> Card["Native More Info Card"]
    Data["Home Assistant state and registry"] --> Card
    Card --> Choice{"Selected view"}
    Choice --> Info["Native Information view"]
    Choice --> Other["Alternate native view"]
    Other --> Layout["Dashboard layout"]
    Info --> Controls["Entity controls"]
    Info --> Members["Group member tiles, when available"]
    Info --> Details["Details, when expanded"]
    Controls --> Layout["Dashboard layout"]
    Members --> Layout
    Details --> Layout
```

See the [architecture and test guide](docs/architecture.md) for component responsibilities, editor previews, layout measurements and instructions for running the tests.

[Contributing](CONTRIBUTING.md) · [Compatibility checks](.github/workflows/compatibility.yml) · [Release history](https://github.com/thomasgregg/native-more-info-card/releases) · [Download analytics](https://thomasgregg.github.io/hacs-downloads/?project=native-more-info-card)

Download counts come from public GitHub release counters. The card collects no usage data.

## Comparing More Info cards

[Compare Native More Info Card, Thomas Lovén’s More Info Card and UIX Forge](docs/comparison.md) for differences in controls, Details and compatibility, plus migration instructions for `custom:more-info-card`.

The [UIX More-info spark](https://uix.lf.technology/forge/sparks/more-info/) inspired the collapsible Details section.

## License

[MIT](LICENSE). Native More Info Card is an independent community project and is not affiliated with or endorsed by Home Assistant or the Open Home Foundation.
