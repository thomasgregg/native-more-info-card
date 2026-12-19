# Universal domain support — validation

This document records the beta validation scope; rendering parity is not exhaustive interaction coverage.

## Architecture

The card accepts any syntactically valid entity ID and mounts HA's existing
`ha-more-info-info`. Its native router owns selection and lazy loading of the
domain implementation, including default and hidden controls. No parallel
domain allowlist is maintained. Recognized visibility roles are discovered
from the actual rendered native preview. Unrecognized or nested controls
are left intact; existing cover visibility behavior is preserved.

## Lab validation

Home Assistant Core 2026.12.2, frontend 20261125.5, Chromium, simulated entities,
420 px and 246 px card widths. All 55 domains in the extended matrix matched native dialog component structure with no JavaScript errors or unsolicited service calls.

Native minimum-width exceptions at 246 px:
- Conversation (Assist): `ha-assist-chat`.
- Media player: `.bottom-controls`.

Neither overflowed at 420 px. No domain-specific responsive overrides were
added. Some unregistered demo entities reported expected registry `not_found`
responses in both native dialog and card.

The configurator, image and timer-list views use real Home Assistant backend fixtures: a configurator request (deprecated in HA, planned removal in 2027.10), a local image entity, and a real in-memory timer-list entity with a running countdown. Domain/device capabilities not represented by these fixtures still need dedicated validation.

Existing regression coverage: 14 unit tests, 16 browser tests (15 existing
plus a new lazy-domain discovery test), both existing real HA tests, and a
real HA test for switch and input_boolean service calls, role visibility and
inert preview. All passed.

## Native exceptions and limitations

- Camera and Assist preview mounting can have native lifecycle side effects.
  Inert interaction does not disable native subscriptions or stream startup. These previews now use an informational alert without mounting the native view.
- Native actions that rely on the More Info dialog's child-view navigation
  (e.g. vacuum area selection) open the requested native child directly. The card-originated first child returns to the dashboard; nested child views and ordinary More Info dialogs retain native navigation. Siren advanced controls use the standard native dialog directly. No private child stack access or bypass of confirmation.
- Assist and media player recommend a full-width Sections card. Preserve native layout and use sufficient width; no new width overrides, clipping or card scrollbars.
- Functional testing is representative, not exhaustive: physical devices, integration-specific capabilities and every security/permission combination remain unverified.

## Reproduce

Run `npm run build` then `bash tests/ha/run.sh .ha-test/domains tests/domain-audit.spec.ts` with the exact HA test dependencies installed in `.ha-venv`. The script starts a disposable loopback-only HA instance and includes the fixture integration. CI runs this matrix and the interaction suite before release.
