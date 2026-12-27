# Changelog

## 0.8.2

<!-- release-title: Everything in its place -->

*Better mobile spacing, more flexible card layouts and a smoother experience when Home Assistant reconnects.*

### Less jumping around

You open Home Assistant on your phone. The dashboard appears, the connection catches up, and suddenly half your cards move around.

Now, when Home Assistant reconnects, controls stay in place whenever their state is available. You’ll see Home Assistant’s own connection message once, without an extra warning pushing the controls down in every card.

Controls stay inactive until the connection returns. If an entity is still loading after a restart, the card shows the same warning as Home Assistant’s native Tile card. The controls return automatically when the entity appears.

### Better spacing on mobile

Home Assistant already makes room for the gesture bar at the bottom of your screen. Some embedded More Info controls were reserving that space a second time.

Cards now use your theme’s usual spacing, including when you expand **Details** or browse **Related**. Cards placed side by side line up more naturally.

### Make every row count

Choose four rows in Sections and your card will fill all four. Standalone cover graphics stay square and centred, even in taller cards.

Prefer a smaller dashboard? A standalone cover graphic can now fit in just two rows, including the surrounding space.

**Fit height to content** and Masonry continue to adapt to the content automatically.

**No new settings. No YAML changes.** Your existing cards pick up these improvements automatically.

---

⭐ If Native More Info Card has found a permanent spot on your dashboard, [give it a star on GitHub](https://github.com/thomasgregg/native-more-info-card).

## 0.8.2-beta.5

<!-- release-title: The same startup warnings as Home Assistant -->

When Home Assistant reconnects before an entity appears, the card now shows the same warning as a native Tile card. During early startup you may see “Home Assistant is starting”. Later, you may briefly see “Entity not found” while an integration loads.

The controls return automatically when Home Assistant provides the entity. No dashboard changes are needed.

## 0.8.2-beta.4

<!-- release-title: Keep controls visible during a restart -->

If you opened your dashboard while Home Assistant was restarting, a card could shrink to a thin line. A second visit to the same dashboard could do it too.

More Info and Details can now use the entity state Home Assistant already has, even when the card loads during a disconnect. Controls stay inactive until Home Assistant reconnects. Camera streams and views that need fresh data from the server wait for the connection.

No configuration changes are needed.

## 0.8.2-beta.3

<!-- release-title: A steadier dashboard while reconnecting -->

When you return to the dashboard on your phone, Home Assistant may need a moment to reconnect. Its connection message now appears just once, without an extra warning pushing the controls down in each card.

Controls stay in place and pause until the connection returns. Home Assistant still shows the actual state of each device, including **Unknown** and **Unavailable**.

## 0.8.2-beta.2

<!-- release-title: Cards that fill their rows -->

Choose four rows in Sections and the card now fills all four, even when the controls need less room. A standalone graphic stays square and sits in the centre of the card. The same graphic can also fit in two rows, including the space around it.

Cards with a title, buttons or Details keep their usual layout. **Fit height to content** and Masonry still follow the content. No configuration changes are required.

## 0.8.2-beta.1

<!-- release-title: Even spacing on mobile dashboards -->

On phones with a gesture bar, a card could leave extra space below its controls. A gate could sit higher than the card next to it, and expanding Details could add the extra space twice.

Home Assistant already leaves room for the gesture bar at the bottom of the dashboard. Embedded controls, Details and Related now use their usual theme spacing. Menus and full-screen controls still have access to the screen insets.

Existing cards pick up the fix automatically. No YAML changes are needed.

## 0.8.1

<!-- release-title: More room for your covers -->

Whether it’s your garage door, driveway gate, living room blinds or bedroom curtains, sometimes the graphic is all you need.

When the cover graphic is the only thing on the card, it now uses Home Assistant’s standard dashboard spacing. That gives the graphic more room, especially on narrow cards. Bring back the name, state, buttons, favorite positions or Details and the usual More Info spacing returns automatically.

**Four columns for covers that only open and close**

In Sections, you can now shrink these cards to four columns when they show just the graphic. Previously, the card kept a six-column minimum because it reserved space for favorite positions the device didn’t support.

**No new settings. No YAML changes.** Existing cards pick up the new spacing automatically and keep the width you chose.

## 0.8.0

<!-- release-title: Your favourite playlist, right on your dashboard -->

You can now choose where each **Browse media** card opens. Keep a favourite playlist ready to play on one card and browse the full library on another. Both can control the same speaker.

![Two cards for the same kitchen speaker, one showing playlists and one opening Acoustic Mornings](https://raw.githubusercontent.com/thomasgregg/native-more-info-card/v0.8.0/docs/images/media-browser.webp)

**Choose where to start**

In the card editor, select **Browse media** → **Starting location**. Open a playlist, album or folder in Home Assistant’s media picker. Select **Pick**, then **Save**. Loading the dashboard won’t start playback.

**Give your playlist more room**

Turn off **Show navigation** to hide the back arrow and title at your starting location. Open a subfolder and they return automatically.

The navigation bar now sits closer to the card title, and embedded views follow your theme’s rounded corners.

Your existing cards keep their settings. No YAML changes are needed.

---

⭐ If Native More Info Card is part of your dashboard, [give it a star on GitHub](https://github.com/thomasgregg/native-more-info-card).

## 0.8.0-beta.8

<!-- release-title: Less space between the card title and navigation -->

When a navigation bar appears directly below the card title, the card now uses the bar’s own spacing. Going back restores the usual title spacing. No configuration changes are needed.

## 0.8.0-beta.7

<!-- release-title: Shorter navigation hint in the editor -->

The **Show navigation** hint is shorter in English, German and French. The editor layout and navigation behavior stay the same.

## 0.8.0-beta.6

<!-- release-title: Embedded views follow your theme’s card corners -->

Embedded views now follow the card corners set by your Home Assistant theme. This fixes the square edges above a playlist when **Show navigation** is off. No configuration changes are needed.

## 0.8.0-beta.5

<!-- release-title: Hide the navigation header at your starting location -->

Give a favourite playlist more room on your dashboard. In **Browse media**, turn off **Show navigation** to hide the back arrow, title and divider at your saved starting location.

Open a subfolder and the header returns. Go back to your starting location and it disappears again.

Existing cards keep their current layout. In YAML, use `show_navigation: false`.

## 0.8.0-beta.4

<!-- release-title: See the current folder or playlist beside the back arrow -->

**Browse media** now shows the current title next to the back arrow, just like Home Assistant’s media dialog. The title follows you as you browse, even when **Show name** is off. The header disappears when you return to the library.

## 0.8.0-beta.3

<!-- release-title: Native back arrow and consistent editor spacing -->

In **Browse media**, use Home Assistant’s back arrow to go up one level. It works with **Show name** turned off and disappears at the library root.

The editor now uses Home Assistant’s form spacing around **Starting location** and **Zoom**. Your saved starting location stays the same.

## 0.8.0-beta.2

<!-- release-title: A native starting location field for Browse media -->

The **Starting location** field now uses Home Assistant’s own picker control. It shows the current folder or playlist, with a clear button to return to the media library.

Open the field, browse to a folder and click **Pick**. The media picker closes and the card editor stays open. Click **Save** to keep your choice.

If a speaker goes offline but its integration still serves the library, you can now choose a location while the speaker is unavailable.

Existing locations from beta.1 work without YAML changes.

## 0.8.0-beta.1

<!-- release-title: Open your dashboard directly in a playlist or folder -->

If you always open the same folder to find your music, you can now start there.

In the card editor, select **Browse media**, then **Choose location**. Open a folder, album or playlist and select it in Home Assistant’s media picker. Each card can start somewhere different, even on the same player.

**Back** takes you to the library without changing your saved location. It also works if you delete the playlist. Use **Reset** in the editor to start at the library again.

Existing cards keep their current behaviour. Available folders depend on your player. A current playlist works when the integration exposes it as a browsable location. The card does not track the live queue.

For this beta, I’d love to hear which integration you use and whether the same location opens again after a dashboard reload.

## 0.7.0

<!-- release-title: A little more room for Christmas -->

My Christmas present to everyone who has ever tried to squeeze just one more card onto their dashboard.

**Introducing per-card Zoom.**

Home Assistant’s native More Info controls look great, but they can take up quite a bit of space. You can now make them smaller or larger while keeping their original proportions.

- Fit more cards side by side without hiding controls.
- Make individual cards larger and easier to read on a wall-mounted tablet.
- Scale text, icons, controls and spacing together.
- Choose a different zoom level for every card, across all views.

Open the visual editor and enter your preferred percentage in **Zoom**, or simply add `zoom: 80` to your YAML.

Everything stays at 100% by default, so your existing dashboards remain exactly as they are.

Thanks to [@smorling-cmd](https://github.com/smorling-cmd) for the inspiration and for sharing real-world dashboard examples in [#4](https://github.com/thomasgregg/native-more-info-card/issues/4).

> [!WARNING]
> Keep Zoom at 100% on cards with sliders until your Home Assistant version includes [the slider fix I submitted in PR #57234](https://github.com/home-assistant/frontend/pull/57234).

**Merry Christmas to you and your families!**

Thank you for all the feedback, ideas and encouragement since I released this card just a few days ago. It's amazing to see what started as a little project for my own sliding gate finding its way onto so many different dashboards.

---

⭐ **Enjoying Native More Info Card?** A [star on GitHub](https://github.com/thomasgregg/native-more-info-card) would be a lovely Christmas present in return.

## 0.7.0-beta.5

<!-- release-title: A simpler Zoom field -->

The card editor now shows **Zoom** and the percentage without the beta label or the extra line of instructions. Press Enter or tap outside the field to update the preview. Your existing zoom settings stay the same.

Keep live cards with sliders at 100% until your Home Assistant frontend includes [the slider fix](https://github.com/home-assistant/frontend/pull/57234). At other zoom levels, taps and drags can select the wrong value.

## 0.7.0-beta.4

<!-- release-title: Zoom across all card views -->

**Zoom (beta)** sits directly below **View** and scales the title, controls and spacing together. Enter a positive whole percentage, then press Enter or leave the field to apply it. Zoom is saved per card and applies to all eight views. Leave it blank or set it to 100 for the original size.

To try three brightness-only dimmers side by side in Sections, start with this on each dimmer. Leave your shade at 100%. Color lights with extra buttons may need more width.

```yaml
zoom: 75
grid_options:
  columns: 4
  min_columns: 4
  rows: auto
```

In HACS, open **Native More Info Card**, choose **Redownload** from the three-dot menu and select this prerelease under **Need a different version?**. Refresh the dashboard afterward.

On Home Assistant frontends that predate [the scaled slider fix](https://github.com/home-assistant/frontend/pull/57234), use the editor preview to compare sizes. Keep live cards with sliders at 100% because taps and drags can land at a different value when scaled.

## 0.7.0-beta.3

<!-- release-title: Type a zoom level and resize in Layout -->

Enter any positive whole percentage in **Zoom (beta)**. Press Enter or leave the field to update the preview. In Sections, a lower zoom can make narrower widths available in Layout. Use Layout to choose a new width for an existing card.

Use the editor preview to compare sizes on earlier Home Assistant frontends. Live slider gestures at other scales require [the scaled slider fix](https://github.com/home-assistant/frontend/pull/57234).

## 0.7.0-beta.2

<!-- release-title: Easier zoom previews -->

Choose **Zoom (beta)** near the top of the More Info editor. The dropdown applies the chosen level in one step and includes 50% through 100%. YAML accepts any whole percentage in that range.

Use the editor preview to compare sizes. For live zoom below 100%, use a test dashboard with a Home Assistant frontend that includes [the scaled slider fix](https://github.com/home-assistant/frontend/pull/57234).

## 0.7.0-beta.1

<!-- release-title: Per-card zoom for More Info -->

Use **Zoom (beta)** in the More Info card editor to scale the title, state, native controls and spacing together. Choose a whole percentage from 75 to 100. At 100% the card uses its usual size. Home Assistant's Layout tab still controls width and height in Sections.

This beta is for a test dashboard running a Home Assistant frontend with [the scaled slider fix](https://github.com/home-assistant/frontend/pull/57234). Keep Zoom at 100% on older frontends where scaled native sliders can select a different value from the point you tap or drag to.

## 0.6.0

<!-- release-title: More room on your dashboard -->

Ever wanted to put three shutters next to each other or make your media browser a little shorter? With this release, you have more control over how much space Native More Info Card takes up on your dashboard.

### Smaller cards in Sections

The card now takes the selected view and visible controls into account when determining how small it can be.

- Place three standalone gate or shutter graphics side by side.
- Adjust the height of standalone cover graphics and the media browser.
- Give different views of the same entity different amounts of space.
- Keep automatic height enabled to let the card adapt to its content.

Everything works through Home Assistant’s existing Layout editor. No new configuration options are required.

### Want to go even smaller?

You can override the minimum dimensions using Home Assistant’s existing YAML options.

```yaml
grid_options:
  columns: 3
  rows: 4
  min_columns: 3
  min_rows: 4
```

This gives you the freedom to experiment with more compact layouts. Some native controls, including brightness and fan sliders, have fixed dimensions and may overlap if given too little space.

I'm continuing to investigate how to make these controls more flexible while preserving their native appearance and touch behavior.

A big thank you to [@smorling-cmd](https://github.com/smorling-cmd) for suggesting this improvement and sharing his room dashboard use case in [#4](https://github.com/thomasgregg/native-more-info-card/issues/4).

## 0.6.0-beta.1

<!-- release-title: Smaller cards in Sections -->

Try three cards side by side in a section. A single responsive gate or shutter graphic can now go down to four columns. Hide the state, action buttons and favorites, leave the name and Details off, and use a device without a second mode or member tiles. In Layout, enable precise sizing to select four columns.

- Fixed rows can shorten a standalone graphic or the Browse media viewport. Fit height to content keeps the natural layout.
- Details and other shared views use their own width limits, even on a media player or Assist entity.
- For an experimental layout, you can override the minimums in YAML. Home Assistant applies those limits to the Layout editor too. Controls can overflow, overlap or become hard to use.

Thanks to [@smorling-cmd](https://github.com/smorling-cmd) for [the room dashboard example](https://github.com/thomasgregg/native-more-info-card/issues/4). Native light and fan sliders still have their original dimensions. A 3 × 4 dimmer with labels and buttons may not fit.

## 0.5.0

<!-- release-title: Native views on your dashboard -->

Ever wanted to open your speaker’s media library directly on your dashboard? Or select which rooms your robot vacuum should clean without opening another dialog?

With this release, Native More Info Card goes one level deeper into Home Assistant’s native interface. You can now choose which native view becomes the card itself.

A special thanks to [u/juliovillamizar on Reddit](https://www.reddit.com/r/homeassistant/comments/1ypd5y3/comment/19uhdbbr00dz9/) for suggesting that the native media browser should be accessible directly from the dashboard. What started as a request for the media browser grew into a more general approach that makes several other native Home Assistant views available as well.

### New native views

A new **View** dropdown in the visual editor lets you choose what appears on your dashboard.

| View | What you get |
| --- | --- |
| **More Info** | The familiar native entity controls with configurable visibility. |
| **History & activity** | History graphs and recent events in a dedicated card. |
| **Details** | Live entity information, timestamps and attributes. |
| **Related** | Related devices, automations, scripts and more. |
| **Add to** | Home Assistant’s native options for adding an entity elsewhere. |
| **Voice assistants** | Manage exposure and aliases directly from your dashboard. |
| **Browse media** | Navigate your media library and start playback. |
| **Clean areas** | Select rooms and their cleaning order for your robot vacuum. |

Available views automatically adapt to your entity, its capabilities, your permissions and your Home Assistant setup.

### Combine different views

You can use the same entity across multiple cards, each configured independently.

- Place your media player controls alongside its media library.
- Keep your vacuum’s native animation and controls on one card and its room selection on another.
- Display your shutter controls alongside a dedicated history and activity card.
- Create a technical dashboard with live entity attributes and related automations.

All using Home Assistant’s original frontend components.

### Visual editor improvements

- Discover available views automatically when selecting an entity.
- Give each card its own custom title.
- Preview changes before saving without triggering device commands.
- Switch between views without losing your existing More Info settings.
- Automatically return to More Info when selecting an incompatible entity in the editor.

### Architecture and improvements

- Improved spacing and alignment across native views.
- Automatic refresh when vacuum room mappings change.
- More accurate detection of history and activity availability.
- Improved handling of permission changes, navigation and component cleanup.
- A shared view registry and adapter architecture that makes it easier to support additional native Home Assistant views in the future.

### Testing and compatibility

The automated test environment now covers **67 Home Assistant entity domains**, with expanded testing across all eight views, different dashboard widths and three browser engines — Chromium, Firefox and WebKit.

Native controls are compared directly against Home Assistant’s own More Info dialog.

### Updated documentation

The [README](https://github.com/thomasgregg/native-more-info-card#readme) has been updated with a new view gallery, visual configuration examples, side-by-side comparisons, expandable YAML examples and a detailed guide covering all 67 tested entity domains.

### Upgrading

**No configuration changes are required.**

Existing cards retain their current settings and continue to use More Info by default. After updating, refresh your browser or reload the Home Assistant Companion app to access the new views.

## 0.5.0-beta.3

<!-- release-title: Refresh mapped rooms and refine History & activity -->

**Clean areas** now refreshes after you save a room mapping in Home Assistant. You can pick the newly mapped rooms without reloading the dashboard.

**History & activity** now stays hidden for numeric sensors when only Activity is available. If History is enabled, you can still display the graph.

Existing cards keep their settings. The test suite now covers 67 entity domains, including Homematic hubs, plants, Remember The Milk accounts and tags.

To try the room picker, leave it open while changing a mapping. The new rooms should appear automatically. Selecting rooms only prepares the cleaning request. Use **Start cleaning** when you’re ready.

## 0.5.0-beta.2

<!-- release-title: Remove extra space below card titles -->

With **Show name** enabled, the title and some native views both added space above the first row. This was especially visible above **Context** in **Related**.

The card now checks whether the selected view already provides that space. **Details**, **Related**, **Add to** and **Clean areas** keep their own Home Assistant padding. Views without top padding keep the normal card title spacing.

Your existing cards need no configuration changes. Dashboard widths, font sizes and native controls stay as configured.

To try it, switch between **Related** and **History & activity** with **Show name** enabled. If a gap still looks wrong, please include the view, theme and Home Assistant version in your report.

## 0.5.0-beta.1

<!-- release-title: Choose which Home Assistant view opens on your dashboard -->

Want your kitchen speaker to open directly in the media library? Select **Media browser** in the new **View** dropdown. For a robot vacuum, choose **Clean areas** to pick rooms and their cleaning order right on the dashboard.

The selected view takes over the whole card. Switch back to **More Info** to restore your usual controls and optional Details row. Existing cards keep their current layout.

### Try it

1. Choose an entity in the visual editor.
2. Select a view. Available choices depend on the entity, Home Assistant features and your account.
3. Save the card to interact with it. Editor previews are passive.

```yaml
type: custom:native-more-info-card
entity: media_player.kitchen
view: media_browser
show_name: true
```

You can also put **History & activity**, **Details**, **Related**, **Add to** or **Voice assistants** on their own card. The last three follow Home Assistant's account and client capabilities. Voice assistant changes apply to the real entity.

### Beta testing

The media browser uses Home Assistant's playback behavior. Picking a playable item can start playback immediately. Room selection requires a vacuum that supports area cleaning. Set up room mappings in Home Assistant first.

These views use internal frontend components. Media, vacuum and voice settings also rely on HA's internal navigation functions. If your frontend cannot load a view, use Retry or open the original More Info dialog. Full entity settings, confirmation prompts and dialogs that require a pending action remain in their normal Home Assistant flows.

Please report the HA version, entity domain, selected view and whether the same screen works after a full dashboard refresh. Keep private media, codes and household details out of screenshots.

## 0.4.0

<!-- release-title: Keep group controls and hide individual members -->

Home Assistant automatically displays individual group members below the shared controls. That's useful in the More Info dialog, but on a dashboard it can take up considerable space.

You can now decide whether those individual members should appear on your card.

### What's new

#### Show group members

Keep the brightness slider and power button for your living room lights while hiding the individual bulbs underneath. Or display the status of a window group without listing every contact sensor.

![Show group members enabled and disabled](https://raw.githubusercontent.com/thomasgregg/native-more-info-card/v0.4.0/docs/images/group-members.png)

Simply turn off **Show group members** in the visual editor. The preview updates immediately, so you can compare both layouts before saving.

Alternatively, use YAML.

```yaml
type: custom:native-more-info-card
entity: light.living_room
show_members: false
```

The option appears automatically whenever Home Assistant provides a native group member section. Individual members remain accessible through the original More Info dialog.

Thanks to [@smorling-cmd](https://github.com/smorling-cmd) for suggesting this feature in [#3](https://github.com/thomasgregg/native-more-info-card/issues/3) and helping test it.

### Bug fixes

- **Unwanted spacing** — Hiding group members, History or Activity could leave unnecessary space at the bottom of the card. The layout now adjusts to the remaining visible content.
- **State visibility** — Turning off Show state now consistently hides the state and last-changed time, even when an entity reports Unknown or Unavailable.
- **Editor consistency** — State visibility can now be changed in the visual editor while an entity is unknown or unavailable.

### Improved documentation

The README has been reorganized with a clearer configuration reference, more practical YAML examples and new high-resolution screenshots. It also provides more guidance on dashboard sizing and how different entities behave.

### Compatibility and testing

- Validated against Home Assistant’s native More Info components across 55 entity domains.
- Automated browser tests passed in Chromium, Firefox and WebKit.
- Existing configurations and visibility settings are preserved.
- Group members remain visible by default.

### Updating

Update through HACS and refresh your dashboard. No configuration changes are required.

If you're already running v0.4.0-beta.3, the card functionality is unchanged.

## 0.4.0-beta.3

<!-- release-title: Respect Show state when a device reports Unknown or Unavailable -->

If you turned off Show state on a gate, the card could still display “Unknown” and the last-changed time above the graphic. That extra header made the card taller.

The card now respects `show_state: false` when an entity reports `unknown` or `unavailable` and when it recovers. You can also switch the header back on in the visual editor while the state is unknown or unavailable.

If you rely on the header to spot an unavailable device, leave Show state on. This is the default. Home Assistant still controls how the device itself appears and responds.

Refresh your dashboard after updating. Your existing settings carry over.

Thanks to [@smorling-cmd](https://github.com/smorling-cmd) for confirming that hiding group members now aligns the light cards in [#3](https://github.com/thomasgregg/native-more-info-card/issues/3#issuecomment-7954488081).

## 0.4.0-beta.2

<!-- release-title: Remove extra space below hidden group members -->

Hiding individual sensors could leave a blank strip at the bottom of the card. For example, a window group showing only **Closed** had more space below the status than above it.

The card now removes the leftover gap when you hide the last section, whether the last visible row is the state, History or Activity. Turn the section back on and the original spacing returns. Cards with default visibility keep their existing layout.

### Try it

Open a group in the visual editor and turn off **Show group members**, or set `show_members: false` in YAML. The preview updates immediately. Individual members remain available in Home Assistant’s full More Info dialog.

Refresh your dashboard after updating. No configuration changes are required if you already use beta.1.

[See the side-by-side example](https://github.com/thomasgregg/native-more-info-card/blob/v0.4.0-beta.2/README.md#group-members) · [Share feedback on #3](https://github.com/thomasgregg/native-more-info-card/issues/3)

## 0.4.0-beta.1

<!-- release-title: Keep group controls and hide individual members -->

Have four bulbs on one dimmer? You can now keep the group’s brightness slider and power button on your dashboard and hide the four individual bulb tiles underneath.

Open the visual editor and turn off **Show group members**. The preview updates immediately, so you can compare both layouts before saving. To adjust a single bulb later, open Home Assistant’s full More Info dialog.

```yaml
type: custom:native-more-info-card
entity: light.living_room
show_members: false
```

The switch appears wherever Home Assistant provides a supported member grid, including light, cover and switch groups. Existing cards keep their current layout. Old-style `group.*` lists stay unchanged.

Thanks to [@smorling-cmd](https://github.com/smorling-cmd) for the example and investigation in [#3](https://github.com/thomasgregg/native-more-info-card/issues/3).

## 0.3.0

<!-- release-title: Smarter card suggestions and interactive previews -->

Adding Native More Info Card to your dashboard just got a little easier.

### Start with an entity

Select an entity under **Add card → By entity** and Native More Info Card now appears alongside Home Assistant’s other card suggestions. Choose it to add the card with the selected entity already configured.

### Start with a card

Under **Add card → By card**, you’ll now see a preview using an actual entity from your Home Assistant installation.

The card automatically looks for a suitable dimmable light, adjustable cover, thermostat or speed-controlled fan, prioritising entities you haven’t yet used on your dashboard.

You can still choose any supported entity in the visual editor.

### Improved editor previews

- Expand and collapse **Details** directly in the preview.
- Switch between the graphical and read-only YAML views using the **{}** button.
- Preview cameras using a still image without starting a live stream.
- Preview Assist conversations in read-only mode.

Device controls remain disabled during editing to prevent accidental actions.

### Fixes and refinements

- Corrected excessive spacing below fan controls, including when action buttons are hidden.
- The visual editor now hides the **Show additional controls** option when the entity has no additional controls.
- Improved spacing when optional control groups are hidden.

### Updating

Existing cards and configurations continue to work without changes. Refresh your dashboard after updating.

Requires Home Assistant 2026.12.2 or newer.

[Documentation](https://github.com/thomasgregg/native-more-info-card#readme) · [Report an issue](https://github.com/thomasgregg/native-more-info-card/issues)

---

⭐ **Enjoying Native More Info Card?** Please [give it a star on GitHub](https://github.com/thomasgregg/native-more-info-card). It helps other Home Assistant users discover the project and is a great way to show your support.

## 0.3.0-beta.2

<!-- release-title: Preview native controls and explore Details in the editor -->

**Add card → By card** now shows a native preview when a suitable entity is available. In the editor you can expand or collapse **Details** and switch to read-only YAML without changing the saved default. Device controls remain disabled in previews.

Fans with no additional controls no longer show an empty option in the editor. The last visible control keeps Home Assistant's normal bottom padding whether the power button is shown or hidden.

Existing cards need no changes. To roll back, reinstall [v0.2.0](https://github.com/thomasgregg/native-more-info-card/releases/tag/v0.2.0) and refresh the frontend.

## 0.3.0-beta.1

<!-- release-title: Choose an entity or start with a card -->

Select an entity under **Add card → By entity** and look for **Native More Info Card** in the community suggestions. Selecting it adds the card for that exact entity.

Under **By card**, the editor starts with an available dimmable light, adjustable blind, thermostat or speed-controlled fan when possible. It prefers entities you have yet to use on this dashboard. You can still choose any domain.

Camera previews request one still image from Home Assistant. Assist shows the native chat in read-only mode. Please check both previews and the entity picker on your setup.

Existing cards need no changes. To roll back, reinstall [v0.2.0](https://github.com/thomasgregg/native-more-info-card/releases/tag/v0.2.0) and refresh the frontend. Select an entity before saving a new card.

If you like Native More Info Card, please [give it a star on GitHub](https://github.com/thomasgregg/native-more-info-card).

## 0.2.0

<!-- release-title: Entity details on your dashboard -->

Open **Details** below the controls to copy an entity ID, check when the state last changed, or inspect live attributes. Tap the **{}** button to switch to Home Assistant’s read-only YAML view.

![Shutter controls with Details collapsed and the expanded entity information](https://raw.githubusercontent.com/thomasgregg/native-more-info-card/v0.2.0/docs/images/shutter-details.png)

In the [visual editor](https://github.com/thomasgregg/native-more-info-card#configuration), choose **Collapsed** to open Details on demand or **Expanded** to show it when the card loads. For YAML, add `details: collapsed` or `details: expanded`. Each card opens independently.

**Hidden** remains the default. Existing cards keep their layout, and settings from the 0.2.0 betas carry over. No migration is required.

Requires Home Assistant 2026.12.2 or newer. Refresh the dashboard after updating. See the [configuration example](https://github.com/thomasgregg/native-more-info-card#entity-details) and [compatibility notes](https://github.com/thomasgregg/native-more-info-card#compatibility).

If you like Native More Info Card, please [give it a star on GitHub](https://github.com/thomasgregg/native-more-info-card). It helps other Home Assistant users find the card.

## 0.2.0-beta.3

<!-- release-title: Match the native gap above Entity -->

Opening **Details** now leaves the same space above **Entity** as Home Assistant’s own Details view. The side padding, collapsed header and controls are unchanged. Refresh the dashboard after updating.

## 0.2.0-beta.2

<!-- release-title: Simpler Details and cover settings -->

The Details dropdown now has three choices and no clear button. Select **Hidden** to restore the default. Hiding a cover’s action buttons no longer shows a warning in the editor.

Home Assistant still provides the Details layout and spacing. Existing card settings stay unchanged. Refresh the dashboard after updating.

## 0.2.0-beta.1

<!-- release-title: Native entity details on the dashboard -->

Select **Details** in the visual card editor to show Home Assistant’s entity ID, state, timestamps and attributes below the controls. Choose **Collapsed** to open them on demand or **Expanded** to show them immediately. Use the braces button to inspect the read-only YAML.

Existing cards keep their current layout. Details is hidden by default. The native Details view provides its own spacing, translations and theme. The card adds no CSS for this feature.

Requires Home Assistant 2026.12.2 or newer. To try the beta, enable pre-releases in Marketplace and refresh the frontend after updating.

## 0.1.0

<!-- release-title: First stable release -->

Native Home Assistant More Info controls, directly on your dashboard.

- **Universal entity support:** select any Home Assistant entity domain and let the native frontend choose the appropriate controls, state information and history.
- **Adaptive configuration:** the visual editor discovers recognized control groups from the selected entity, with independent visibility options and an optional custom name.
- **Native experience:** real animations, actions, dialogs, confirmation behavior, themes and translations; no recreated control UI.
- **Responsive dashboards:** intrinsic card height, Sections and Masonry support, and no card-level scrollbars.
- **Integrated navigation:** native child views open from the dashboard, with context-aware Back navigation and scoped Assist scrolling.
- **Frontend-only:** no integration installation, extra entities, polling or telemetry.
- **Quality and maintenance:** automated Chromium, Firefox and WebKit validation, native rendering parity across 55 domains, representative command tests and recurring Home Assistant compatibility checks.

Requires Home Assistant 2026.12.2 or newer. Install via Marketplace as a custom repository, or use the standalone JavaScript release asset.

See the [README](https://github.com/thomasgregg/native-more-info-card#readme) for installation, configuration, architecture and compatibility.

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
