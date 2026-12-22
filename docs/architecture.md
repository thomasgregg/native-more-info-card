# Architecture and validation

By default, the card embeds Home Assistant’s [Information view](https://github.com/home-assistant/frontend/blob/20261125.5/src/dialogs/more-info/ha-more-info-info.ts) and optionally its Details view. Home Assistant renders the controls and handles interactions, permissions, confirmations and service calls. The card manages configuration, visibility, layout and the lifetime of those views. The [README diagram](../README.md#native-first-design) shows how the pieces fit together.

## From entity selection to rendering

1. The [picker](../src/entity-suggestion.ts) looks for a suitable example among unused entities, then tries the fallback list. Adding a card by entity uses the selected ID directly if it is available. If no example qualifies, the editor asks for an entity. The manual selector accepts all domains.
2. The [card](../src/native-more-info-card.ts) creates an `ha-card` shell. The [loader](../src/native-info-loader.ts) shares a pending wait for `ha-more-info-info` across cards. If the component fails to load, the card offers a retry and a link to the normal More Info dialog.
3. The [adapter](../src/native-info-adapter.ts) sets the entity ID and passes through the original `hass` object. Home Assistant’s [router](https://github.com/home-assistant/frontend/blob/20261125.5/src/dialogs/more-info/more-info-content.ts) selects and loads the entity control. The [registry helper](../src/entity-registry.ts) shares in-flight requests for the same connection and entity. It discards completed requests so later lookups can get fresh metadata.
4. Ordinary state, theme and visibility updates reuse the mounted view. Entity changes and disconnection release observers, controllers and local overrides. Generation checks prevent a late load or registry response from updating a replacement view.

## Selecting a primary view

The [view registry](../src/native-views.ts) describes HA tags, target properties, entity features and account conditions for the editor and runtime. It is independent of the visibility profiles. Only the default Information view mounts the control inspector and expansion panel. An entity or view change invalidates pending work. Alternate views also unmount when access changes or HA disconnects.

The [view loader](../src/native-view-loader.ts) uses the already registered More Info modules where possible. Media, vacuum and voice settings rely on internal frontend handlers. A detached native owner emits its request locally. The card validates the expected request and invokes HA’s own importer. Nothing is clicked or attached to the live dialog. The media callback is used only for a selection on the current live card. The [adapter](../src/native-view-adapter.ts) owns the local path and Back button. It gives HA’s virtualized media library a viewport, leaving scrolling to HA. This is the exception to the usual intrinsic sizing rule.

The supported contracts are pinned to the test baseline. An incompatible request or missing definition goes through the normal loading failure UI. Never accept arbitrary tags, handlers or imports from card YAML. Entity settings and vacuum mapping require the dialog’s unsaved-change tracking. Code prompts require an explicit operation. Keep those flows in the original dialog.

## Adaptive visibility and editor

The [configuration options](../src/visibility.ts) describe what the user wants to see. The [inspector](../src/native-roles.ts) identifies the corresponding native components and known action rows. The [visibility adapter](../src/native-visibility.ts) watches those components for structural changes, including controls that load later. It restores the original inline values and priorities when an override ends.

Inspection stops at the known native wrappers. An unrecognized action row, a nested entity or a custom More Info view keeps its controls. An empty native menu does not produce a switch. When the menu gains controls, the editor can offer it again.

The [cover profile](../src/cover-visibility.ts) handles position, tilt, action buttons and favorites. A position/tilt selector can remain useful when the main graphic is hidden. Missing capability data leaves the buttons visible.

Both the cover profile and the shared inspector apply `show_state` to the native state header regardless of the entity’s current value. The editor keeps the switch available when a recognized header reports `unknown` or `unavailable`. Home Assistant still controls how the graphical control responds. Missing entities and lost connections have separate alerts.

### Editor preview

The [editor](../src/native-card-editor.ts) builds a native `ha-form`. The [visibility bridge](../src/visibility-preview-bridge.ts) accepts reports from the connected preview in the same edit dialog for the selected entity. Until it has a matching report, the editor uses cover capabilities where available and otherwise offers the optional title. Changes follow Home Assistant’s `config-changed` flow. Settings for temporarily unavailable options survive an entity change.

Native device controls are inert in previews. The card also blocks command events during capture and detects the card picker even when Home Assistant omits the preview flag. The edit dialog allows local Details and YAML interactions. A [camera preview](../src/camera-preview.ts) requests one authenticated still per mount. Assist can load its greeting but cannot submit a prompt.

### Group members

Home Assistant places the member grid immediately after the entity control in the same router. Hiding the grid leaves the group’s controls mounted.

1. [NativeMembers](../src/native-members.ts) looks for a direct `hui-section` immediately after the routed control. It accepts a nonempty grid of inline tiles only when every tile belongs to the group. It checks registry `capabilities.group_entities` first, then the state attributes `group_entities` and `entity_id`, in that order.
2. The editor offers [Show group members](../README.md#group-members) when it detects this grid. Old-style `group.*` lists, nested controls, custom More Info views and unfamiliar sections stay untouched.
3. With `show_members: false`, a Lit controller supplies a local copy of the section configuration with `disabled: true` after the router renders. Home Assistant hides the section. The controller reuses the copy on unrelated updates and keeps the switch available so the user can turn it back on.
4. When the user restores the grid or the card disconnects, the controller restores the native configuration only if its own copy is still active. A newer configuration from Home Assistant takes precedence. Other cards and the full More Info dialog retain their own settings.

## Spacing and sizing

The default view keeps content in normal document flow. It adds no fixed content height or internal scrollbar. The cover wrapper can shrink to the available width. Assist and media players request a full-width section because their native controls can overflow narrow cards.

### Spacing between sections

Home Assistant uses margins to separate controls. Hiding a later component can leave a margin on the last visible one. The adapter handles known cover controls, empty menus and specific fan control rows. It preserves the gaps between visible controls and restores margins when the controls return.

### State, History and Activity

A window group illustrates the problem. Hide History, Activity and the member tiles, and the state row still has a bottom margin for the section that used to follow it. The native content area already supplies its own padding.

[NativeVisibility](../src/native-visibility.ts) checks the summary after applying the visibility settings. It also listens for `section-visibility-changed` because Home Assistant can hide the grid after the initial render without changing its children.

[trailingSummaryRow](../src/native-roles.ts) selects a row only when all of these conditions hold.

- The native summary starts with the state row, followed by optional History and Activity rows in that order.
- The router is empty or contains an empty default view. If a member grid follows, the card must have recognized it, requested that it be hidden and observed Home Assistant mark it hidden.
- The card actually hides a section after the last visible row. A saved option for a missing section alone has no effect.

The adapter temporarily sets only that row’s bottom margin to zero. It keeps the theme’s content padding and all gaps between visible rows. Showing a section again restores the previous margin on the preceding row. Default visibility, custom views and unfamiliar layouts keep their original summary spacing.

### Native Layout editor measurement bridge

A `ResizeObserver` measures the card shell after changes to content or width. A theme change also schedules a measurement because grid metrics can change while the shell stays the same size. [Card layout](../src/card-layout.ts) converts the measured height to a minimum row count using the inherited row height and gap, falling back to Home Assistant’s defaults.

| Layout | How the measurement is used |
| --- | --- |
| Sections with Fit height to content | Content sets the natural height. The card reports `rows: auto`. |
| Sections with numeric rows | A change to the minimum row count triggers `card-updated` so Home Assistant can recalculate the grid. A fixed allocation can still leave unused space outside the card. |
| Masonry | `getCardSize()` reports the measured height in Home Assistant’s card-size units. |
| Layout editor | The [measurement bridge](../src/layout-preview-bridge.ts) passes the visible preview’s row count to the detached `hui-card` that Home Assistant uses for sizing. |

The bridge matches the exact current `hui-card.config` object. Two cards for the same entity can have different widths and settings. Only a connected Sections preview inside the edit dialog publishes measurements. The bridge uses weak references and clears stale measurements on removal or configuration changes.

The picker displays up to eight rows. This limit applies to the detached picker’s metadata. The dashboard measures its own content at its actual width and can grow taller. Explicit YAML size constraints can still prevent a card from fitting.

## Title, Details and theme

- The [title](../src/card-name.ts) is hidden by default. When enabled it follows the entity’s display name unless the user supplies a card-local override. Clearing the name restores automatic naming. Hiding the title preserves the override. The slotted header drops its bottom padding only when the selected native view or its leading content wrapper already supplies top padding. HA still controls the view’s own spacing. Switching views or themes recomputes the gap.
- [NativeDetails](../src/native-details.ts) mounts `ha-more-info-details` only while expanded. Its header and content are siblings. If the expansion panel is unavailable, the header uses a native Home Assistant button. The expanded header lets the native view supply the gap. Collapsing restores the header padding and removes the view and YAML toggle. Reopening starts with grouped rows. The editor preserves the chosen starting mode and omits `details` for the hidden default.
- Home Assistant supplies the theme, text direction and native control labels. The [localization helper](../src/localize.ts) uses equivalent Home Assistant translations where available, then bundled English, German or French messages with per-message English fallback.

## Navigation and scrolling

The [child-view adapter](../src/native-child-navigation.ts) opens the requested native dialog screen for actions such as vacuum room selection. Back from that first screen returns to the dashboard. Deeper screens and ordinary dialogs keep Home Assistant’s navigation. Unfamiliar layouts or a dialog that cannot safely close fall back to native behavior.

The [Assist scroll boundary](../src/native-scroll-boundary.ts) confines the native chat bubble’s smooth block-start scroll to the embedded message area. It restores the original method when the bubble leaves the view. Other scroll requests and ordinary dialogs remain under Home Assistant’s control.

## Validation

The [validation workflow](../.github/workflows/validate.yml) runs unit tests, browser fixtures and a disposable Home Assistant instance with simulated entities. The [domain audit](domain-audit.md) records the structural comparison and known limitations. Physical devices, touch interactions and account permissions have separate [manual checks](release-checklist.md).

| Suite | Coverage |
| --- | --- |
| Unit tests and [browser fixtures](../tests/browser.spec.ts) | Configuration, loading, stale responses, recovery, preview isolation and cleanup. The browser fixtures use test doubles in Chromium, Firefox and WebKit. |
| [Home Assistant editor and controls](../tests/ha.spec.ts) | Cold start, cover commands, layout, themes, languages and Details. A light group test toggles members, saves and reopens the editor, and checks that the full dialog still contains all four bulbs. |
| [Domain audit](../tests/domain-audit.spec.ts) | Compares the card’s native components with Home Assistant’s dialog across 55 domains in Chromium. |
| [Interactions](../tests/domain-interactions.spec.ts) | Native switch and helper commands, visibility and editor behavior. |
| [Functional tests](../tests/domain-functional.spec.ts) | Selected device commands and state changes in Chromium, Firefox and WebKit. Cover and light tests check header visibility during state loss and recovery. Light, cover and switch groups retain their controls when membership changes while tiles are hidden. A window group test checks the final row’s spacing at two widths with History, Activity and members toggled. A single sensor checks margin restoration without a grid. |

### Run the isolated HA test

Use Node.js 24 and Python 3.14 from the repository root. The [test dependencies](../tests/ha/requirements.txt) pin Home Assistant Core and its matching frontend. Each run needs a fresh directory because the tests create a disposable user and complete onboarding. The [launcher](../tests/ha/run.sh) binds to loopback and stops the server on exit. Use only disposable test configurations.

```sh
npm ci
npm run typecheck
npm test
npm run build
npx playwright install --with-deps chromium firefox webkit
npm run test:browser

python3.14 -m venv .ha-venv
.ha-venv/bin/python -m pip install -r tests/ha/requirements.txt
lab=$(mktemp -d)
CAPTURE_EDITOR=1 bash tests/ha/run.sh "$lab/editor" tests/ha.spec.ts
bash tests/ha/run.sh "$lab/domains" tests/domain-audit.spec.ts
bash tests/ha/run.sh "$lab/interactions" tests/domain-interactions.spec.ts
bash tests/ha/run.sh "$lab/functional" tests/domain-functional.spec.ts
```

Chromium is the default. To repeat the functional suite in the other engines, use separate directories.

```sh
HA_TEST_BROWSER=firefox bash tests/ha/run.sh "$lab/firefox" tests/domain-functional.spec.ts
HA_TEST_BROWSER=webkit bash tests/ha/run.sh "$lab/webkit" tests/domain-functional.spec.ts
```

The `native-ha-evidence` artifact includes the editor, shutter Details and group member screenshots plus the domain audit. CI also checks that the bundle rebuilds cleanly and validates HACS packaging. Stable publication requires a manual workflow run from the main branch. The [compatibility workflow](../.github/workflows/compatibility.yml) tests stable and prerelease Core packages with their matching frontends without publishing the card.
