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

**All entity domains can be selected.** Home Assistant determines which native More Info components to display, including default state/history views and specialized controls for lights, climate, covers, switches, media players and many more.

## Features

- Use Home Assistant’s own controls, gestures and confirmations across all entity domains.
- Open the [media browser](#media-browser) or [vacuum room picker](#clean-areas) directly on your dashboard with [View](#choose-a-view) in the 0.5.0 beta.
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

To try **View**, select the [0.5.0 beta](https://github.com/thomasgregg/native-more-info-card/releases/tag/v0.5.0-beta.2) with pre-releases enabled in Marketplace, then refresh the frontend. The stable 0.4.0 release uses More Info on every card.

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
| `show_control` | `true` | Shows the main control, such as a [light slider](#light-presets) or [shutter graphic](#shutters-and-gates). |
| `show_buttons` | `true` | Shows the [action row](#vacuum-status), including Stop or Pause where available. |
| `show_favorites` | `true` | Shows favorite colors, positions or presets. |
| `show_secondary_controls` | `true` | Shows additional controls, such as a vacuum’s fan speed selector. |
| `show_members` | `true` | [Show group members](#group-members) displays a tile for each member below the shared controls. |
| `show_history` | `true` | Shows the history graph. |
| `show_logbook` | `true` | Shows recent events under Activity. |
| `details` | `hidden` | Sets how the [Details row](#entity-details) opens in More Info. Choose `hidden`, `collapsed` or `expanded`. |

### Choose a view

With **View** in the **0.5.0 beta**, you can go straight to a screen that normally takes another tap. To keep both screens visible, add two cards for the same entity and give each a different view.

1. Select the **Entity** in the card editor.
2. Open **View** and choose one of the screens available for that entity and your account.
3. Optionally enable **Show name**, then **Save**. Use the controls on the dashboard. The preview blocks device commands.

<img src="docs/images/view-editor.png" alt="The View menu for a simulated vacuum. Clean areas is selected, and the preview shows four rooms." width="100%">

The selected view fills the card. Switch back to **More Info** to restore your control switches and optional Details row. Existing cards keep their settings.

| View | YAML value | What appears |
| --- | --- | --- |
| More Info | `info` | The usual entity controls. This is the default when you omit `view`. |
| [Browse media](#media-browser) | `media_browser` | The chosen player’s library, if the integration supports browsing. |
| [Clean areas](#clean-areas) | `clean_areas` | The room picker for a vacuum that supports area cleaning. |
| History & activity | `history` | The entity’s native More Info history and activity sections. Home Assistant may show just one. This is separate from the History Graph dashboard card. |
| [Details](#entity-details) | `details` | Entity information and attributes as grouped rows. |
| Related | `related` | Linked devices, automations and scripts. Requires an administrator. |
| Add to | `add_to` | Destinations available to administrators or actions provided by a supported Companion app. |
| Voice assistants | `voice_assistants` | Exposure and aliases for a registered entity. Requires an administrator. Changes apply to the entity everywhere. |

### Visual editor example

With **View** set to **More Info**, the editor shows the controls available for the selected entity. Here the shutter has a custom title and Details starts collapsed.

<img src="docs/images/card-editor-dialog.png" alt="Home Assistant card editor with Details set to Collapsed and a closed Details row below the Office shutter controls." width="100%">

- Leave Name blank to follow the entity’s friendly name. Turning off Show name preserves a custom title.
- Select a group with member tiles to see [Show group members](#group-members). The preview updates as you toggle it.
- Choose Hidden under Details to remove the row.
- Expand Details or tap `{}` to view YAML in the [preview](#editor-preview). These actions leave the saved starting view unchanged.

## Examples

[Basic card](#basic-card) · [Group members](#group-members) · [Light presets](#light-presets) · [Vacuum](#vacuum-status) · [Clean areas](#clean-areas) · [Media browser](#media-browser) · [Shutters and gates](#shutters-and-gates) · [Details](#entity-details) · [Half width](#half-width-sections-card)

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

### Clean areas

On the left, tap **By area** to choose rooms. On the right, **View → Clean areas** puts that same picker directly on the dashboard.

<img src="docs/images/clean-areas.png" alt="Downstairs vacuum in More Info on the left. On the right, Kitchen is selected first and Living Room second in the room picker." width="100%">

Here, **Kitchen** was selected first and **Living Room** second. Tap **Start cleaning (2)** to send the selection to the vacuum. Some vacuums choose their own route.

```yaml
type: custom:native-more-info-card
entity: vacuum.downstairs
view: clean_areas
show_name: true
name: Downstairs
```

Replace `vacuum.downstairs` with a Roborock or other vacuum that supports area cleaning. If **More Info → Cleaning → By area** shows **No areas mapped**, an administrator can use **Configure** to link rooms on the vacuum’s map to Home Assistant areas. The screenshot uses a simulated vacuum.

### Media browser

Select your speaker and choose **View → Browse media**. After saving, open **My media** to browse local folders. In this example, tapping **Acoustic mornings** on the left shows the tracks on the right.

<p align="center">
  <img src="docs/images/media-folders.png" alt="Kitchen speaker showing folders including Acoustic mornings and Dinner jazz." width="49%">
  <img src="docs/images/media-tracks.png" alt="The same card inside Acoustic mornings, showing playable tracks and a Back button." width="49%">
</p>

Scroll within the card to see more tracks or tap **Back** to return to the folders. **Selecting a track can start playback immediately** on the configured speaker.

```yaml
type: custom:native-more-info-card
entity: media_player.kitchen
view: media_browser
show_name: true
name: Kitchen speaker
```

Replace `media_player.kitchen` with your player’s entity ID. Check for **Browse media** in its More Info dialog. A player can support play and pause without offering a library, even when Home Assistant’s sidebar shows **Media**. The screenshots use a simulated player with sample folders. Your sources depend on the integration.

### Shutters and gates

The shutter on the left has all its controls. On the right, only the title, position slider and tilt selector remain. You can apply the same settings to a gate.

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

To keep **Open**, **Stop** and **Close** where available, remove `show_buttons: false`. The [half-width example](#half-width-sections-card) shows a gate and a shutter with their buttons visible.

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

To show **only** the grouped information in the beta, select **View → Details** (`view: details`). The expandable row and its YAML toggle are available in **More Info**.

## Layout and sizing

In a Sections dashboard, open the Layout tab to set the width. The card starts at 12 columns, the full width of a section. Leave Fit height to content enabled so it adjusts when you change the width, visible controls, theme or language. Masonry uses the measured card height automatically.

### Half-width Sections card

Give each card 6 columns in the same section. Both devices have Open and Close buttons, so the cards line up at their natural height. For the gate, change `entity` to `cover.driveway_gate` and `name` to `Driveway gate`.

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

If the activity text wraps or the media library feels cramped, try giving that card a full section. The media browser scrolls within the card.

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
| Media player | Playback, volume and, on supported players, the [media browser](#media-browser) |
| Vacuum | Status animation, commands, fan speed and [room selection](#clean-areas) |
| Timer or counter | Duration or value and action buttons |
| Sensor or binary sensor | State, history and activity |

The card offers switches for recognized groups of controls and remembers your choices if a control temporarily disappears. Individual buttons, confirmation prompts and unfamiliar controls keep their native behavior.

### Editor preview

The preview blocks device commands while you edit. Cameras request a still image, which can wake a camera depending on its integration. Assist loads the chat with input disabled. On the dashboard, both use their normal native views.

### Navigation

With **More Info** selected, tapping **By area** opens the room picker in a dialog. Back returns to the dashboard. With **Clean areas** selected, the picker stays on the dashboard. In **Browse media**, Back moves up through folders within the card.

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
| The View menu is missing | Check the [installed card version](#installation), refresh the frontend and select an entity. |
| Browse media or Clean areas is missing | Check the player’s [browsing support](#media-browser) or the vacuum’s [area cleaning support](#clean-areas). Changing to an incompatible entity in the editor resets View to More Info. |
| A saved view is unavailable | Check the current account’s permissions and the entity’s capabilities. If a component fails to load, try Retry or open More Info. |
| A visibility switch is missing | Select More Info. Compare the entity’s [native controls](#what-each-entity-shows) with the preview. For groups, check for a [member grid](#group-members). |
| Details is missing | Set [Details](#entity-details) to Collapsed or Expanded. |
| Stop is missing | Enable Show action buttons on a cover that supports Stop. |
| The row picker shows too few rows | Enable Fit height to content. See the [eight-row limit](#home-assistants-eight-row-editor-limit). |
| Controls look different after a Home Assistant update | Compare the full More Info dialog. If the card no longer recognizes a control, it leaves it visible. |

[Report an issue](https://github.com/thomasgregg/native-more-info-card/issues/new) with your Home Assistant and card versions, browser or Companion app, entity domain and device class, relevant YAML and a screenshot with personal details removed.

## Architecture and development

### Native-first design

The editor and dashboard share one set of rules for choosing a view. For example, the editor offers **Clean areas** when the vacuum supports it. The dashboard checks again for the current viewer, then embeds Home Assistant’s room picker. Home Assistant handles the room selection and cleaning command.

```mermaid
flowchart TD
    Registry["View registry"] -->|Available choices| Editor["Visual editor"]
    Editor --> Config["Entity and view"]
    YAML["Manual YAML"] --> Config
    Registry --> Check{"Can this viewer use the view?"}
    Config --> Check
    Check -->|No| Message["Show an unavailable message"]
    Check -->|Yes| Choice{"Selected view"}
    Choice -->|More Info| Info["HA chooses the entity controls"]
    Info --> Options["Apply visibility and optional Details"]
    Choice -->|Other view| Direct["Mount the selected HA component"]
    Options --> Shell["Measure the card for the dashboard"]
    Direct --> Shell
```

The card supplies the title, layout and any navigation the embedded view needs. Home Assistant supplies the controls, permissions and device actions. The [architecture guide](docs/architecture.md) traces a media selection from the dashboard to the player and explains how to add a view.

[Contributing](CONTRIBUTING.md) · [Compatibility checks](.github/workflows/compatibility.yml) · [Release history](https://github.com/thomasgregg/native-more-info-card/releases) · [Download analytics](https://thomasgregg.github.io/hacs-downloads/?project=native-more-info-card)

Download counts come from public GitHub release counters. The card collects no usage data.

## Comparing More Info cards

[Compare Native More Info Card, Thomas Lovén’s More Info Card and UIX Forge](docs/comparison.md) for differences in controls, Details and compatibility, plus migration instructions for `custom:more-info-card`.

The [UIX More-info spark](https://uix.lf.technology/forge/sparks/more-info/) inspired the collapsible Details section.

## License

[MIT](LICENSE). Native More Info Card is an independent community project and is not affiliated with or endorsed by Home Assistant or the Open Home Foundation.
