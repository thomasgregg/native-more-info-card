# Native More Info Card

Home Assistant's native entity controls, directly on your dashboard.

**Status: experimental cover-only feasibility prototype. Not a release or a supported installation.**

## Approach

Embed Home Assistant's own `ha-more-info-info` component, which selects and renders native entity controls. The card does not recreate controls, patch the HA frontend, open a hidden dialog, poll entity states, or create a backend integration.

The first milestone is native animated cover controls. Other domains will be evaluated after the runtime feasibility gate.

Planned configuration (cover prototype):

```yaml
type: custom:native-more-info-card
entity: cover.example
```

The card uses a native card shell. The optional card header is **hidden by default**; set `show_name: true` to display the entity name using HA’s native card-header typography. With Show name enabled, the editor offers an optional **Name** field. Leave it empty to follow the entity name dynamically, or enter a card-specific title. Hiding the title preserves any explicit name. The title uses HA’s supported slotted header styling with only the redundant bottom padding removed, because the native More Info content already provides its own top padding. `show_name: false` (or omitting the option) leaves the native More Info content without an extra title. The native-style card editor automatically offers relevant controls for the selected cover; the preview shows the same native content with all device interaction blocked. HACS packaging and additional entity domains are future work.

## Layout and sizing

Sections default to a full-width card with automatic height. **Fit height to content** is recommended: the card follows its native content's natural height without clipping or internal scrollbars. The wrapper constrains the controls to the available card width without fixing their height.

When a numeric row count is selected, the native Layout editor uses the measured preview height to determine its minimum row count. This minimum updates automatically when the card width or visible controls change. Sections expands the allocation if needed.

### Home Assistant's eight-row editor limit

The graphical row picker in Home Assistant's Layout tab (tested with HA 2026.12.2) can represent at most eight rows. This is a limitation of the native editor, not a maximum height imposed by Native More Info Card.

| Natural content height | Minimum shown in the graphical picker |
| --- | --- |
| 3 rows | 3 rows |
| 5 rows | 5 rows |
| 8 rows | 8 rows |
| More than 8 rows | 8 rows (the picker cannot represent the full height) |

Cards requiring more than eight rows can still grow to their full intrinsic height on the dashboard; no scrollbar or clipping is introduced to fit the picker. With **Fit height to content** enabled, the eight-row limit does not affect the card's natural height. No custom layout picker is needed. Explicit YAML grid limits can override HA's minimum recommendation.

## Visibility

The name is off by default; all native content is on by default.

| Option | Default | Availability |
| --- | --- | --- |
| `show_name` | `false` | All covers |
| `name` | Entity name | Optional custom title; used only when `show_name: true` |
| `show_state` | `true` | Native state and last changed |
| `show_control` | `true` | Graphical control |
| `show_buttons` | `true` | When action buttons exist (including Stop) |
| `show_favorites` | `true` | Position or tilt support and entity registry entry |

Example: a graphical gate with a custom title, without the action buttons or favorites.

```yaml
type: custom:native-more-info-card
entity: cover.example
show_name: true
name: Driveway gate
show_buttons: false
show_favorites: false
```

For covers with Stop (including tilt Stop), disabling action buttons hides the entire row, and the editor warns that Stop is no longer available on the card. Stop remains available in the native More Info dialog. Missing feature metadata leaves the action buttons visible. Unavailable/unknown states remain visible. If an unknown native layout is encountered, visibility filtering fails open. Visibility is implemented with scoped display changes on existing component hosts/wrappers. When a hidden trailing component leaves a native sibling margin behind, only that orphaned margin is neutralized. No custom rendering, global CSS, or modification of supported features or service calls.

The editor reads the selected entity's capabilities and registry information to predict the available logical options safely. The dashboard inspects the actual native component tree, so conditional components are filtered only when present. The editor preserves existing options when they are temporarily unavailable, and never opens hidden dialogs or starts device actions.

## Themes and languages

The card, native controls, configuration form and alerts inherit Home Assistant’s active theme (including light, dark, automatic system mode and custom themes). There is no separate card-level theme or language selector and no custom color palette. The card measures its intrinsic content size rather than relying on a language- or theme-specific height.

Home Assistant translates its own controls, states, timestamps and editor chrome. Card-specific labels and messages are available in **English, German and French**. The language follows the HA user profile, including regional variants such as French (Canada) and German (Austria). Where equivalent native translation keys exist, the card uses them; otherwise, it uses its bundled translations, falling back to English for each missing message. Switching languages does not require remounting the controls. Other HA languages continue to use native translations wherever available; unsupported card-specific messages appear in English. Right-to-left direction is inherited from HA.

To add a language, add a dictionary in `src/translations/`, register it in `src/localize.ts`, and run the unit and real-frontend tests. Dictionaries are checked for missing, extra or empty keys.

## Development

Requires Node.js 24.

```sh
npm ci
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

The compiled module is generated in `dist/native-more-info-card.js`.

For real frontend tests, see [architecture and test plan](docs/architecture.md). The test suite uses disposable simulated covers and never accesses a real home.

## Compatibility

The initial source baseline is Home Assistant 2026.12.2 (frontend 20261125.5). The native Information element is internal to HA and not a stable public custom-card API. Support must be established through real frontend testing before publishing a release.

No license has been selected yet.
