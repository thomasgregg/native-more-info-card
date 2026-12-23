<h1 align="center">Native More Info Card</h1>

<div align="center">

**Home Assistant's native entity controls, directly on your dashboard.**

[![Download](https://img.shields.io/badge/Download-GitHub-24292f)](https://github.com/thomasgregg/native-more-info-card/releases)
[![Validation](https://github.com/thomasgregg/native-more-info-card/actions/workflows/validate.yml/badge.svg)](https://github.com/thomasgregg/native-more-info-card/actions/workflows/validate.yml)
[![License](https://img.shields.io/github/license/thomasgregg/native-more-info-card)](LICENSE)
[![Home Assistant](https://img.shields.io/badge/Home%20Assistant-Compatibility-03a9f4)](#compatibility)

[Features](#features) · [Installation](#installation) · [Configuration](#configuration) · [Examples](#examples) · [Layout and sizing](#layout-and-sizing)

[Compatibility](#compatibility) · [Troubleshooting](#troubleshooting) · [Architecture](#architecture-and-development) · [Comparison](#comparing-more-info-cards)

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

<a name="using-the-card"></a>

## Configuration

Choose an entity and a [view](#choose-a-view). The default **More Info** view lets you show or hide groups of controls. To see which controls your entity supports, open its More Info dialog in Home Assistant.

| Option | Default | What it does |
| --- | --- | --- |
| `entity` | Required | Selects the Home Assistant entity. |
| `view` | `info` | Selects the [primary view](#choose-a-view) that fills the card. |
| `show_name` | `false` | Shows a title above the controls. |
| `name` | Entity name | Overrides the title on this card when Show name is on. |
| `show_state` | `true` | Shows the state and last-changed time. Turn it off to hide both, even when the entity is unknown or unavailable. |
| `show_control` | `true` | Shows the [main control](#compact-controls), such as a slider or dial. For covers, the editor calls this **Show graphical control**. |
| `show_buttons` | `true` | Shows the [entire action row](#compact-controls), including Stop or Pause where available. |
| `show_favorites` | `true` | Shows [favorite colors](#favorites), positions or presets. |
| `show_secondary_controls` | `true` | Shows additional controls, such as a vacuum’s fan speed selector. |
| `show_members` | `true` | [Show group members](#group-controls) displays a tile for each member below the shared controls. |
| `show_history` | `true` | Shows the history graph. |
| `show_logbook` | `true` | Shows recent events. The editor calls this **Show activity**. |
| `details` | `hidden` | Sets how the [Details row](#expandable-details) opens in More Info. Choose `hidden`, `collapsed` or `expanded`. |

<a name="editor-preview"></a>

### Visual editor example

This card displays **Lab Shutter** as **Office shutter** without renaming the entity in Home Assistant.

<img src="docs/images/card-editor-dialog.png" alt="Home Assistant card editor with Details set to Collapsed and a closed Details row below the Office shutter controls." width="100%">

- Turn on **Show name** and enter a title in **Name**. Leave it blank to use the entity’s name. Turning off **Show name** keeps your custom title for later.
- Toggle **Show favorite positions** to see how much space the presets take up.
- Expand **Details** and tap `{}` to inspect the YAML. The row will still start collapsed on the dashboard.

The preview blocks device commands and disables chat input in Assist. For cameras, it requests a still image, which can wake some cameras.

<a name="navigation"></a>

### Choose a view

The **View** menu shows which of the eight views are available for your entity, account and Home Assistant setup. For example, choose **Browse media** to open a speaker’s library directly on the dashboard.

<img src="docs/images/view-gallery.png" alt="Previews of all eight views, in table order. More Info, History &amp; activity, Details, Related, Add to, Voice assistants, Browse media and Clean areas." width="100%">

Each card shows one view at a time. Switch back to **More Info** to restore your previous controls and Details settings.

| View | YAML value | What appears |
| --- | --- | --- |
| More Info | `info` | The usual entity controls. This is the default when you omit `view`. |
| [History & activity](#history--activity) | `history` | The entity’s native More Info history and activity sections. Home Assistant may show just one. This is separate from the History Graph dashboard card. |
| Details | `details` | Entity information and attributes as grouped rows. |
| Related | `related` | Linked devices, automations and scripts. Requires an administrator. |
| Add to | `add_to` | Destinations available to administrators or actions provided by a supported Companion app. |
| Voice assistants | `voice_assistants` | Exposure and aliases for a registered entity. Requires an administrator. Changes apply to the entity everywhere. |
| [Browse media](#browse-media) | `media_browser` | The library of a player that supports browsing. Selecting a track can start playback immediately. |
| [Clean areas](#clean-areas) | `clean_areas` | The room picker for a vacuum that supports area cleaning. |

The [guide to 67 entity domains](docs/entity-views.md) shows which actions you can use on the dashboard and which still open a dialog.

## Examples

<a name="customize-more-info"></a>

### More Info controls

<a name="start-with-the-native-controls"></a>

<a name="what-each-entity-shows"></a>

#### Native controls

Controls depend on the device. For example, two lights may both support dimming, but only one may offer a color picker. The gallery shows examples from six domains.

<p align="center">
  <img src="docs/images/domain-gallery.png" alt="Home Assistant controls for a shutter, light, thermostat, humidifier, vacuum and timer." width="840">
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

<a name="keep-just-the-main-control"></a>

#### Compact controls

Hide the state, buttons and favorites to save space. Turning off **Show action buttons** also hides **Stop** on the shutter card. You can still use **Stop** in the entity’s full More Info dialog.

<p align="center">
  <img src="docs/images/shutter-controls.png" alt="The same shutter with all controls on the left and only the title, graphic and position or tilt selector on the right." width="840">
</p>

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

<a name="keep-favorites-within-reach"></a>

#### Favorites

Show saved colors without the brightness slider.

<p align="center">
  <img src="docs/images/light-presets.png" alt="The same light with the brightness slider on the left and a shorter card with power, modes and favorite colors on the right." width="840">
</p>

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
<a name="control-a-group-from-one-place"></a>

#### Group controls

One dimmer controls all four lights, with or without individual tiles.

<p align="center">
  <img src="docs/images/group-members.png" alt="Two Living room cards. With Show group members on, four individual bulb tiles appear below the dimmer and power button. With it off, only the group controls remain." width="840">
</p>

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
<a name="reveal-details-when-needed"></a>

#### Expandable details

Expand the row below the controls to see the entity’s attributes.

<p align="center">
  <img src="docs/images/shutter-details.png" alt="The shutter is 100% open with Details collapsed on the left. The expanded section on the right shows its entity ID, state, timestamps and attributes." width="840">
</p>

<details>
<summary>Show YAML</summary>

```yaml
type: custom:native-more-info-card
entity: cover.lab_shutter
details: collapsed
```

</details>

<a name="display-a-different-view"></a>

### Other views

<a name="media-browser"></a>
<a name="browse-and-play-media"></a>

#### Browse media

Browse folders and play tracks directly on the dashboard. **Back** takes you up one folder inside the card.

<p align="center">
  <img src="docs/images/media-browser.png" alt="Kitchen speaker showing the media folders on the left and the tracks in Acoustic mornings on the right." width="840">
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
<a name="choose-rooms-to-clean"></a>

#### Clean areas

Choose which rooms the vacuum should clean. In **More Info**, tapping **By area** opens the room picker in a dialog. **Back** returns to the dashboard. Choose **Clean areas** to keep the picker on the dashboard.

<p align="center">
  <img src="docs/images/clean-areas.png" alt="Downstairs room picker with Kitchen selected first and Living Room second." width="420">
</p>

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

<a name="show-two-views-of-the-same-entity"></a>

#### History & activity

Turn on **Show history** or **Show activity** in **More Info** to see a graph or recent events below the controls. To put them alongside the controls instead, add a second card for the same entity and choose **History & activity**.

<p align="center">
  <img src="docs/images/controls-and-history.png" alt="A shutter’s position and tilt controls on the left and the same shutter’s history and activity on the right." width="840">
</p>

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

<a name="card-layouts-in-sections"></a>

### Card layouts

<a name="place-two-cards-side-by-side"></a>

#### Place cards side by side

In this example, a driveway gate and an office shutter share a row. Both cards show their names and action buttons.

<p align="center">
  <img src="docs/images/half-width.png" alt="A driveway gate and an office shutter side by side, each taking half the row." width="504">
</p>

- **Sections** — Add both cards to the same section. In **Layout**, give each card six of the 12 columns and leave **Fit height to content** on.
- **Masonry** — Add a [Horizontal stack](https://www.home-assistant.io/dashboards/horizontal-stack/) card and put both cards inside it. They share the width of one Masonry column.

<details>
<summary>Show YAML</summary>

**Sections**

Add this card twice. For the gate, change `entity` to `cover.driveway_gate` and `name` to `Driveway gate`.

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

**Masonry**

Add the whole stack as one card.

```yaml
type: horizontal-stack
cards:
  - type: custom:native-more-info-card
    entity: cover.driveway_gate
    show_name: true
    name: Driveway gate
    show_state: false
    show_favorites: false
  - type: custom:native-more-info-card
    entity: cover.office
    show_name: true
    name: Office shutter
    show_state: false
    show_favorites: false
```

</details>

<a name="three-graphics-in-one-row"></a>

#### Compact graphical controls

To show just the main control for a blind, gate or shutter, keep **Show graphical control** on. Turn off the name, state, action buttons and favorites, and set **Details** to **Hidden**.

Hiding the action buttons also hides **Stop** on the card. You can still use it in the full More Info dialog.

- **Sections** — When the graphic stands alone, enable precise sizing in **Layout** and choose four columns per card. This fits three cards across a 12-column section. Covers with a position/tilt selector or group member tiles need more space.
- **Masonry** — Put the compact cards in a horizontal stack. The stack keeps them on one row, so check the controls on your smallest screen. If three feel cramped, use two per stack.

<details>
<summary>Show YAML</summary>

**Sections**

Add one card per cover and change `entity` for each one. The name and Details are hidden by default.

```yaml
type: custom:native-more-info-card
entity: cover.driveway_gate
show_state: false
show_buttons: false
show_favorites: false
grid_options:
  columns: 4
  rows: auto
```

**Masonry**

Replace the three example entity IDs with your own covers.

```yaml
type: horizontal-stack
cards:
  - type: custom:native-more-info-card
    entity: cover.driveway_gate
    show_state: false
    show_buttons: false
    show_favorites: false
  - type: custom:native-more-info-card
    entity: cover.office
    show_state: false
    show_buttons: false
    show_favorites: false
  - type: custom:native-more-info-card
    entity: cover.kitchen
    show_state: false
    show_buttons: false
    show_favorites: false
```

</details>

## Layout and sizing

In **Masonry**, the card reports its measured height automatically. To keep several cards together, see [Place cards side by side](#place-cards-side-by-side).

The width and row settings below apply to **Sections**. Cards start at the full width of a section. Open **Layout** to change the width. Leave **Fit height to content** on so the card adjusts when the width, controls, theme or language change.

### Native width requirements

Most cards can go down to [six columns](#place-cards-side-by-side). A [standalone cover graphic](#compact-graphical-controls) can go down to four. More Info for Assist and media players, as well as Browse media, require all 12 columns in the editor.

On a narrow phone, even six columns can be too tight for a light’s color controls. If the buttons overlap, give the card more columns or use the full section width. Fit height to content helps with wrapped text, but it cannot make a row of buttons narrower.

In our [layout tests](docs/domain-audit.md), 65 of the 67 examples fit at 246 px. Only the Assist chat and the media player’s bottom controls overflowed. All 67 examples fit at 420 px.

### Fixed height

Turn off **Fit height to content** and choose a row count to shorten a standalone cover graphic or the [media browser](#browse-media). The media library scrolls within the space left below the title and Back button. Other controls keep their native dimensions.

### Override minimums in YAML

Four cards in one row would leave just three columns per card. To try that layout, you can override the minimums in `grid_options`. This example requests three columns and four rows, even if the controls need more room.

<details>
<summary>Show YAML</summary>

```yaml
type: custom:native-more-info-card
entity: light.bathroom_vanity
grid_options:
  columns: 3
  rows: 4
  min_columns: 3
  min_rows: 4
```

</details>

**These limits also apply when you reopen Layout.** They change the grid cell only. Native sliders and buttons can spill into another card or become difficult to tap. Test on your smallest screen. To keep automatic height, use `rows: auto` and omit `min_rows`. Remove both minimums to restore the normal limits.

### Home Assistant's eight-row editor limit

The row picker stops at eight. The dashboard can still grow taller when Fit height to content is on. For fixed rows, Layout uses the measured preview height as a minimum unless a responsive graphic or media viewport can shrink. Explicit YAML constraints can override the minimum.

## Compatibility

The card supports Sections and Masonry dashboards. See the [installation requirements](hacs.json) for the minimum Home Assistant release.

We [compare the card with Home Assistant’s More Info dialog](docs/domain-audit.md) using one simulated entity from each of the [67 domains in the guide](docs/entity-views.md). The same test opens the shared views available to the lab administrator. Separate tests exercise selected commands and interactions in Chromium, Firefox and WebKit.

Physical phones, desktop Safari, non-admin permissions and integration-specific camera or media behavior need [separate checks](docs/release-checklist.md). Keep a physical emergency stop available wherever one is required.

### Themes and languages

The card inherits Home Assistant’s typography, text direction and theme, including custom themes and [dark mode](docs/images/dark-mode.png). The editor and card messages support English, German and French, with English fallback. Home Assistant translates the native controls, states and timestamps.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The picker omits the card or reports “Custom element doesn't exist” | Check the [installation](#installation), confirm only one card resource is loaded and refresh the frontend. |
| No card suggestion for an entity | Use Add card → By card, search for Native More Info and select the entity manually. |
| The View menu is missing | Select an entity first. If the menu is still missing, check the [installation](#installation) and refresh the frontend. In Marketplace, enable pre-releases to see all available builds. |
| Browse media or Clean areas is missing | Check the entity’s More Info dialog for **Browse media** or **Cleaning → By area**. A player can support playback without browsing. Switching to an incompatible entity resets View to More Info. |
| A saved view is unavailable | Check the current account’s permissions and the entity’s capabilities. If a component fails to load, try Retry or open More Info. |
| A visibility switch is missing | Select **More Info** and compare the entity’s [native controls](#native-controls) with the preview. If a control temporarily disappears, the editor remembers your setting. |
| Show group members is missing | Check whether the group has a [grid of member tiles](#group-controls). Legacy `group.*` lists stay visible. |
| Details is missing | Set [Details](#expandable-details) to Collapsed or Expanded. |
| Stop is missing | Enable Show action buttons on a cover that supports Stop. |
| The row picker shows too few rows | Enable Fit height to content. See the [eight-row limit](#home-assistants-eight-row-editor-limit). |
| Controls look different after a Home Assistant update | Compare the full More Info dialog. If the card no longer recognizes a control, it leaves it visible. |

[Report an issue](https://github.com/thomasgregg/native-more-info-card/issues/new) with your Home Assistant and card setup, browser or Companion app, entity domain and device class, relevant YAML and a screenshot with personal details removed.

## Architecture and development

### Native-first design

The [view registry](src/native-views.ts) lists the eight native views and their requirements. The editor uses it to build the **View** menu. On the dashboard, the card rechecks those requirements as the entity’s capabilities, user permissions or app features change.

```mermaid
flowchart TD
    Registry["View registry"] --> Editor["Visual editor"]
    Editor --> Config{"Selected view"}
    YAML["Manual YAML"] --> Config
    Config -->|More Info| Info["More Info adapter"]
    Info --> Controls["Home Assistant selects controls"]
    Controls --> Options["Apply visibility and Details settings"]
    Config -->|Other views| Check{"Still available?"}
    Registry -.-> Check
    Check -->|No| Message["Show unavailable message"]
    Check -->|Yes| Loader["Load the native component"]
    Loader --> Adapter["View adapter connects inputs and events"]
    Options --> Layout["Shared card layout and sizing"]
    Adapter --> Layout
```

For example, in **Browse media**, the adapter keeps track of the current folder and handles **Back**. Home Assistant displays the library, enforces permissions and plays the selected track. The [architecture guide](docs/architecture.md) covers playback, live updates, recovery and how to add a view.

[Contributing](CONTRIBUTING.md) · [Compatibility checks](.github/workflows/compatibility.yml) · [Release history](https://github.com/thomasgregg/native-more-info-card/releases) · [Download analytics](https://thomasgregg.github.io/hacs-downloads/?project=native-more-info-card)

Download counts come from public GitHub release counters. The card collects no usage data.

## Comparing More Info cards

[Compare Native More Info Card, Thomas Lovén’s More Info Card and UIX Forge](docs/comparison.md) for differences in controls, Details and compatibility, plus migration instructions for `custom:more-info-card`.

The [UIX More-info spark](https://uix.lf.technology/forge/sparks/more-info/) inspired the collapsible Details section.

## License

[MIT](LICENSE). Native More Info Card is an independent community project and is not affiliated with or endorsed by Home Assistant or the Open Home Foundation.
