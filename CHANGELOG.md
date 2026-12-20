# Changelog

## 0.1.0-rc.1

<!-- release-title: Universal native controls release candidate -->

- Extend native visibility detection to additional main controls and verified action groups for timers, counters, fans, valves, vacuums and lawn mowers. Leave unknown and protected actions visible.
- Add isolated native command and state-transition tests, cross-engine checks and a scheduled Core/frontend compatibility workflow.
- Improve configuration examples, support reporting and the release checklist.
- Require an explicit stable publication request in addition to passing automated checks.

## 0.1.0-beta.5

<!-- release-title: Stable Assist dashboard scrolling -->

- Keep native Assist auto-scrolling inside its own message area rather than scrolling the dashboard when sending a request.
- Update installation and troubleshooting instructions for Marketplace.

## 0.1.0-beta.4

<!-- release-title: Dashboard-aware native Back navigation -->

- Return directly to the dashboard when leaving the first child view opened from a card.
- Keep deeper child views, ordinary More Info dialogs and native dialog safeguards unchanged.
- Add regression tests for nested navigation, completion events and stale dialog ownership.

## 0.1.0-beta.3

<!-- release-title: Camera spacing and native child navigation -->

- Preserve native card header spacing for edge-to-edge content, including cameras, while removing duplicate padding from padded native views.
- Forward native child-view events into Home Assistant’s own More Info dialog, opening vacuum area selection directly and preserving native Back navigation.
- Add regression coverage for native header geometry, child navigation and preview safety.

## 0.1.0-beta.2

<!-- release-title: Universal native entity support -->

- Enable native More Info routing for every selectable Home Assistant entity domain.
- Discover supported visibility options from the rendered native components; leave unknown controls untouched.
- Preserve native cover behavior, theme, language and intrinsic sizing.
- Use safe informational previews for cameras and Assist; recommend full-width Assist and media player cards.
- Route native child-view navigation through the original More Info dialog; normal nested dialogs remain native.
- Add isolated multi-domain rendering and interaction checks to CI, including image, configurator and timer-list fixtures.

See the [domain audit](docs/domain-audit.md) for the validated scope and native limitations.

## 0.1.0-beta.1

<!-- release-title: Initial native cover controls -->

Initial public beta, focused on Home Assistant cover entities.

- Embedded native More Info cover controls with entity capability-based state, position, tilt, actions and favorites.
- Configurable visibility using the native visual card editor, optional title and custom name.
- Responsive Sections and Masonry layout, fit-content height, no internal scrollbars and safe inert edit previews.
- Native theme and locale inheritance; English, German and French configuration.
- HACS custom repository packaging and manual installation.
- Automated unit, browser and isolated real Home Assistant validation.

Test baseline: Home Assistant 2026.12.2, frontend 20261125.5. Other domains remain disabled pending validation.
