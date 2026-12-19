# Universal domain support — candidate audit

This is a development candidate, not an installed or published release.

## Architecture

The card accepts any syntactically valid entity ID and mounts HA's existing
`ha-more-info-info`. Its native router owns selection and lazy loading of the
domain implementation, including default and hidden controls. No parallel
domain allowlist is maintained. Recognized visibility roles are discovered
from the actual rendered native preview. Unrecognized or nested controls
are left intact; existing cover visibility behavior is preserved.

## Lab validation

Home Assistant Core 2026.12.2, frontend 20261125.5, Chromium, simulated entities,
420 px and 246 px card widths. 52 entity domains rendered with matching native
dialog component structure, no JavaScript errors and no unsolicited service
calls. This is rendering parity, not exhaustive interaction coverage.

Native minimum-width exceptions at 246 px:
- Conversation (Assist): `ha-assist-chat`.
- Media player: `.bottom-controls`.

Neither overflowed at 420 px. No domain-specific responsive overrides were
added. Some unregistered demo entities reported expected registry `not_found`
responses in both native dialog and card.

The specialized configurator, image and timer-list views were inspected in
source but have not yet been exercised in a realistic lab. The same applies
to domain/device capabilities not represented by the demo setup.

Existing regression coverage: 14 unit tests, 16 browser tests (15 existing
plus a new lazy-domain discovery test), both existing real HA tests, and a
real HA test for switch and input_boolean service calls, role visibility and
inert preview. All passed.

## Pending decisions before release

- Camera and Assist preview mounting can have native lifecycle side effects.
  Inert interaction does not disable native subscriptions or stream startup.
- Native actions that rely on the More Info dialog's child-view navigation
  (e.g. vacuum area selection, siren advanced controls) need interaction tests.
  Do not recreate their behavior or bypass native confirmation.
- Narrow-width handling: preserve native layout and recommend adequate card
  width, or explicitly approve a targeted override.
- Complete functional interactions and preview safety validation in isolated
  HA before claiming universal support or installing a new beta.

## Reproduce

Use the disposable lab preparation script, append
`tests/ha/domain-audit.yaml` to its configuration, start the loopback-only HA
instance, then run `npx playwright test tests/domain-audit.spec.ts`.
