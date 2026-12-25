# Contributing to Native More Info Card

Thank you for helping improve the card. The goal is to embed Home Assistant's own entity controls, not maintain a parallel frontend.

## Report an issue

First compare the card to the entity's normal More Info dialog. Include the precise Core and card versions, domain and device class, browser or Companion app, dashboard layout, anonymized YAML, and steps to reproduce. Describe whether the issue also occurs in the native dialog. Do not share household camera images, access tokens, private URLs or diagnostic data containing secrets.

## Develop and test

Use Node.js 24 and Python 3.14. From a fresh checkout:

```sh
npm ci
npm run typecheck
npm test
npm run build
npx playwright install --with-deps chromium
npm run test:browser
python -m venv .ha-venv
bash tests/ha/install-stable.sh
bash tests/ha/run.sh .ha-test/functional tests/domain-functional.spec.ts
```

The lab is disposable and uses simulated entities on loopback. Never point automated interaction tests at a real HA installation. Use a new lab directory for every run. See [the complete test plan](docs/architecture.md) and [validated domain scope](docs/domain-audit.md).

## Design rules

- Check how Home Assistant places and groups controls as well as which components it uses. Prefer its layouts and navigation. Where separate components need a shared layout, use HA spacing tokens and avoid pixel offsets, fixed widths, custom colours and typography.
- Keep shared behaviour independent of the entity domain and of optional labels. Put necessary view-specific behaviour in the adapter. Verify navigation with the name both hidden and visible.
- Keep native implementations, services, permissions, confirmation dialogs and translations in Home Assistant.
- Discover visibility from scoped native components; leave unknown components visible. Do not traverse or modify unrelated controls.
- Avoid independent styling, internal card scrollbars and hard-coded entity capability assumptions.
- Cover regressions with a fixture or real HA test. Include mobile, themes, unavailable states and cleanup when relevant.
- Update the changelog and documentation for user-facing changes, and commit the rebuilt distribution.
- Use English fallback for new card-local translations, updating German and French dictionaries together.

The release workflow never publishes ordinary pushes. See the [release checklist](docs/release-checklist.md).
