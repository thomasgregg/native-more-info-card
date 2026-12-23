# Which view should I choose?

Select **More Info** to keep an entity’s usual controls. Choose another **View** when you want one screen to fill the card. For example, a card can show the current state and controls, a second card can show recent changes, and a third can show live attributes. They can all use the same entity ID.

[View names and YAML](../README.md#choose-a-view) · [Domain guide](#find-your-domain) · [Other native dialogs](#other-native-dialogs) · [Test coverage](#test-coverage)

## Views shared across domains

| I want to… | Choose | Availability |
| --- | --- | --- |
| Use the entity’s controls and see its current state | More Info | All domains. Home Assistant chooses the controls for this entity. |
| Inspect the entity ID, state, timestamps and attributes | Details | All domains. For read-only YAML, expand the Details row in More Info. |
| See what changed and when | History & activity | Home Assistant needs history or activity data. Cameras and configurators have neither section here. Numeric sensors and counters can have a graph without an activity list. |
| Find devices, automations or scripts connected to an entity | Related | Administrators. Results depend on the relationships Home Assistant knows about. |
| See where I can add an entity | Add to | Administrators and clients that provide their own Add to actions. |
| Manage exposure and aliases | Voice assistants | Administrators with a registered entity. Changes affect the entity beyond this card. |

Two additional choices depend on a capability reported by the entity. [Browse media](../README.md#browse-and-play-media) requires a player that supports browsing. [Clean areas](../README.md#choose-rooms-to-clean) requires a vacuum that supports area cleaning. The brand or entity name alone cannot tell you whether either option is available.

## Find your domain

The table covers **67 domains**. Custom integrations can supply other domains too. The middle column gives a starting point for the dashboard. The last column explains where to find a related action or what further information Home Assistant needs. The links on domain names open the relevant Home Assistant source.

### A to C

| Domain | Dashboard starting point | Related controls and actions |
| --- | --- | --- |
| [`ai_task`](https://github.com/home-assistant/core/blob/88cf139e2cae5a6b00e7c4ee747b0cf28178b572/homeassistant/components/ai_task/__init__.py) | Details for task state and attributes | Running a prompt requires an action with inputs. The entity state does not contain a full conversation. |
| [`air_quality`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/ha-more-info-info.ts) | History & activity for recorded readings | Use Details to check which measurements the integration exposes. |
| [`alarm_control_panel`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-alarm_control_panel.ts) | More Info for the available arming modes | Choose the operation first. Home Assistant requests a code when the panel requires it. |
| [`alert`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/state-summary/state-card-alert.ts) | More Info for the current alert state | Use History & activity to review when the alert changed. |
| [`assist_satellite`](https://github.com/home-assistant/core/blob/88cf139e2cae5a6b00e7c4ee747b0cf28178b572/homeassistant/components/assist_satellite/__init__.py) | Details for the satellite’s state | An announcement needs a destination and message. Use Home Assistant’s announcement action. |
| [`automation`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-automation.ts) | More Info for the last trigger and available actions | Activity entries can lead to the cause of a run. Open the automation for stored traces. |
| [`binary_sensor`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/panels/logbook/dialog-logbook-detail.ts) | History & activity for a timeline of state changes | Select a recorded event to inspect its cause when available. |
| [`button`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/state-summary/state-card-button.ts) | More Info to press the button | A press runs the action. Use History & activity to review recorded presses. |
| [`calendar`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-calendar.ts) | More Info for the upcoming week | Select an event to see its details. The calendar panel offers other layouts. |
| [`camera`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-camera.ts) | More Info for the live player | Stream diagnostics need an active player. Recording libraries depend on the camera integration. |
| [`climate`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-climate.ts) | More Info for targets and operating modes | Temperature, humidity, fan, swing and preset controls depend on the device. |
| [`configurator`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-configurator.ts) | More Info for an active setup request | The integration supplies the fields and processes the response. |
| [`conversation`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-conversation.ts) | More Info for Assist chat | The current session supplies the messages and any response details. |
| [`counter`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-counter.ts) | More Info to increment, decrement or reset | Choose History & activity for a recorded value graph. |
| [`cover`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-cover.ts) | More Info for position, tilt and commands | Switch between position and tilt inside the control when both are available. |

### D to I

| Domain | Dashboard starting point | Related controls and actions |
| --- | --- | --- |
| [`date`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-date.ts) | More Info for date entry | The calendar picker returns the selected day to the date field. |
| [`datetime`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-datetime.ts) | More Info for date and time entry | The date picker edits the date portion of the value. |
| [`device_tracker`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/panels/lovelace/cards/hui-map-card.ts) | History & activity for recorded arrivals and departures | Use Details for location attributes. Use a Map card to plot multiple entities. |
| [`event`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/state-summary/state-card-event.ts) | More Info for the latest event type | Select a recorded occurrence in Activity to inspect its context. |
| [`fan`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-fan.ts) | More Info for speed, direction and oscillation | Presets appear when the device supplies them. |
| [`geo_location`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/panels/lovelace/cards/hui-map-card.ts) | Details for a location event’s attributes | A Map card can show multiple location events together. |
| [`group`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-group.ts) | More Info for shared controls and members | Select a member to open its own More Info. Use its entity ID for a separate card. |
| [`homematic`](https://github.com/home-assistant/core/blob/88cf139e2cae5a6b00e7c4ee747b0cf28178b572/homeassistant/components/homematic/entity.py) | More Info for the hub’s service message count | Details lists the system variables reported by the hub. |
| [`humidifier`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-humidifier.ts) | More Info for target humidity and modes | Available modes depend on the device. |
| [`image`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-image.ts) | More Info for the current image | An archive needs a media source or integration that supplies previous images. |
| [`image_processing`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/ha-more-info-info.ts) | Details for the latest result and attributes | Detection images and past results depend on the integration. |
| [`infrared`](https://github.com/home-assistant/core/blob/88cf139e2cae5a6b00e7c4ee747b0cf28178b572/homeassistant/components/infrared/__init__.py) | Details for the entity’s reported state | Learned codes and commands depend on the integration. |
| [`input_boolean`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-input_boolean.ts) | More Info for the toggle | Use History & activity to review changes. |
| [`input_button`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/state-summary/state-card-input_button.ts) | More Info to trigger the helper | Use History & activity for recorded presses. |
| [`input_datetime`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-input_datetime.ts) | More Info for the configured date or time fields | Only helpers with a date offer a calendar picker. |
| [`input_number`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/state-summary/state-card-input_number.ts) | More Info for the slider or numeric field | Set the range, step and display mode in the helper settings. |
| [`input_select`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/state-summary/state-card-input_select.ts) | More Info for its list of choices | Edit the available choices in the helper settings. |
| [`input_text`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/state-summary/state-card-input_text.ts) | More Info for text entry | Home Assistant handles field validation and masking. |

### J to R

| Domain | Dashboard starting point | Related controls and actions |
| --- | --- | --- |
| [`lawn_mower`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-lawn_mower.ts) | More Info for status and mowing commands | Start, pause, stop and dock depend on the mower. |
| [`light`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-light.ts) | More Info for brightness, color and color temperature | Change modes within the control. Edit favorite colors through Home Assistant’s picker. |
| [`lock`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-lock.ts) | More Info to lock, unlock or open a supported door | Home Assistant can prompt for a code after an operation is selected. |
| [`media_player`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-media_player.ts) | Browse media for the library, More Info for playback | Source selection and speaker grouping depend on the player. Grouping opens a separate dialog. |
| [`notify`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/ha-more-info-info.ts) | Details for the notification entity’s state | Sending a message requires an action with message content. |
| [`number`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/state-summary/state-card-number.ts) | More Info for a numeric control | Use History & activity to review recorded values. |
| [`person`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-person.ts) | More Info for location when known | Creating a zone starts from a location and opens a configuration flow. |
| [`plant`](https://github.com/home-assistant/core/blob/88cf139e2cae5a6b00e7c4ee747b0cf28178b572/homeassistant/components/plant/entity.py) | Details for the plant’s readings | Use History & activity on an individual sensor to follow moisture or temperature. |
| [`radio_frequency`](https://github.com/home-assistant/core/blob/88cf139e2cae5a6b00e7c4ee747b0cf28178b572/homeassistant/components/radio_frequency/__init__.py) | Details for the entity’s state | Signal capture and learned commands depend on the integration. |
| [`remember_the_milk`](https://github.com/home-assistant/core/blob/88cf139e2cae5a6b00e7c4ee747b0cf28178b572/homeassistant/components/remember_the_milk/entity.py) | More Info for the account status | Select the corresponding `todo` entity for a task list. |
| [`remote`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-remote.ts) | More Info for the available activities | The integration determines which activities and commands are available. |

### S to Z

| Domain | Dashboard starting point | Related controls and actions |
| --- | --- | --- |
| [`scene`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/more-info-content.ts) | More Info to activate the scene | Open a member to see its controls. Edit the scene in Home Assistant. |
| [`schedule`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/panels/config/helpers/forms/ha-schedule-form.ts) | More Info for the active or inactive state | Edit weekly time blocks in the schedule helper settings. |
| [`script`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-script.ts) | More Info for the run form | Media, date, location and target pickers return values to fields in that form. |
| [`select`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/state-summary/state-card-select.ts) | More Info for the available options | The integration supplies the choices and receives the selection. |
| [`sensor`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/ha-more-info-history.ts) | History & activity for recorded values | Numeric sensors generally show a graph. Use Details to inspect attributes. |
| [`siren`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-siren.ts) | More Info for on and off | Advanced controls open a separate dialog for supported tone, volume and duration settings. |
| [`stt`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/ha-more-info-info.ts) | Details for the speech recognition provider | Recording and transcription belong to an Assist session. |
| [`sun`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-sun.ts) | More Info for upcoming sunrise and sunset | Use Details for the other solar attributes Home Assistant exposes. |
| [`switch`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-switch.ts) | More Info for power control | Use History & activity for recorded transitions. |
| [`tag`](https://github.com/home-assistant/core/blob/88cf139e2cae5a6b00e7c4ee747b0cf28178b572/homeassistant/components/tag/entity.py) | More Info for the last scan | Use History & activity to look up earlier scans. |
| [`text`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/state-summary/state-card-text.ts) | More Info for a text field | The integration defines input limits and whether text is masked. |
| [`time`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-time.ts) | More Info for time entry | Home Assistant’s time field handles the selected value. |
| [`timer`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-timer.ts) | More Info for the countdown, duration and commands | Choose saved durations in the native control when available. |
| [`timer_list`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-timer_list.ts) | More Info for the list of active timers | Creating a named timer opens a separate form on supported entities. |
| [`todo`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/panels/lovelace/cards/hui-todo-list-card.ts) | Details for the list entity’s state and attributes | Use Home Assistant’s To-do list card to add, edit and complete items. |
| [`tts`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/components/media-player/ha-browse-media-tts.ts) | Details for the speech provider | To speak a message, choose a destination player and a supported speech source in its media browser. |
| [`update`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-update.ts) | More Info for release notes and update actions | Logs and diagnostics depend on the integration and the update result. |
| [`vacuum`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-vacuum.ts) | Clean areas for mapped rooms, More Info for vacuum commands | An administrator can map vacuum segments to Home Assistant areas in the native setup screen. |
| [`valve`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-valve.ts) | More Info for position or open and close commands | Position controls and favorites depend on the valve. |
| [`wake_word`](https://github.com/home-assistant/core/blob/88cf139e2cae5a6b00e7c4ee747b0cf28178b572/homeassistant/components/wake_word/__init__.py) | Details for the wake word provider | Choose wake words in the voice pipeline configuration. |
| [`water_heater`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-water_heater.ts) | More Info for target temperature and operation | The heater determines which modes and away settings are available. |
| [`weather`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/controls/more-info-weather.ts) | More Info for conditions and forecasts | Select a forecast interval inside the control when the provider offers several. |
| [`zone`](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/panels/lovelace/cards/hui-map-card.ts) | More Info for the current count | Use Details to inspect available attributes or a Map card for the zone boundary. |

## Other native dialogs

A screen you can reach from More Info may need a selected record, a pending action or a form that receives the result. The following screens are available through Home Assistant where supported. They have no standalone `view` value in the card.

| Screen | What Home Assistant needs |
| --- | --- |
| [Speaker grouping](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/components/media-player/dialog-join-media-players.ts) | A source player, compatible targets and a choice to join or leave. |
| [Advanced siren controls](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/components/siren/ha-more-info-siren-advanced-controls.ts) | Supported tone, volume and duration options, followed by an explicit command. |
| [New timer](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/components/timer-list/dialog-timer-list-create.ts) | A timer list, duration and optional name, followed by confirmation. |
| [Vacuum room mapping](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/more-info/components/vacuum/ha-more-info-view-vacuum-segment-mapping.ts) and [entity settings](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/panels/config/entities/entity-registry-settings-editor.ts) | An editor that can save or discard changes. |
| [Calendar event](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/panels/calendar/dialog-calendar-event-detail.ts) and [activity entry](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/panels/logbook/dialog-logbook-detail.ts) | A specific event or record. An entity ID alone does not select one. |
| [Alarm or lock code](https://github.com/home-assistant/frontend/blob/fdda759a62a4231de9ece48ba06c7b2d26546ecc/src/dialogs/enter-code/show-enter-code-dialog.ts) | An operation to authorize and a caller to receive the result. |

## Test coverage

The [automated comparison](domain-audit.md) opens More Info for one simulated entity in **every domain listed above**. It compares the card with the native dialog, checks two widths and opens the other shared views available to the lab administrator. Separate tests cover Browse media, Clean areas and selected device commands. A rendering check cannot establish how every physical device will respond.

The [view registry](../src/native-views.ts) defines the card’s selectable views. The [architecture guide](architecture.md#selecting-a-primary-view) explains how the editor and dashboard check availability. Specific devices, permissions and data still determine what appears for a given entity.
