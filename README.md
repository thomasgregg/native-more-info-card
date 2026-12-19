# Native More Info Card

Home Assistant's native entity controls, directly on your dashboard.

## Project goal

A lightweight, universal dashboard card that embeds Home Assistant's own native More Info entity content. The goal is to reuse native controls and behavior rather than implement separate controls for each domain.

## Design principles

- Reuse Home Assistant's native frontend components, controls, typography, and theming.
- Support responsive sizing in dashboard layouts.
- Keep the implementation thin and independent of a backend integration.
- Avoid custom control recreations, CSS overrides, and patches to Home Assistant Core.

## Initial milestone

Validate a proof of concept with animated cover controls, then evaluate the remaining entity domains, lifecycle handling, responsive layouts, and compatibility before expanding support.

Planned card configuration:

```yaml
type: custom:native-more-info-card
entity: cover.example
```

## Status

Early development. The configuration above is proposed; no installable release is available yet.
