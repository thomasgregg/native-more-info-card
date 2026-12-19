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

The card uses a native card shell. The optional card header is **hidden by default**; set `show_name: true` to display the entity name using the standard HA card header. `show_name: false` (or omitting the option) leaves the native More Info content without an extra title. Sections default to a full-width card with automatic height. The native control wrapper is constrained to the card width. The native-style card editor automatically offers relevant controls for the selected cover; the preview shows the same native content with all device interaction blocked. Keep **Fit height to content** enabled for natural sizing. The wrapper never fixes the native content height or adds scrollbars. When a numeric row count is selected, the measured natural height supplies HA’s minimum row recommendation; Sections expands the allocation if needed. Fit content remains recommended. The native Layout picker receives the actual preview measurement and dynamically updates its minimum row count when width or visible content changes. HA’s graphical picker displays at most eight rows; taller cards use their full intrinsic height on the dashboard and are best configured with Fit height to content. Explicit YAML limits can override HA’s minimum. HACS packaging and additional entity domains are future work.

## Visibility

The name is off by default; all native content is on by default.

| Option | Default | Availability |
| --- | --- | --- |
| `show_name` | `false` | All covers |
| `show_state` | `true` | Native state and last changed |
| `show_control` | `true` | Graphical control |
| `show_buttons` | `true` | When action buttons exist (including Stop) |
| `show_favorites` | `true` | Position or tilt support and entity registry entry |

Example: a graphical gate without the action buttons or favorites.

```yaml
type: custom:native-more-info-card
entity: cover.example
show_buttons: false
show_favorites: false
```

For covers with Stop (including tilt Stop), disabling action buttons hides the entire row, and the editor warns that Stop is no longer available on the card. Stop remains available in the native More Info dialog. Missing feature metadata leaves the action buttons visible. Unavailable/unknown states remain visible. If an unknown native layout is encountered, visibility filtering fails open. Visibility is implemented with scoped display changes on existing component hosts/wrappers. When a hidden trailing component leaves a native sibling margin behind, only that orphaned margin is neutralized. No custom rendering, global CSS, or modification of supported features or service calls.

The editor reads the selected entity's capabilities and registry information to predict the available logical options safely. The dashboard inspects the actual native component tree, so conditional components are filtered only when present. The editor preserves existing options when they are temporarily unavailable, and never opens hidden dialogs or starts device actions.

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
