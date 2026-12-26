"""Isolated test fixtures for native domains not present in the HA demo."""
from base64 import b64decode
from datetime import timedelta

from homeassistant.components.ai_task.const import DATA_COMPONENT as AI_COMPONENT
from homeassistant.components.ai_task.entity import AITaskEntity
from homeassistant.components.assist_satellite.const import DATA_COMPONENT as SATELLITE_COMPONENT
from homeassistant.components.assist_satellite.entity import (
    AssistSatelliteConfiguration,
    AssistSatelliteEntity,
)
from homeassistant.components.configurator import async_request_config
from homeassistant.components.image import ImageEntity
from homeassistant.components.image.const import DATA_COMPONENT as IMAGE_COMPONENT
from homeassistant.components.infrared.const import DATA_COMPONENT as IR_COMPONENT
from homeassistant.components.infrared.entity import InfraredReceiverEntity
from homeassistant.components.media_player import BrowseError, BrowseMedia, MediaPlayerEntity
from homeassistant.components.media_player.const import (
    DATA_COMPONENT as MEDIA_COMPONENT,
    MediaPlayerEntityFeature,
    MediaPlayerState,
)
from homeassistant.components.radio_frequency.const import DATA_COMPONENT as RF_COMPONENT
from homeassistant.components.radio_frequency.entity import RadioFrequencyReceiverEntity
from homeassistant.components.tag import async_scan_tag
from homeassistant.components.timer_list import InMemoryTimerListEntity
from homeassistant.components.timer_list.const import DATA_COMPONENT as TIMER_COMPONENT
from homeassistant.components.todo.const import DATA_COMPONENT as TODO_COMPONENT, TodoItemStatus
from homeassistant.components.todo.entity import TodoItem, TodoListEntity
from homeassistant.components.wake_word import DATA_COMPONENT as WAKE_COMPONENT
from homeassistant.components.wake_word.entity import WakeWordDetectionEntity
from homeassistant.util import dt

# One valid tiny PNG, no external traffic or hardware.
PNG = b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=")

class KitchenSpeaker(MediaPlayerEntity):
    """Simulated music library for documentation captures."""
    _attr_name = "Kitchen speaker"
    _attr_unique_id = "kitchen_speaker"
    _attr_should_poll = False
    _attr_supported_features = MediaPlayerEntityFeature.BROWSE_MEDIA | MediaPlayerEntityFeature.PLAY_MEDIA
    _attr_state = MediaPlayerState.IDLE
    _attr_icon = "mdi:speaker"

    async def async_browse_media(self, media_content_type=None, media_content_id=None):
        def cover(i):
            return f"/local/{i}.jpg"

        def item(name, key, kind, picture=None, children=None, child_type=None):
            return BrowseMedia(
                title=name, media_class=kind, media_content_type=kind, media_content_id=key,
                can_play=kind in ("playlist", "track"), can_expand=kind != "track",
                children=children, children_media_class=child_type, thumbnail=picture,
            )

        playlists = [("Acoustic Mornings",8),("Coastal Drive",6),("Sunday Brunch",11),("After Midnight",13)]
        if media_content_id in (None, "", "root", "playlists"):
            return item("Playlists", "playlists", "directory", children=[
                item(name, f"mix{i}", "playlist", cover(i)) for name,i in playlists
            ], child_type="playlist")
        name, picture = next(((name, cover(i)) for name,i in playlists if f"mix{i}" == media_content_id), ("Acoustic Mornings", None))
        songs = ["First Light", "Pine & Cedar", "Morning Ferry", "The Long Way Home", "Window Seat"]
        if media_content_id=="mini":
            songs=songs[:3]
            picture=cover(8)
        return item(name, media_content_id, "playlist", picture, [
            item(title, f"track{i}", "track", cover(i)) for i,title in enumerate(songs)
        ], "track")


class LabPlayer(MediaPlayerEntity):
    """Silent, deterministic library for the real frontend picker."""
    _attr_name = "Bookmark Lab"
    _attr_unique_id = "bookmark_lab"
    _attr_should_poll = False
    _attr_supported_features = MediaPlayerEntityFeature.BROWSE_MEDIA | MediaPlayerEntityFeature.PLAY_MEDIA
    _attr_state = MediaPlayerState.IDLE

    async def async_browse_media(self, media_content_type=None, media_content_id=None):
        def folder(title, kind, key, children=None):
            return BrowseMedia(
                media_class="directory", media_content_type=kind, media_content_id=key,
                title=title, can_play=False, can_expand=True, children=children,
                children_media_class="track" if kind == "current" else "directory",
            )

        if media_content_id == "deleted":
            raise BrowseError("The saved folder has been removed")
        if media_content_type == "current" and media_content_id == "":
            return folder("Current playlists", "current", "", [
                BrowseMedia(media_class="track", media_content_type="music", media_content_id="0",
                            title="Morning train", can_play=True, can_expand=False)
            ])
        if media_content_id == "tracks":
            return folder("Tracks", "track", "tracks", [])
        if media_content_id == "shelf":
            return folder("My folders", "directory", "shelf", [
                folder("Current playlists", "current", "")
            ])
        return folder("Library", "directory", "root", [
            folder("My folders", "directory", "shelf"),
            folder("Tracks", "music", "tracks"),
        ])


class LabOfflinePlayer(LabPlayer):
    """The playback device is offline but the library is served independently."""
    _attr_name = "Offline Library Lab"
    _attr_unique_id = "offline_library_lab"
    _attr_available = False


class LabImage(ImageEntity):
    _attr_name = "Audit Image"
    _attr_unique_id = "audit_image"
    _attr_content_type = "image/png"

    def __init__(self, hass):
        super().__init__(hass)
        self._attr_image_last_updated = dt.utcnow()

    async def async_image(self):
        return PNG


class LabTimers(InMemoryTimerListEntity):
    _attr_name = "Audit Timer List"
    _attr_unique_id = "audit_timer_list"


class LabTask(AITaskEntity):
    _attr_name = "Audit Task"
    _attr_unique_id = "audit_task"


class LabSatellite(AssistSatelliteEntity):
    _attr_name = "Audit Satellite"
    _attr_unique_id = "audit_satellite"

    def __init__(self):
        self.config = AssistSatelliteConfiguration(
            available_wake_words=[], active_wake_words=[], max_active_wake_words=0
        )

    def async_get_configuration(self):
        return self.config

    async def async_set_configuration(self, config):
        self.config = config

    def on_pipeline_event(self, event):
        raise AssertionError("Rendering must not start a voice pipeline")


class LabInfrared(InfraredReceiverEntity):
    _attr_name = "Audit Infrared"
    _attr_unique_id = "audit_infrared"


class LabRadio(RadioFrequencyReceiverEntity):
    _attr_name = "Audit Radio"
    _attr_unique_id = "audit_radio"

    @property
    def supported_frequency_ranges(self):
        return [(433_050_000, 434_790_000)]


class LabTodo(TodoListEntity):
    _attr_name = "Audit Tasks"
    _attr_unique_id = "audit_tasks"
    _attr_should_poll = False

    def __init__(self):
        self._attr_todo_items = [
            TodoItem(uid="first", summary="Check dashboard", status=TodoItemStatus.NEEDS_ACTION)
        ]


class LabWakeWord(WakeWordDetectionEntity):
    _attr_name = "Audit Wake Word"
    _attr_unique_id = "audit_wake_word"

    async def get_supported_wake_words(self):
        return []

    async def _async_process_audio_stream(self, stream, wake_word_id):
        raise AssertionError("Rendering must not start audio processing")


async def async_setup(hass, config):
    """Use actual HA entity implementations, services and subscriptions."""
    if hass.config.path().rstrip("/").endswith("/functional"):
        await hass.data[MEDIA_COMPONENT].async_add_entities([KitchenSpeaker(), LabPlayer(), LabOfflinePlayer()])
    await async_scan_tag(hass, "audit_tag", None)
    # Use local state fixtures for the hardware hub and external task account.
    hass.states.async_set("homematic.audit_hub", "0", {"friendly_name": "Audit hub"})
    hass.states.async_set("remember_the_milk.audit_account", "ok", {"friendly_name": "Audit tasks"})
    hass.states.async_set("sensor.audit_moisture", "55", {"unit_of_measurement": "%"})
    await hass.data[IMAGE_COMPONENT].async_add_entities([LabImage(hass)])
    timers = LabTimers()
    await hass.data[TIMER_COMPONENT].async_add_entities([timers])
    await timers.async_create_timer(name="Audit countdown", duration=timedelta(minutes=30))
    # Real HA state and registry handling, without hardware or cloud providers.
    for component, entity in (
        (AI_COMPONENT, LabTask()),
        (SATELLITE_COMPONENT, LabSatellite()),
        (IR_COMPONENT, LabInfrared()),
        (RF_COMPONENT, LabRadio()),
        (TODO_COMPONENT, LabTodo()),
        (WAKE_COMPONENT, LabWakeWord()),
    ):
        await hass.data[component].async_add_entities([entity])
    async_request_config(
        hass, "Audit Configurator", description="Isolated test form",
        submit_caption="Submit", fields=[{"id": "test", "name": "Test field", "type": "text"}],
    )
    return True
