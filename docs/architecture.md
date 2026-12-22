# Architecture and validation

## Decision

The card embeds Home Assistant’s native Information view and optionally its Details view. Home Assistant owns state rendering, capability detection, gestures, animation, service calls, localization, and control semantics. The wrapper owns configuration, the native card shell, component readiness, lifecycle, extended registry lookup, and fail-safe messaging.

Source baseline: [HA Core 2026.12.2 frontend manifest](https://github.com/home-assistant/core/blob/2026.12.2/homeassistant/components/frontend/manifest.json) and [frontend 20261125.5 Information component](https://github.com/home-assistant/frontend/blob/20261125.5/src/dialogs/more-info/ha-more-info-info.ts). Its native cover widget is [more-info-cover](https://github.com/home-assistant/frontend/blob/20261125.5/src/dialogs/more-info/controls/more-info-cover.ts).

## Boundaries

- `native-info-loader`: bounded, deduplicated readiness for HA's native information view. HA's internal router loads its own domain controls. No opening dialogs for bootstrap.
- `native-info-adapter`: internal native element and properties only; original HA context ancestry and hass references remain intact.
- `entity-registry`: deduplicates in-flight requests by connection and entity; no permanent cache of failed or stale registry information.
- `native-more-info-card`: stable per-entity mounted native instance, generation guards for stale work, disconnect/reconnect, safe previews, native shell, and automatic-height grid.
- No recreated controls or actions, global CSS, backend integration, or global modification of HA. Scoped compatibility changes include explicit visibility, constraining an overflowing native wrapper, removing orphaned native sibling margins, and confining dialog-oriented scrolling to the embedded native Assist message area.

## Feasibility gates

1. Cold browser start with no prior More Info dialog opening.
2. Actual native cover control, keyboard and pointer/gesture behavior, position and tilt, capability differences, and native service requests.
3. State updates retain native element identity (including in-flight interactions).
4. Responsive sizing with no horizontal clipping in Sections and Masonry.
5. Multiple instances, with same and different entities, coexist with the original dialog.

The adapter accepts all valid entity IDs and delegates routing to HA. Recognized roles are discovered from the mounted preview, and unknown or nested components remain intact. Explicit exceptions are limited to native minimum-width metadata for Assist/media player, snapshot previews for cameras, and native child-view navigation routed through the original More Info dialog. A scoped navigation adapter observes the native child-view events and verifies the rendered child; only the first child of a dialog opened from this card closes back to the dashboard. Deeper child views and ordinary More Info dialogs retain native navigation. Unknown structure, blocked dismissal and stale ownership fall back to HA. No custom controls, global patches or private dialog-stack manipulation.

The `native-scroll-boundary` adapter recognizes the native Assist chat message area only inside an embedded conversation. Native Assist calls `scrollIntoView` on new message bubbles, which otherwise scrolls the dashboard as well as the dialog's normal scroll container. The adapter scopes that specific smooth block-start scroll to the existing message container on the individual bubble, restores original methods on removal, and leaves ordinary dialogs, other scroll operations and native input/service handling untouched. It sets no height or overflow CSS; fit-content chat remains in the normal dashboard flow. If HA changes the known markup, the adapter leaves it native. The real-HA test verifies successive submissions without a dashboard scroll jump.

## Test layers

- Unit: configuration, lazy loading, bounded failure and recovery, request deduplication, session isolation and translation fallback.
- Browser fixture: deferred definition, state updates, context event ancestry, independent cards, stale registry responses, preview, offline recovery, navigation cleanup. These tests use a **test double**, not Home Assistant's actual native controls.
- Real HA: isolated server with three template covers tied to input numbers and a boolean; no physical devices, same and different entity card instances, cold load, native keyboard command, state identity, narrow/wide layouts.
- Manual checks cover touch gestures, physical devices, integration-specific capabilities and non-admin access. See the [release checklist](release-checklist.md).

## Run the isolated HA test

Use a fresh disposable configuration directory. The provided `prepare.sh` refuses to overwrite a HA configuration and precompletes non-user onboarding steps to avoid configuring online services. The tests create a throwaway local user and bind to loopback only. Never point them at an actual home.

Use Node.js 24 and Python 3.14. Run these commands from the repository root.

```sh
npm ci
npm run build
npx playwright install --with-deps chromium
python3.14 -m venv .ha-venv
.ha-venv/bin/python -m pip install -r tests/ha/requirements.txt
bash tests/ha/run.sh .ha-test/cover tests/ha.spec.ts
```

The CI workflow runs unit, fixture, native cover, multi-domain rendering and native interaction suites, using a fresh lab per onboarding scenario. The extended lab includes real image, in-memory timer-list and configurator fixtures. See [domain audit](domain-audit.md). The real HA suite must pass before publication.

## Historical feasibility checkpoint (2026-12-19)

- TypeScript checking, build, 7 unit tests and 8 mocked Chromium tests passed.
- Real HA 2026.12.2 / frontend 20261125.5: cold start, three actual native cover controls, native open button and keyboard position slider, exactly two cover service commands in total, correct simulated entity state, independent second cover, retained native instance identity, and card bounds on 375px and 1440px viewports passed. No page errors or failed WebSocket responses in the final run.
- Recorder is included in the disposable HA configuration: the frontend needs its `recorder/info` command even for this dashboard.
- The local runner has restricted network discovery; its temporary HA launcher supplied loopback-only network discovery. The product and installed frontend were unchanged. CI uses the same isolated launcher. Network discovery and physical devices were not tested.
- This is a feasibility checkpoint, not a release gate completion: touch/pointer drag and animation fidelity, tilt actions, dialog coexistence, Masonry clipping, least-privilege accounts and wider compatibility remain open.


## Optional entity details

The editor supplies `hidden` when `details` is absent and removes the key when the user selects **Hidden**. The selector always has a value. Home Assistant’s required-field marker applies to the editor field only. Existing YAML needs no changes.

Each card owns its expansion state. [NativeDetails](../src/native-details.ts) mounts `ha-more-info-details` with the current entity ID and HA context on expansion. Collapsing removes that view and its YAML toggle. Reopening starts with the grouped rows. The primary controls stay mounted throughout. A change of entity or a disconnect discards the old view.

The header and Details view are siblings inside `ha-card`. While open, the header sets `padding-block-end: 0` so the view supplies the full gap above Entity. On collapse the header returns to the theme default. The native view controls both horizontal insets, the grouped rows and their spacing. If the expansion panel is unavailable, the header uses a native HA button.

## Initial entity selection

The [picker logic](../src/entity-suggestion.ts) runs only at card creation. It scans HA’s unused list and then the fallback list in order, using state capabilities and available registry metadata. An empty string represents an unconfigured card and displays a prompt. The required picker accepts all domains. A By entity suggestion bypasses the example filters and supplies the selected ID directly. Missing, unknown, unavailable and restored states and custom More Info overrides are skipped in both paths.

## Adaptive visibility and editor

[NativeMembers](../src/native-members.ts) handles the direct member grid beside the routed control, independently of the domain profile. It verifies the grid's inline tiles against the membership IDs from the registry or entity attributes. Unrecognized layouts and nested controls remain untouched. When `show_members` is false, a Lit controller supplies a local copy of the section config with `disabled: true` after the router renders. HA owns the resulting visibility and spacing. Reuse of that copy avoids rebuilding tiles on unrelated updates. Restoring visibility uses the latest native config and never overwrites a newer replacement. The editor detects the grid even while disabled by this card.

The universal configuration contract (`visibility.ts`) is separate from semantic role discovery. The shared inspector (`native-roles.ts`) recognizes audited native component hosts and narrowly matched native action rows across domains; the profile registry (`visibility-registry.ts`) supplies cover-specific capability checks, layout handling and safeguards. Neither is a routing allowlist: HA's native Information view chooses the domain content.

The shared `NativeVisibility` engine owns scoped mutation observation, lazy component readiness, reversible display overrides, cleanup and remount handling. It inspects only the native Information view, its router and the routed native component's own HTML layout wrappers; it does not enter arbitrary custom component shadow roots or nested entity controls. Unknown components and custom More Info overrides remain intact. For covers, Stop-capable entities honor explicit button-row opt-outs; missing feature metadata leaves buttons visible. Unavailable/unknown entities keep their state text. Position/tilt mode selection stays visible when other mode-dependent controls remain visible.

The shared `native-card-editor` uses native `ha-form` controls. Its primary discovery source is the **mounted native controls in the edit preview**. The runtime inspector reports recognized roles through the dialog-scoped `visibility-preview-bridge`, which uses weak references and checks the selected entity and connected preview. Before a matching report arrives, the editor falls back to capability and read-only registry prediction for the cover profile, or the optional name alone for other domains. Camera previews request a single authenticated still and never mount the camera player. Assist uses the inert native information view. Its pipeline and greeting can load, while the user cannot submit a prompt.

A changed configuration returns through HA's normal `config-changed` flow; only recognized groups explicitly disabled by the configuration are hidden. The editor preserves stored options that are temporarily unavailable, including across entity changes. All native groups are visible by default; the optional card title defaults to hidden. If an HA release changes internal component structure, unrecognized groups remain native and a previously saved visibility option may become a no-op until its mapping is validated. Additional roles should be added to the shared inspector only with real-frontend regression tests; domain-specific profiles are reserved for genuine exceptions.

Additional test gates: adaptive editor option selection, preserving omitted/temporarily unsupported config, correct feature masks, button row visibility and restoration, native instance identity with visibility changes, and actual HA editor save flow.

The same scoped native-component inspector constrains the cover main wrapper to the available content width, even with default visibility. The native slider retains its preferred size and aspect ratio when room is available, and shrinks with the card without scaling or clipping. Actual HA regression tests resize the card independently of the viewport. CI pins Ubuntu 24.04 for the locked Playwright version.

Layout sizing follows the native content in normal document flow; the wrapper applies no height, padding, clipping or scrollbar. A ResizeObserver measures the native card shell and converts its measured height to the HA Sections row count using the inherited row-height and row-gap metrics (native defaults if absent). A changed minimum dispatches HA's card-updated event only for explicit numeric rows in Sections; the grid recalculates and clamps undersized rows. Auto-height and Masonry need no notification. The detached layout editor receives measured row counts through the isolated preview bridge described below; a coarse generic fallback remains only until a matching preview is measured or if the HA contract changes. Explicit YAML min/max restrictions can override the native minimum and are not supported when they make the cell smaller than content. Fit content is the recommended default. Native device controls stay inert with capture-phase command guards. The By card picker can mount a card without the preview property, so the card also checks for a hui-card-picker ancestor across shadow roots. Only the edit dialog allows local expansion and read-only YAML switching in Details. The selected initial mode remains in the configuration.

Empty native select containers contribute no editor option. The visibility observer restores that option when a menu appears. For fans with a hidden or empty menu, the adapter removes trailing inter-control margins on the controls stack and the final power row or slider, leaving HA's content padding untouched. It restores the original margins when those elements separate visible controls.

The cover profile identifies the native sibling-margin stack. The shared visibility engine reversibly removes only the orphaned bottom margin on the last visible element when subsequent siblings are explicitly hidden. All original native padding and gaps between visible siblings are preserved. Tests measure actual outer grid cell bounds and native child geometry, assert no wrapper scroll/clipping, and compare the last visible control's geometry to native padding across visibility combinations and widths.


### Native Layout editor measurement bridge

HA creates a detached `hui-card` for the Layout picker and a separate mounted Sections preview. The shared `layout-preview-bridge` publishes the mounted preview's measured rows and exposes them to the detached probe through the same `getGridOptions` / `getCardSize` APIs. It matches the exact current `hui-card.config` object, not an entity ID or serialized config; HA updates that parent reference even when its detached child has not been reconfigured. Only a connected native preview inside HA's card edit dialog publishes. Only detached sizing probes receive `card-updated` notifications. Weak references, bounded subscribers, invalidation on removal/config changes and scoped notifications avoid retaining stale cards or affecting the dashboard. No extra rendering, HA method patching, DOM styling or polling is involved.

The graphical picker's eight-row limit applies only to detached picker metadata. A larger measured card retains its true minimum on the dashboard. Fit-content is recommended for tall content; manual row limits can be overridden by explicit YAML or by the native picker cap. The preview and dashboard can legitimately have different minimums due to available width, theme or viewport; both independently measure rendered content. The picker clamps its displayed value without automatically rewriting a pre-existing requested row count in YAML. This integration depends on HA's internal dialog and wrapper/config/event contracts; if they change, it falls back to native fit-content and runtime measurement rather than touching private frontend methods.


## Theme and localization boundary

Use HA’s theme context and CSS custom properties without a separate dark/light mode implementation. Native controls receive the unchanged hass reference; native card, form and alert components own appearance and direction. A change to native theme context schedules one measurement on the next animation frame because a custom theme can change the inherited Sections row height or gap without resizing the card shell. Existing ResizeObserver measurements cover physical size changes; neither path alters native CSS or polls. The card-specific localization helper resolves HA’s profile locale (including regional variants), uses only equivalent native translation keys, and falls back per message to the bundled English, German and French dictionaries. Missing native keys and lazy translation loading are handled without emitting raw keys; a known card translation takes precedence over HA’s untranslated English fallback. The editor updates its label callback and schema when resolved messages change, and status text is refreshed without replacing the mounted native controls. Translation coverage is validated against the English dictionary. Real-frontend tests exercise native theme and locale events on disposable entities, system theme changes, a custom theme, RTL direction, narrow French form labels and native element identity.


### Optional card title

The card title defaults to the live HA entity display name; an explicit `name` is card-local and used only when `show_name` is true. Clearing the editor’s native text field restores automatic naming. Hiding the name preserves the override. Entity names are resolved through the same shared helper for both display and editor placeholder. The header uses HA’s supported slotted `h1.card-header` styling, retaining native theme typography, color and inline/top padding. Its bottom padding is zero because the native Information content already has a top padding; no internal native element is restyled. Long unbroken titles wrap rather than overflow; natural height is measured by the existing layout observer.


## Release validation

The cover suite uses a shutter with position, tilt and Stop, a gate with position control but no Stop, and a garage door with open and close actions. The Details test checks native spacing, read-only YAML, collapse and expansion, and preservation of the mounted controls. Real-frontend tests exercise native keyboard position and tilt, Stop and binary Open/Close service commands, live state identity, isolation between cards, the original More Info dialog, visibility and native spacing, actual edit and Layout dialogs, intrinsic sizing, inert edit previews, system/custom theme and locale changes. The workflow also checks the built bundle is reproducible and validates HACS packaging.

The `native-ha` job in **Validate card** saves the editor and both shutter states in the `native-ha-evidence` artifact under `ci-evidence/`. The lab uses simulated entities. Run `CAPTURE_EDITOR=1 bash tests/ha/run.sh .ha-test/cover tests/ha.spec.ts` with the lab dependencies installed to reproduce these captures locally. For the README, frame the dialog with a 16 px light gray margin and a thin outline. Pair the full collapsed card with the expanded section of the same shutter.

The [release checklist](release-checklist.md) distinguishes automated coverage from manual acceptance. The release workflow checks the exact commit, rebuilds the bundle and publishes the JavaScript file with a SHA-256 checksum. Stable releases require a manual workflow run with `publish_stable` selected. The separate compatibility workflow exercises current Core and its matching frontend without publishing.
