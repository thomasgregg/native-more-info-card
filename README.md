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

The card uses a native card shell. The optional card header is **hidden by default**; set `show_name: true` to display the entity name using the standard HA card header. `show_name: false` (or omitting the option) leaves the native More Info content without an extra title. Sections default to a full-width card with automatic height. No internal component styling is overridden. The editor, HACS packaging, and universal entity support are future work.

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
