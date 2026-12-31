# Public release checklist

This is a release gate, not evidence that every check has already passed.

## Automated checks (every release)

- [ ] Typecheck, unit tests, deterministic bundle and Marketplace metadata validation.
- [ ] Wrapper regression tests in Chromium, Firefox and WebKit.
- [ ] Actual HA baseline: cover geometry/theme, all-domain rendering parity, nested navigation, Assist scrolling and functional commands.
- [ ] Native functional commands in Firefox and WebKit.
- [ ] Verify checks are green on the exact commit to be tagged. Check the scheduled compatibility results for current Core and frontend; investigate unexpected differences.
- [ ] Verify the release title has no duplicated tag; changelog, version, bundle and checksum correspond to the same commit.

## Upstream contributions (every stable release and prerelease)

- [ ] Before tagging, check every pull request in the [README table](../README.md#upstream-contributions) on GitHub. Update its status to Open, Merged or Closed without merging. Check for new card-related PRs by [@thomasgregg](https://github.com/pulls?q=is%3Apr+author%3Athomasgregg+sort%3Acreated-desc) across Home Assistant, Lit and other dependencies since the previous release.
- [ ] Add missing PRs with a direct link and a short description of the effect on the card. Describe open changes as proposals. Verify which fixes have shipped in Home Assistant before claiming availability. Keep reviewer acknowledgements accurate.
- [ ] Include any updates in the release commit and verify the table and links in the rendered README for the tag.

## Documentation screenshots

- [ ] Compare new screenshots with the matching README examples at full resolution and at README width. Capture the native UI at 2× with simulated data. Match the grey background, scale and spacing. Check all four corners for clipping or dashboard content.
- [ ] For editor dialogs, match [the reference screenshot](images/card-editor-dialog.png). Leave 24 CSS pixels on every side against a uniform light grey background (`#f2f2f2`). Preserve the native rounded corners and shadow.

## Manual acceptance (stable release scope)

- [ ] Fresh Marketplace custom-repository installation, add a card through the GUI, refresh, remove and reinstall.
- [ ] Upgrade from beta, preserve YAML/layout/name/visibility; rollback to prior version without resource duplication.
- [ ] Desktop Safari and Firefox; physical iOS and Android Companion apps: touch, resizing, native dialogs, dark mode and language changes.
- [ ] Non-admin user: verify the same permissions and denied actions as the normal More Info dialog. Verify native alarm/lock confirmation and PIN behavior safely on simulated entities.
- [ ] Camera live stream/audio and media controls under real integration capabilities. Check card removal and navigation release resources.
- [ ] Large multi-domain dashboard: no unintended service calls, unnecessary remounts, dashboard scroll jumps, or persistent card scrollbars. Ensure controls remain accessible in tight layouts.
- [ ] Review public screenshots for privacy, update README and compatibility notes. Verify the default Marketplace catalog submission requirements; custom repository availability does not imply listing.

## Publication

Release candidates use `MAJOR.MINOR.PATCH-rc.N` and appear as pre-releases. An explicit `[release]` commit or the workflow's `publish_beta` input requests prerelease publication only after all automated jobs succeed. Stable versions require a separately requested manual workflow dispatch with `publish_stable` after automated checks pass and the maintainer approves the supported release scope. A push cannot publish a stable release. The release workflow refuses to overwrite an existing version and includes a SHA-256 checksum. Scheduled compatibility checks never publish.

Do not claim support for an untested device, frontend or security scenario. Keep unverified scenarios outside the validated scope and do not mark incomplete acceptance items as passed. Stable publication requires explicit maintainer approval of the release scope.
