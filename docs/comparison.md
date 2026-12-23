# Comparing More Info cards

All three projects bring Home Assistant’s More Info content to a dashboard. The main difference is how much of that content you can choose to display and where you can place it.

- **Native More Info Card** lets you choose which groups of controls appear on a standalone card. For example, you can hide the preset positions and keep the shutter slider and Stop button. The 0.5.0 beta also lets you put a [media browser](../README.md#media-browser) or [vacuum room picker](../README.md#clean-areas) on its own card.
- **Thomas Lovén’s More Info Card** displays one entity with an optional title. If you already use `custom:more-info-card`, see [how to carry over your settings](#migrating-an-existing-card).
- **UIX Forge’s More-info spark** lets you place More Info inside a UIX layout. It can also show just the Details section, which inspired the collapsible section in Native More Info Card.

## What you can configure

| Feature | Native More Info Card | Thomas Lovén’s More Info Card | UIX Forge’s More-info spark |
| --- | --- | --- | --- |
| Setup | Standalone dashboard card. No backend integration needed. | Standalone dashboard card. No backend integration needed. | Install UIX and add a spark to a blank or existing Forge layout. |
| Visual editor | Select an entity and title. In the beta, choose a [view](../README.md#choose-a-view). More Info has switches for groups and a Details row. | Select an entity. Set a custom title in YAML. | Configure the spark in the Forge editor, including its entity, placement and content. |
| Control discovery | The preview detects groups you can toggle. Unrecognized controls stay visible. | The editor offers an entity picker with no group detection. | The spark configures the whole view and Details independently. |
| Hide individual groups | Switches for state, main control, actions, presets, secondary controls, history and activity, where available. | No group switches. | `info: false` hides the entire Information view. No group switches. |
| Details on load | Hidden by default, collapsed or expanded. | No separate Details section. | Hidden by default. `details: true` adds a collapsed section. |
| Details without controls | Choose `view: details` in the 0.5.0 beta. | No separate Details section. | Combine `info: false` and `details: true`. |
| Entity data as YAML | Expand the Details row in More Info and tap `{}` for read-only YAML. | No built-in YAML toggle. | Open Details and tap the code button for YAML. |

## YAML examples

Replace `cover.office` with your shutter’s entity ID.

### Native More Info Card

Keep the position control and action buttons, hide favorite positions and start with Details collapsed.

```yaml
type: custom:native-more-info-card
entity: cover.office
show_favorites: false
details: collapsed
```

For a card that shows only the entity information and attributes, use the beta’s Details view.

```yaml
type: custom:native-more-info-card
entity: cover.office
view: details
```

### Thomas Lovén’s More Info Card

Display the shutter with a custom title.

```yaml
type: custom:more-info-card
entity: cover.office
title: Office shutter
```

### UIX Forge’s More-info spark

Show just the collapsible Details section. Remove `info: false` to include the shutter controls above it.

```yaml
type: custom:uix-forge
forge:
  mold: card
  sparks:
    - type: more-info
      entity: cover.office
      info: false
      details: true
```

## Migrating an existing card

To switch from Thomas Lovén’s card, [install Native More Info Card](../README.md#installation), keep your `entity` and change `type` to `custom:native-more-info-card`. To preserve a custom `title`, move its value to `name` and enable `show_name`. To follow the entity’s friendly name, omit `name` and keep `show_name: true`.

```yaml
type: custom:native-more-info-card
entity: cover.office
show_name: true
name: Office shutter
```

## Rendering and compatibility

| Area | Native More Info Card | Thomas Lovén’s More Info Card | UIX Forge’s More-info spark |
| --- | --- | --- | --- |
| Native components | Embeds `ha-more-info-info` by default. The beta can mount another [native view](../src/native-views.ts) directly. | Uses `more-info-content` and, for most domains, `state-card-content`. | Embeds `ha-more-info-info` and optionally `ha-more-info-details` in the Forge layout. |
| Entity domains | Accepts any domain. The editor shows a camera still or the read-only Assist chat. | Excludes `input_number`, `input_select`, `input_text`, `number`, `scene` and `select` from More Info rendering. | No domain list in the spark. Home Assistant chooses the view for the specified or inherited entity. |
| Sizing | Measures content as it changes in Sections and Masonry. [Some controls need more width](../README.md#native-width-requirements). | Reports a fixed size of 5 to Masonry. This is a layout estimate. | Uses the host card’s grid options or Forge overrides. CSS variables control Details spacing and maximum height. |
| Themes and language | Inherits Home Assistant’s theme and translations. Card labels support English, German and French. | Native card styling and localized entity picker. The “No More Info Available” message is in English. | UIX theme styling and native translations. The spark’s Details heading and button labels are in English. |
| Automated checks | [55-domain rendering audit](domain-audit.md), selected device commands and [scheduled checks against the latest stable release](../.github/workflows/compatibility.yml). | The reviewed tree includes a [Docker test setup](https://github.com/thomasloven/lovelace-more-info-card/tree/c0a9c942851c1c5370e8de102eb96597fb845d85/test). No automated compatibility workflow was present. | [Browser tests](https://github.com/Lint-Free-Technology/uix/blob/v10.0.0/tests/README.md) run against Home Assistant, including [Details-only rendering](https://github.com/Lint-Free-Technology/uix/blob/v10.0.0/tests/visual/scenarios/forge/34_forge_spark_more_info_info_false.yaml) and child dialogs. |

## Versions and sources

Native More Info Card was updated here for the 0.5.0 beta. The other projects were reviewed on 20 December 2026 using their source and documentation. They were not run through Native More Info Card’s test suite.

- **Native More Info Card** · [v0.5.0-beta.2](https://github.com/thomasgregg/native-more-info-card/releases/tag/v0.5.0-beta.2). See the [editor](../src/native-card-editor.ts), [visibility options](../src/visibility.ts) and [Details implementation](../src/native-details.ts).
- **Thomas Lovén’s More Info Card** · [Latest commit on master at review time](https://github.com/thomasloven/lovelace-more-info-card/commit/c0a9c942851c1c5370e8de102eb96597fb845d85), 29 June 2021. See the [renderer](https://github.com/thomasloven/lovelace-more-info-card/blob/c0a9c942851c1c5370e8de102eb96597fb845d85/src/main.ts) and [editor](https://github.com/thomasloven/lovelace-more-info-card/blob/c0a9c942851c1c5370e8de102eb96597fb845d85/src/editor.ts).
- **UIX Forge** · [v10.0.0](https://github.com/Lint-Free-Technology/uix/releases/tag/v10.0.0), released 15 December 2026. See the [spark options](https://github.com/Lint-Free-Technology/uix/blob/v10.0.0/docs/source/forge/sparks/more-info.md), [implementation](https://github.com/Lint-Free-Technology/uix/blob/v10.0.0/src/forge/sparks/uix-spark-more-info.ts) and [Forge editor](https://github.com/Lint-Free-Technology/uix/blob/v10.0.0/src/forge/uix-forge-editor.ts).

[Back to Native More Info Card](../README.md)
