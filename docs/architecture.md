# Architecture and validation

Each card displays **one primary view for one entity**. A vacuum illustrates the distinction. The default card displays the controls Home Assistant would put in More Info. Tapping **By area** opens a dialog. With `view: clean_areas`, the card mounts the same room picker directly. Both paths use Home Assistant’s area mappings and cleaning command.

[Overview diagram](../README.md#native-first-design) · [View registry](#selecting-a-primary-view) · [Media browser](#from-folder-to-playback) · [Lifecycle](#updates-and-recovery) · [Adding a view](#adding-a-view) · [Validation](#validation)

## From entity selection to rendering

1. **Choose an entity.** The [picker](../src/entity-suggestion.ts) suggests an unused entity when possible. Adding by entity uses the selected ID. The manual selector accepts all domains, including those from custom integrations.
2. **Choose a view.** The [editor](../src/native-card-editor.ts) filters the [view registry](../src/native-views.ts) with `supportsView`. The [configuration validator](../src/config.ts) accepts only known view names. Omitting `view` selects `info`. A dashboard can contain two cards for the same entity with different views.
3. **Check the live context.** The [card](../src/native-more-info-card.ts) checks the connection and entity state, then rechecks the selected alternate view against the current user, client and entity. These checks guide the UI. Home Assistant enforces permissions on the underlying operations.
4. **Load the component.** All views share the [initial wait](../src/native-info-loader.ts) for `ha-more-info-info` to be registered. Only the default path mounts it. The [Information adapter](../src/native-info-adapter.ts) sets `entityId`, passes the original `hass` object and lets [HA’s router](https://github.com/home-assistant/frontend/blob/20261125.7/src/dialogs/more-info/more-info-content.ts) select the domain controls. Other views use the loader and adapter described below.
5. **Measure the result.** The card hosts the component inside an `ha-card` in the light DOM so Home Assistant’s context and events reach it. The [same layout code](#spacing-and-sizing) measures both paths. Only More Info inspects control groups and attaches the expandable Details row.

## Selecting a primary view

The [registry](../src/native-views.ts) describes **which component to use and what it needs**. Each record specifies a tag, an input property and optional requirements for a domain, feature, administrator or entity registry entry. The editor and dashboard both call `supportsView`, which also handles conditions such as loaded integrations and Companion app capabilities.

| YAML view | Home Assistant component | How the card connects it |
| --- | --- | --- |
| `info` | `ha-more-info-info` | Pass the entity ID and update its registry entry when available. HA chooses the controls. |
| `media_browser` | `ha-media-player-browse` | Require a media player with `BROWSE_MEDIA`. Keep the folder path local and use HA’s playback callback. |
| `clean_areas` | `ha-more-info-view-vacuum-clean-areas` | Require a vacuum with `CLEAN_AREA`. Pass the entity ID in `params`. Consume the close event so the picker stays on the dashboard. |
| `history` | `ha-more-info-history-and-logbook` | Pass the entity ID. Check the available integrations and [numeric sensor classes](../src/numeric-sensor-classes.json) when only Activity is available. Verify that HA rendered at least one of the two sections. |
| `details` | `ha-more-info-details` | Pass the entity ID in `params` and start in grouped mode. The same component also powers the optional More Info row. |
| `related` | `ha-more-info-related` | Require an administrator. Supply the entity ID in `params` and look up its registry entry. |
| `add_to` | `ha-more-info-add-to` | Pass the entity ID for an administrator or a client advertising `hasEntityAddTo`. HA supplies the actions. |
| `voice_assistants` | `ha-more-info-view-voice-assistants` | Require an administrator and a registered entity. Pass the entry and accept updates for that entity only. |

### Loading and adapting views

The [loader](../src/native-view-loader.ts) first checks which components the browser has already registered. Home Assistant loads some screens only when a dialog requests them. For **Clean areas** and **Voice assistants**, the loader can ask a detached native control for its `show-child-view` request, check the tag and call its importer. For **Browse media**, the loader needs a fresh playback callback for the chosen player even if the browser component is already registered.

The [adapter](../src/native-view-adapter.ts) creates the element and supplies its inputs. It also handles events normally received by a dialog, such as closing a room picker or going back one folder. These small differences live in the adapter. The room tiles, media list and history charts all come from Home Assistant.

**Compatibility boundary.** The loader calls internal Home Assistant handlers on detached elements. It never clicks a visible button or opens a hidden dialog. Those handlers, event payloads and component properties can change between frontend releases. The loader checks the request before importing anything. YAML cannot supply a tag, importer or callback.

### From folder to playback

A [media card](../README.md#browse-and-play-media) has two different kinds of interaction. Opening a folder changes the path in that card. Choosing a playable item can send a command to the configured player.

```mermaid
sequenceDiagram
    participant User as Dashboard user
    participant Browser as HA media browser
    participant Card as Card loader and adapter
    participant HA as HA player control
    Card->>HA: Request the player’s browse dialog parameters
    HA-->>Card: Emit show-dialog with importer and callback
    Card->>Browser: Open the saved location or the library root
    Browser-->>Card: media-browsed with the current title
    opt Saved location with navigation enabled
        Card->>Card: Show the back arrow and title
    end
    opt User browses deeper
        User->>Browser: Open a subfolder
        Browser-->>Card: media-browsed
        Card->>Browser: Update this card’s path
        Card->>Card: Show the back arrow and subfolder title
    end
    User->>Browser: Select a track
    Browser-->>Card: media-picked
    Card->>Card: Check the active card and item
    Card->>HA: Call the player’s playback callback
    HA->>HA: Send the native play_media request
```

Before mounting, the loader checks the expected dialog tag, target player, play action and callback. On selection, the adapter checks the item ID and type and obtains the current Home Assistant connection only for the active, live card. The adapter ignores picks from a preview or a detached browser. Home Assistant handles playback details, including announcement behavior for text-to-speech.

### Updates and recovery

| Event | Card behavior |
| --- | --- |
| State, title, theme or visibility changes | Reuse the mounted view and update its inputs. Recheck size when the content or theme changes. |
| Entity, primary view or preview mode changes | Release the previous view, cancel pending navigation and invalidate outstanding loads. Keep saved More Info options when switching views. |
| The editor changes to an incompatible entity | Reset the selection to More Info. |
| A saved view loses a required feature or permission | Remove the alternate view and show an unavailable message. Preserve the saved view in the YAML and the editor’s list so the user can correct it. |
| The viewer or connection changes | Rebuild the alternate view using the new context. During a disconnect, keep mounted controls inert. Rebuild server-backed alternate views on reconnect to refresh permissions and subscriptions. |
| An internal component fails to load | Offer **Retry** and **Open More Info**. A response for a previous entity or view cannot replace the current one. |

For example, if the user switches from a vacuum to a shutter while the room picker is loading, the late result must never replace the shutter. The card increments a generation counter when it resets. Each asynchronous load checks that counter before attaching a result. The [entity registry helper](../src/entity-registry.ts) shares only in-flight requests for the same connection and entity. Completed requests leave the cache, so later lookups can pick up changes.

### Adding a view

Start with the native screen. If the goal is to hide a row in More Info, use the [visibility inspector](#adaptive-visibility-and-editor). If the screen can stand on its own, follow the existing view path.

1. Add the tag, target property and capability requirements to the registry. Add localized labels and test both supported and unsupported cases. The editor and YAML validator derive their choices from the registry.
2. Reuse the existing loader and adapter when the component accepts standard inputs. Add handling only for a specific import, property or event that Home Assistant normally supplies through a dialog.
3. Check what happens when the screen closes, changes entity or loses its connection. Flows that depend on pending actions, unsaved edits or code prompts stay in the native dialog so Home Assistant can complete them.
4. Test a cold load before opening More Info, a passive preview, a live action with a simulated entity, and cleanup after switching views. Check the title with and without native top padding. Document the capability requirement and an example.

## Adaptive visibility and editor

The [configuration options](../src/visibility.ts) describe what the user wants to see. The [inspector](../src/native-roles.ts) identifies the corresponding native components and known action rows. The [visibility adapter](../src/native-visibility.ts) watches those components for structural changes, including controls that load later. It restores the original inline values and priorities when an override ends.

Inspection stops at the known native wrappers. An unrecognized action row, a nested entity or a custom More Info view keeps its controls. An empty native menu does not produce a switch. When the menu gains controls, the editor can offer it again.

The [cover profile](../src/cover-visibility.ts) handles position, tilt, action buttons and favorites. A position/tilt selector can remain useful when the main graphic is hidden. Missing capability data leaves the buttons visible.

Both the cover profile and the shared inspector apply `show_state` to the native state header regardless of the entity’s current value. The editor keeps the switch available when a recognized header reports `unknown` or `unavailable`. Home Assistant still controls how the graphical control responds. While connected, a missing entity uses Lovelace’s `hui-warning` in place of the card. As in Tile, `NOT_RUNNING` selects the startup message. Other Core states, including `STARTING`, select “Entity not found”. If the frontend has not registered `hui-warning`, the existing alert shows the same localized message. Home Assistant reports lost connections once for the whole dashboard.

### Rebuilding during a restart

The connection flag controls interaction. The entity in Home Assistant’s state collection supplies the display, including `unknown` and `unavailable`. More Info and Details can mount from that state even when the dashboard recreates the card during a disconnect. The card keeps no separate snapshot, assumes no position and adds no offline banner or fixed height.

If the entity is temporarily absent, an existing view stays in place. A new card waits for data. Camera streams, still requests and server-backed alternate views wait for a connection before starting. Registry lookups resume after reconnect. The shell stays inert until Home Assistant reports a connection and the card blocks action events during the interruption.

### Editor preview

The [editor](../src/native-card-editor.ts) builds a native `ha-form`. The [visibility bridge](../src/visibility-preview-bridge.ts) accepts reports from the connected preview in the same edit dialog for the selected entity. Until it has a matching report, the editor uses cover capabilities where available and otherwise offers the optional title. Changes follow Home Assistant’s `config-changed` flow. Settings for temporarily unavailable options survive an entity change.

Native device controls are inert in previews. The card also blocks command events during capture and detects the card picker even when Home Assistant omits the preview flag. The edit dialog allows local Details and YAML interactions. A [camera preview](../src/camera-preview.ts) requests one authenticated still per mount. Assist can load its greeting but cannot submit a prompt.

### Group members

Home Assistant places the member grid immediately after the entity control in the same router. Hiding the grid leaves the group’s controls mounted.

1. [NativeMembers](../src/native-members.ts) looks for a direct `hui-section` immediately after the routed control. It accepts a nonempty grid of inline tiles only when every tile belongs to the group. It checks registry `capabilities.group_entities` first, then the state attributes `group_entities` and `entity_id`, in that order.
2. The editor offers [Show group members](../README.md#control-a-group-from-one-place) when it detects this grid. Old-style `group.*` lists, nested controls, custom More Info views and unfamiliar sections stay untouched.
3. With `show_members: false`, a Lit controller supplies a local copy of the section configuration with `disabled: true` after the router renders. Home Assistant hides the section. The controller reuses the copy on unrelated updates and keeps the switch available so the user can turn it back on.
4. When the user restores the grid or the card disconnects, the controller restores the native configuration only if its own copy is still active. A newer configuration from Home Assistant takes precedence. Other cards and the full More Info dialog retain their own settings.

## Spacing and sizing

The shared `ha-card` uses `overflow: clip` so edge-to-edge backgrounds follow Home Assistant’s themed corners, including square corners. The shell sets no radius or padding and creates no scroll container. Embedded views keep their native scrolling and popup behaviour.

The default view keeps content in normal document flow. It adds no fixed content height or internal scrollbar. The cover wrapper can shrink to the available width. Assist and media players request a full-width section in More Info because their native controls can overflow narrow cards. Other views use the view registry.

With a fixed row count in Sections, the shell fills the grid cell. The card measures its direct children separately so spare space never increases the minimum height. A resize observer follows those children even when the shell stays the same size, including when Details opens or closes. Automatic height and Masonry use the natural shell height.

An isolated graphic centres vertically. Its two-row minimum includes the border and padding. A theme with large insets can require more rows to leave one row for the graphic. Only a flexible surface receives a size limit. The native Layout preview receives measured rows, minimum rows and minimum columns separately. Home Assistant merges explicit YAML `grid_options` over these defaults, including minimums. No configuration is rewritten.

**Media browser is the exception.** Home Assistant renders only the library items near the visible area. The [adapter](../src/native-view-adapter.ts) gives that component a viewport of `min(65dvh, 30rem)` so it can calculate which items to render. This is the automatic height. A fixed Sections row budget also accounts for the title and folder navigation. Home Assistant owns the scrolling. Other views do not inherit that height.

### Standalone cover graphics

When a card shows only the graphic for a gate, garage door or blind, it automatically uses Home Assistant’s dashboard card padding. This gives the graphic more room on narrow cards and aligns it with nearby dashboard controls. No editor setting or YAML change is needed.

The [cover profile](../src/cover-visibility.ts) checks for a single graphic with the state and action buttons hidden. A title, Details (even collapsed), favorite positions, a position/tilt selector, a member grid or an unfamiliar layout keeps the usual More Info spacing. If other content appears later, the card restores that spacing.

In Sections at 100% zoom, the same check lowers the minimum width from six to four columns. A cover that only opens and closes qualifies without `show_favorites` because the editor offers no favorite positions for it. If favorites are enabled and supported, the card reserves space while the registry entry loads.

Home Assistant also uses `--ha-space-6` for gaps between controls. The [card](../src/native-more-info-card.ts) therefore sets it to `var(--ha-space-4)` only on the standalone graphic’s More Info element before measuring it. The theme determines the padding. Other cards and the full More Info dialog keep their own spacing.

### Screen insets on mobile

Home Assistant reserves the bottom safe area at the dashboard edge. The native dialog also reserves it inside the Info, Details and Related views. The [spacing adapter](../src/embedded-spacing.ts) uses the current theme spacing for the outer content of each embedded view, including expanded Details. The standalone graphic keeps its smaller dashboard spacing. The inherited safe area remains available to menus and full-screen controls.

The adapter attaches a stylesheet only to the embedded instance. Native edge-to-edge layouts retain their own padding. When a routed control has a sticky footer with a negative bottom margin, the existing visibility observer leaves the matching native padding in place and rechecks when the footer appears or disappears. The adapter leaves other views, actual dialogs and browsers without constructable stylesheets alone.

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
| Layout editor | The [measurement bridge](../src/layout-preview-bridge.ts) passes the measured row count and both minimums to the detached `hui-card` that Home Assistant uses for sizing. |

The bridge matches the exact current `hui-card.config` object. Two cards for the same entity can have different widths and settings. Only a connected Sections preview inside the edit dialog publishes measurements. The bridge uses weak references and clears stale measurements on removal or configuration changes.

The picker displays up to eight rows. This limit applies to the detached picker’s metadata. The dashboard measures its own content at its actual width and can grow taller. Explicit YAML size constraints can still prevent a card from fitting.

## Title, Details and theme

- The [title](../src/card-name.ts) is hidden by default. When enabled it follows the entity’s display name unless the user supplies a card-local override. Clearing the name restores automatic naming. Hiding the title preserves the override. The shared layout checks the first element in the card body. A visible `ha-dialog-header` supplies its own spacing, as does a view with top padding on itself or its leading content wrapper. In those cases the card drops the title’s bottom padding. When the navigation header disappears, the layout checks the newly exposed view and restores the theme’s title padding if needed. HA controls the native header and view throughout.
- In More Info, [NativeDetails](../src/native-details.ts) mounts `ha-more-info-details` only while expanded. Its header and content are siblings. If the expansion panel is unavailable, the header uses a native Home Assistant button. The expanded header lets the native view supply the gap. Collapsing restores the header padding and removes the view and YAML toggle. Reopening starts with grouped rows. The editor preserves the chosen starting mode and omits `details` for the hidden default. With `view: details`, the card mounts the grouped native component directly, without the expansion panel or YAML toggle.
- Home Assistant supplies the theme, text direction and native control labels. The [localization helper](../src/localize.ts) uses equivalent Home Assistant translations where available, then bundled English, German or French messages with per-message English fallback.

## Navigation and scrolling

From the default More Info view, the [child-view adapter](../src/native-child-navigation.ts) opens the requested native dialog screen for actions such as vacuum room selection. Back from that first screen returns to the dashboard. Deeper screens and ordinary dialogs keep Home Assistant’s navigation. Unfamiliar layouts or a dialog that cannot safely close fall back to native behavior.

When the card mounts Clean areas directly, the native picker stays in the card. The picker reads its room mapping when it opens. The [registry listener](../src/registry-updates.ts) remounts it when Home Assistant reports an options change for that entity. The card releases the listener when the view changes or the card disconnects.

**Media browser.** The editor displays `start_location` in Home Assistant’s `ha-picker-field`. The native media dialog opens in directory selection mode. The card stores only the type, ID and optional label. Clearing the picker removes the setting. The editor uses Home Assistant’s `--ha-space-6` row gap between the two native forms, the picker and Zoom.

Each card keeps its own path, initially the library root followed by the optional saved location. Browsing never rewrites dashboard YAML. Back moves up one level, so a saved location leads straight to the library even if the request fails. Leaving a pending request detaches the old browser. A late response cannot move the card back into a folder the user already left.

The native `ha-dialog-header` hosts `ha-icon-button-arrow-prev` in its navigation slot. Home Assistant supplies the accessible label, arrow direction and spacing. The title comes from the current item in `media-browsed`, with the native media dialog label while loading or on error. No extra browse request is needed.

The adapter removes the header at the root. With `show_navigation: false`, it also removes the header at the saved location by checking the requested type, ID and path depth. Home Assistant keeps the full path for searches and subfolders. Toggling navigation updates only the header, without remounting the browser or fetching the library again. The card name is independent.

**Vacuum.** Selected rooms stay local to the card.

The [Assist scroll boundary](../src/native-scroll-boundary.ts) confines the native chat bubble’s smooth block-start scroll to the embedded message area. It restores the original method when the bubble leaves the view. Other scroll requests and ordinary dialogs remain under Home Assistant’s control.

## Validation

The [validation workflow](../.github/workflows/validate.yml) runs unit tests, browser fixtures and a disposable Home Assistant instance with simulated entities. The [domain audit](domain-audit.md) records the structural comparison and known limitations. Physical devices, touch interactions and account permissions have separate [manual checks](release-checklist.md).

| Suite | Coverage |
| --- | --- |
| [Unit tests](../tests/core.test.ts) and [browser fixtures](../tests/browser.spec.ts) | View eligibility, configuration, folder navigation, stale responses, failed imports, retries, preview isolation and cleanup. The browser fixtures use test doubles in Chromium, Firefox and WebKit. |
| [Home Assistant editor and controls](../tests/ha.spec.ts) | Cold start, cover commands, layout, themes, languages and Details. A light group test toggles members, saves and reopens the editor, and checks that the full dialog still contains all four bulbs. |
| [Domain audit](../tests/domain-audit.spec.ts) | Compares More Info with the native dialog for all [67 documented domains](entity-views.md), checks two widths and opens the available shared views in Chromium. A missing fixture fails the test. |
| [Interactions](../tests/domain-interactions.spec.ts) | Native switch and helper commands, visibility and editor behavior. |
| [Functional tests](../tests/domain-functional.spec.ts) | Selected device commands and state changes in Chromium, Firefox and WebKit. Checks all seven alternate views before opening a dialog, tests title spacing and verifies media playback requests against the demo player. Cover and light tests check header visibility during state loss and recovery. Light, cover and switch groups retain their controls when membership changes while tiles are hidden. A window group test checks the final row’s spacing at two widths with History, Activity and members toggled. A single sensor checks margin restoration without a grid. |

### Run the isolated HA test

Use Node.js 24 and Python 3.14 from the repository root. The [lab installer](../tests/ha/install-stable.sh) uses the latest stable Home Assistant Core release and resolves its matching frontend from the integration manifest. Each run needs a fresh directory because the tests create a disposable user and complete onboarding. The [launcher](../tests/ha/run.sh) binds to loopback and stops the server on exit. Use only disposable test configurations.

```sh
npm ci
npm run typecheck
npm test
npm run build
npx playwright install --with-deps chromium firefox webkit
npm run test:browser

python3.14 -m venv .ha-venv
bash tests/ha/install-stable.sh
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

The `native-ha-evidence` artifact includes the editor, shutter Details and group member screenshots plus the domain audit. CI also checks that the bundle rebuilds cleanly and validates HACS packaging. Stable publication requires a manual workflow run from the main branch. The [compatibility workflow](../.github/workflows/compatibility.yml) tests the latest stable Home Assistant release without publishing the card.
