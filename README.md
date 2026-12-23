<h1 align="center">Native More Info Card</h1>

<div align="center">

**Home Assistant's native entity controls, directly on your dashboard.**

[![Download](https://img.shields.io/badge/Download-GitHub-24292f)](https://github.com/thomasgregg/native-more-info-card/releases)
[![Validation](https://github.com/thomasgregg/native-more-info-card/actions/workflows/validate.yml/badge.svg)](https://github.com/thomasgregg/native-more-info-card/actions/workflows/validate.yml)
[![License](https://img.shields.io/github/license/thomasgregg/native-more-info-card)](LICENSE)
[![Home Assistant](https://img.shields.io/badge/Home%20Assistant-Compatibility-03a9f4)](#compatibility)

[Features](#features) · [Installation](#installation) · [Configuration](#configuration) · [Examples](#examples) · [Layout and sizing](#layout-and-sizing)

[Using the card](#using-the-card) · [Compatibility](#compatibility) · [Troubleshooting](#troubleshooting) · [Architecture](#architecture-and-development) · [Comparison](#comparing-more-info-cards)

<img src="docs/images/hero.webp" alt="An annotated native shutter showing configurable groups, alongside overlapping light, climate, vacuum, timer and humidifier cards." width="100%">

</div>

Instead of opening an entity’s More Info dialog every time, access its native Home Assistant controls directly on your dashboard. Native More Info Card uses Home Assistant’s own frontend components, so the controls look and behave just as they do in More Info.

**All entity domains can be selected.** Home Assistant determines which native More Info components to display, including default state/history views and specialized controls for lights, climate, covers, switches, media players and many more.

## Features

- **Use native controls across all entity domains.** The card embeds Home Assistant’s own frontend components. Sliders, selectors, gestures and confirmation prompts work the same way they do in More Info. Entities without dedicated controls use the standard state and history information Home Assistant provides.
- **[Choose what opens on the dashboard](#choose-a-view).** Keep More Info as the default or put a screen you normally reach through a dialog directly on the dashboard. The editor shows which views are available for the entity, your account and the app you’re using.
- **Show the same entity in multiple ways.** Keep frequently used controls on an overview, show history and activity on a monitoring dashboard, or put both cards side by side. Each card remembers its own settings.
- **[Choose which controls stay visible](#configuration).** Show or hide the state and timestamp, main control, action buttons, favorites, additional controls, history and activity wherever available. You can switch views and return to More Info without losing those choices.
- **[Control a group as a whole](#control-a-group-from-one-place).** Keep the shared controls and choose whether to display individual member tiles underneath. You can still open the group’s full More Info dialog to adjust a single member.
- **[Inspect live entity data](#reveal-details-when-needed).** Show Details on its own or add an expandable row below the controls. Copy the entity ID, check when the state changed and inspect attributes. The expandable row also offers read-only YAML.
- **[Configure visually](#visual-editor-example) or use YAML.** Pick an entity, give the card an optional title and preview changes without sending device commands. Enable **Show name** to follow the entity’s name, or enter a custom title for this card.
- **[Fit the card to your layout](#layout-and-sizing).** In Sections, choose the width and let the height follow the visible content. In Masonry, the card reports its measured height automatically. It follows Home Assistant’s [theme, language and text direction](#themes-and-languages).

The card runs entirely in the frontend. It requires no additional integration, helper entities or external services and adds no polling or telemetry.

## Installation

### Marketplace (recommended)

[![Open Native More Info Card in Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=thomasgregg&repository=native-more-info-card&category=plugin)

1. Open the custom repository with the button above. Alternatively, go to Settings → Marketplace → Add from link, enter `https://github.com/thomasgregg/native-more-info-card` and choose Dashboard if asked.
2. Install Native More Info Card.
3. Refresh your browser or reload the Companion app frontend.

### Manual installation

1. Download `native-more-info-card.js` from the assets under [GitHub Releases](https://github.com/thomasgregg/native-more-info-card/releases).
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
| `view` | `info` | Selects the [primary view](#choose-a-view) that fills the card. |
| `show_name` | `false` | Shows a title above the controls. |
| `name` | Entity name | Overrides the title on this card when Show name is on. |
| `show_state` | `true` | Shows the state and last-changed time. Turn it off to hide both, even when the entity is unknown or unavailable. |
| `show_control` | `true` | Shows the [main control](#keep-just-the-main-control). Turn it off to [keep favorites within reach](#keep-favorites-within-reach). |
| `show_buttons` | `true` | Shows the [action row](#keep-just-the-main-control), including Stop or Pause where available. |
| `show_favorites` | `true` | Shows favorite colors, positions or presets. |
| `show_secondary_controls` | `true` | Shows additional controls, such as a vacuum’s fan speed selector. |
| `show_members` | `true` | [Show group members](#control-a-group-from-one-place) displays a tile for each member below the shared controls. |
| `show_history` | `true` | Shows the history graph. |
| `show_logbook` | `true` | Shows recent events under Activity. |
| `details` | `hidden` | Sets how the [Details row](#reveal-details-when-needed) opens in More Info. Choose `hidden`, `collapsed` or `expanded`. |

### Visual editor example

Preview how much space the card will take and decide which controls to keep before saving. In this example, the shutter has a custom title and its Details row starts collapsed.

<img src="docs/images/card-editor-dialog.png" alt="Home Assistant card editor with Details set to Collapsed and a closed Details row below the Office shutter controls." width="100%">

- Leave Name blank to follow the entity’s friendly name. Turning off Show name preserves a custom title.
- Select a group with member tiles to see [Show group members](#control-a-group-from-one-place). The preview updates as you toggle it.
- Choose Hidden under Details to remove the row.
- Expand Details or tap `{}` to view YAML in the [preview](#editor-preview). These actions leave the saved starting view unchanged.

### Choose a view

Use **View** to open a native screen directly on your dashboard. Each card displays one view at a time.

1. Select the **Entity** in the card editor.
2. Open **View** and choose one of the screens available for that entity and your account.
3. Optionally enable **Show name**, then **Save**. Use the controls on the dashboard. The preview blocks device commands.

<img src="docs/images/view-gallery.png" alt="Previews of all eight views, in table order. More Info, History &amp; activity, Details, Related, Add to, Voice assistants, Browse media and Clean areas." width="100%">

The selected view fills the card. Switch back to **More Info** to restore your control switches and optional Details row.

**The card supports eight views.** The first six work across multiple entity domains. **Browse media** requires a media player that supports browsing, and **Clean areas** requires a vacuum that supports area cleaning. The editor shows only the views available for your entity, account and Home Assistant setup. The [guide to 63 entity domains](docs/entity-views.md) shows what you can put on the dashboard and which actions still open a dialog.

| View | YAML value | What appears |
| --- | --- | --- |
| More Info | `info` | The usual entity controls. This is the default when you omit `view`. |
| [History & activity](#show-two-views-of-the-same-entity) | `history` | The entity’s native More Info history and activity sections. Home Assistant may show just one. This is separate from the History Graph dashboard card. |
| Details | `details` | Entity information and attributes as grouped rows. |
| Related | `related` | Linked devices, automations and scripts. Requires an administrator. |
| Add to | `add_to` | Destinations available to administrators or actions provided by a supported Companion app. |
| Voice assistants | `voice_assistants` | Exposure and aliases for a registered entity. Requires an administrator. Changes apply to the entity everywhere. |
| [Browse media](#browse-and-play-media) | `media_browser` | The library of a player that supports browsing. Selecting a track can start playback immediately. |
| [Clean areas](#choose-rooms-to-clean) | `clean_areas` | The room picker for a vacuum that supports area cleaning. |

## Examples

These examples use simulated entities. Replace the entity IDs with your own.

### Customize More Info

#### Start with the native controls

Select an entity to put its native controls on the dashboard.

<p align="center">
  <img src="docs/images/domain-gallery.png" alt="Home Assistant controls for a shutter, light, thermostat, humidifier, vacuum and timer." width="680">
</p>

<details>
<summary>Show YAML</summary>

```yaml
type: custom:native-more-info-card
entity: climate.hallway
show_name: true
name: Climate
```

</details>

#### Keep just the main control

Hide the state, action buttons and favorites for a more compact card.

<img src="docs/images/shutter-controls.png" alt="The same shutter with all controls on the left and only the title, graphic and position or tilt selector on the right." width="100%">

<details>
<summary>Show YAML</summary>

```yaml
type: custom:native-more-info-card
entity: cover.living_room
show_name: true
name: Shutter
show_state: false
show_buttons: false
show_favorites: false
```

</details>

#### Keep favorites within reach

Turn off **Show main control** to keep the color presets visible without the brightness slider.

<img src="docs/images/light-presets.png" alt="The same light with the brightness slider on the left and a shorter card with power, modes and favorite colors on the right." width="100%">

<details>
<summary>Show YAML</summary>

```yaml
type: custom:native-more-info-card
entity: light.living_room
show_name: true
name: Light
show_control: false
```

</details>

<a name="group-members"></a>

#### Control a group from one place

Hide the individual tiles and keep one dimmer for all four lights.

<img src="docs/images/group-members.png" alt="Two Living room cards. With Show group members on, four individual bulb tiles appear below the dimmer and power button. With it off, only the group controls remain." width="100%">

<details>
<summary>Show YAML</summary>

```yaml
type: custom:native-more-info-card
entity: light.living_room
show_name: true
show_members: false
```

</details>

<a name="entity-details"></a>

#### Reveal details when needed

Set **Details** to **Collapsed** to tuck the attributes into an expandable row below the controls.

<img src="docs/images/shutter-details.png" alt="The shutter is 100% open with Details collapsed on the left. The expanded section on the right shows its entity ID, state, timestamps and attributes." width="100%">

<details>
<summary>Show YAML</summary>

```yaml
type: custom:native-more-info-card
entity: cover.lab_shutter
details: collapsed
```

</details>

### Display a different view

<a name="media-browser"></a>

#### Browse and play media

Open the library directly on your dashboard with **View → Browse media**.

<p align="center">
  <img src="docs/images/media-folders.png" alt="Kitchen speaker showing folders including Acoustic mornings and Dinner jazz." width="49%">
  <img src="docs/images/media-tracks.png" alt="The same card inside Acoustic mornings, showing playable tracks and a Back button." width="49%">
</p>

<details>
<summary>Show YAML</summary>

```yaml
type: custom:native-more-info-card
entity: media_player.kitchen
view: media_browser
show_name: true
name: Kitchen speaker
```

</details>

<a name="clean-areas"></a>

#### Choose rooms to clean

Replace the usual vacuum controls with the room picker using **View → Clean areas**.

<img src="docs/images/clean-areas.png" alt="Downstairs vacuum in More Info on the left. On the right, Kitchen is selected first and Living Room second in the room picker." width="100%">

<details>
<summary>Show YAML</summary>

```yaml
type: custom:native-more-info-card
entity: vacuum.downstairs
view: clean_areas
show_name: true
name: Downstairs
```

</details>

#### Show two views of the same entity

To see recent changes alongside the controls, use the same entity on both cards and select **History & activity** on the second.

<img src="docs/images/controls-and-history.png" alt="A shutter’s position and tilt controls on the left and the same shutter’s history and activity on the right." width="100%">

<details>
<summary>Show YAML</summary>

```yaml
type: horizontal-stack
cards:
  - type: custom:native-more-info-card
    entity: cover.living_room
    show_name: true
    name: Shutter
    show_state: false
    show_buttons: false
    show_favorites: false
  - type: custom:native-more-info-card
    entity: cover.living_room
    view: history
    show_name: true
    name: History & activity
```

</details>

## Layout and sizing

In a Sections dashboard, open the Layout tab to set the width. The card starts at 12 columns, the full width of a section. Leave Fit height to content enabled so it adjusts when you change the width, visible controls, theme or language. Masonry uses the measured card height automatically.

### Place two cards side by side

Fit two controls on one row while letting each card adjust to its contents. Give each card six columns in the same section and leave **Fit height to content** on.

Here a gate and a shutter both have Open and Close buttons, so their controls line up. Use the YAML below for the shutter. For the gate, change `entity` to `cover.driveway_gate` and `name` to `Driveway gate`.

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

In our [layout tests](docs/domain-audit.md), 61 of the 63 examples fit at 246 px. Only the Assist chat and the media player’s bottom controls overflowed. All 63 examples fit at 420 px.

If the activity text wraps or the media library feels cramped, try giving that card a full section. The media browser scrolls within the card.

### Home Assistant's eight-row editor limit

The row picker stops at eight. The dashboard can still grow taller when Fit height to content is on. For fixed rows, the editor uses the measured preview height as a minimum. Explicit YAML constraints can override it.

## Using the card

### What each entity shows

Open the entity’s More Info dialog to see which controls Home Assistant provides. Two entities in the same domain can offer different controls because their integrations expose different capabilities.

| What you want to see | Where to find it |
| --- | --- |
| The current state and when it last changed | **More Info** → **Show state** |
| The main slider, dial, graphic or other interactive control | **More Info** → **Show main control** or **Show graphical control** |
| Commands, saved presets or secondary settings | Use the corresponding visibility switches in **More Info**. Each switch applies to a whole group of controls. |
| A graph or a timeline of recent events | Enable **Show history** or **Show activity** in More Info, or choose **History & activity** to give them the full card. |
| Entity ID, timestamps and attributes | Choose **Details** or expand the [Details row](#reveal-details-when-needed) in More Info. |
| Another native screen for this entity | Check the [View menu](#choose-a-view) after selecting the entity. |

The editor remembers your choices if a control temporarily disappears. Individual buttons, confirmation prompts and unfamiliar controls keep their native behavior.

### Editor preview

The preview blocks device commands while you edit. Cameras request a still image, which can wake a camera depending on its integration. Assist loads the chat with input disabled. On the dashboard, both use their normal native views.

### Navigation

With **More Info** selected, tapping **By area** opens the room picker in a dialog. Back returns to the dashboard. With **Clean areas** selected, the picker stays on the dashboard. In **Browse media**, Back moves up through folders within the card.

### Themes and languages

The card inherits Home Assistant’s typography, text direction and theme, including custom themes and [dark mode](docs/images/dark-mode.png). The editor and card messages support English, German and French, with English fallback. Home Assistant translates the native controls, states and timestamps.

## Compatibility

The card supports Sections and Masonry dashboards. See the [installation requirements](hacs.json) for the minimum Home Assistant release.

We [compare the card with Home Assistant’s More Info dialog](docs/domain-audit.md) using one simulated entity from each of the [63 domains in the guide](docs/entity-views.md). The same test opens the shared views available to the lab administrator. Separate tests exercise selected commands and interactions in Chromium, Firefox and WebKit.

Physical phones, desktop Safari, non-admin permissions and integration-specific camera or media behavior need [separate checks](docs/release-checklist.md). Keep a physical emergency stop available wherever one is required.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The picker omits the card or reports “Custom element doesn't exist” | Check the [installation](#installation), confirm only one card resource is loaded and refresh the frontend. |
| No card suggestion for an entity | Use Add card → By card, search for Native More Info and select the entity manually. |
| The View menu is missing | Select an entity first. If the menu is still missing, check the [installation](#installation) and refresh the frontend. In Marketplace, enable pre-releases to see all available builds. |
| Browse media or Clean areas is missing | Check the entity’s More Info dialog for **Browse media** or **Cleaning → By area**. A player can support playback without browsing. Switching to an incompatible entity resets View to More Info. |
| A saved view is unavailable | Check the current account’s permissions and the entity’s capabilities. If a component fails to load, try Retry or open More Info. |
| A visibility switch is missing | Select More Info. Compare the entity’s [native controls](#what-each-entity-shows) with the preview. [Show group members](#control-a-group-from-one-place) requires a member tile grid. Legacy `group.*` lists stay visible. |
| Details is missing | Set [Details](#reveal-details-when-needed) to Collapsed or Expanded. |
| Stop is missing | Enable Show action buttons on a cover that supports Stop. |
| The row picker shows too few rows | Enable Fit height to content. See the [eight-row limit](#home-assistants-eight-row-editor-limit). |
| Controls look different after a Home Assistant update | Compare the full More Info dialog. If the card no longer recognizes a control, it leaves it visible. |

[Report an issue](https://github.com/thomasgregg/native-more-info-card/issues/new) with your Home Assistant and card setup, browser or Companion app, entity domain and device class, relevant YAML and a screenshot with personal details removed.

## Architecture and development

### Native-first design

The editor and dashboard share one set of rules for choosing a view. The editor uses them to build the View menu. When someone opens the dashboard, the card checks the selected view against the current entity, user and client before loading the native component.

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
