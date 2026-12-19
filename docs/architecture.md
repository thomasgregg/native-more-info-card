# Architecture and feasibility gate

## Decision

Use the complete native Information view rather than a per-domain implementation. Home Assistant owns state rendering, capability detection, gestures, animation, service calls, localization, and control semantics. The wrapper owns configuration, the native card shell, component readiness, lifecycle, extended registry lookup, and fail-safe messaging.

Source baseline: [HA Core 2026.12.2 frontend manifest](https://github.com/home-assistant/core/blob/2026.12.2/homeassistant/components/frontend/manifest.json) and [frontend 20261125.5 Information component](https://github.com/home-assistant/frontend/blob/20261125.5/src/dialogs/more-info/ha-more-info-info.ts). Its native cover widget is [more-info-cover](https://github.com/home-assistant/frontend/blob/20261125.5/src/dialogs/more-info/controls/more-info-cover.ts).

## Boundaries

- `native-info-loader`: bounded, deduplicated readiness using HA's startup registration and the documented card helper for lazy domain controls. No opening dialogs for bootstrap.
- `native-info-adapter`: internal native element and properties only; original HA context ancestry and hass references remain intact.
- `entity-registry`: deduplicates in-flight requests by connection and entity; no permanent cache of failed or stale registry information.
- `native-more-info-card`: stable per-entity mounted native instance, generation guards for stale work, disconnect/reconnect, safe previews, native shell, and automatic-height grid.
- No controls, actions, CSS overrides of native components, backend integration, or patch to HA.

## Feasibility gates

1. Cold browser start with no prior More Info dialog opening.
2. Actual native cover control, keyboard and pointer/gesture behavior, position and tilt, capability differences, and native service requests.
3. State updates retain native element identity (including in-flight interactions).
4. Responsive sizing with no horizontal clipping in Sections and Masonry.
5. Multiple instances, with same and different entities, coexist with the original dialog.

The adapter intentionally gates this prototype to cover entities. Vacuum nested views, security-sensitive controls, history, media streams, group/favorite refresh, and other domain-specific dependencies require dedicated testing before enabling them.

## Test layers

- Unit: configuration, lazy loading, bounded failure and recovery, request deduplication, session isolation and translation fallback.
- Browser fixture: deferred definition, state updates, context event ancestry, independent cards, stale registry responses, preview, offline recovery, navigation cleanup. These tests use a **test double**, not Home Assistant's actual native controls.
- Real HA: isolated server with two template covers tied to input numbers; no physical devices, same and different entity card instances, cold load, native keyboard command, state identity, narrow/wide layouts.
- Future: verify pointer drag/animation, stop and tilt, full viewport matrix, real frontend reconnect and navigation, native dialog parity, least-privileged users, registry favorites changes, Firefox/WebKit, previous supported and upcoming HA versions.

## Run the isolated HA test

Use a fresh disposable configuration directory. The provided `prepare.sh` refuses to overwrite a HA configuration and precompletes non-user onboarding steps to avoid configuring online services. The tests create a throwaway local user and bind to loopback only. Never point them at an actual home.

```sh
npm run build
bash tests/ha/prepare.sh .ha-test
# In an isolated Python 3.14 environment:
python -m pip install homeassistant==2026.12.2 home-assistant-frontend==20261125.5 pymicro-vad==1.0.1 pyspeex-noise==1.0.2
hass -c .ha-test
# Once the server is ready, in a second terminal:
npm run test:ha
```

The CI workflow runs both suites. Neither passing mocks nor merely rendering a component establishes actual native parity; the real HA suite must pass before any beta is published.

## Initial validation (2026-12-19)

- TypeScript checking, build, 7 unit tests and 8 mocked Chromium tests passed.
- Real HA 2026.12.2 / frontend 20261125.5: cold start, three actual native cover controls, native open button and keyboard position slider, exactly two cover service commands in total, correct simulated entity state, independent second cover, retained native instance identity, and card bounds on 375px and 1440px viewports passed. No page errors or failed WebSocket responses in the final run.
- Recorder is included in the disposable HA configuration: the frontend needs its `recorder/info` command even for this dashboard.
- The local runner has restricted network discovery; its temporary HA launcher supplied loopback-only network discovery. The product and installed frontend were unchanged. CI uses normal HA startup. Network discovery and physical devices were not tested.
- This is a feasibility checkpoint, not a release gate completion: touch/pointer drag and animation fidelity, tilt actions, dialog coexistence, Masonry clipping, least-privilege accounts and wider compatibility remain open.
