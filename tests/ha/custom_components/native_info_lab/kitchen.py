"""Silent player for the isolated Music dashboard test."""
from homeassistant.components.media_player import BrowseMedia, MediaPlayerEntity
from homeassistant.components.media_player.const import (
    MediaPlayerEntityFeature as F, MediaPlayerState as State,
)
from homeassistant.util import dt

TITLES = ["First Light", "Pine & Cedar", "Morning Ferry", "The Long Way Home",
          "Window Seat", "Low Tide", "Coastal Path", "Out Past the Dunes",
          "Salt Air", "September Sky", "Driftwood", "Sunday Papers",
          "Paper Lanterns", "Before the Rain", "Cloudbreak", "Afterglow"]
FOLDERS = ["Acoustic mornings", "Weekend drive", "Evening session"]


class Kitchen(MediaPlayerEntity):
    _attr_name = "Kitchen Speaker"
    _attr_unique_id = "music_view_kitchen"
    _attr_should_poll = False
    _attr_supported_features = (F.PLAY | F.PAUSE | F.PLAY_MEDIA | F.BROWSE_MEDIA
                                | F.NEXT_TRACK | F.PREVIOUS_TRACK | F.VOLUME_SET
                                | F.SEEK | F.VOLUME_MUTE)
    _attr_media_content_type = "music"
    _attr_media_artist = "Harbour North"
    _attr_media_title = TITLES[0]
    _attr_media_content_id = "0"
    _attr_media_duration = 243
    _attr_media_position = 0
    _attr_volume_level = 0.38
    _attr_is_volume_muted = False
    _attr_state = State.PAUSED
    _attr_media_image_url = "/local/harbour.svg"
    _attr_media_image_remotely_accessible = True

    @property
    def media_image_local(self):
        return self.media_image_url

    async def async_browse_media(self, media_content_type=None, media_content_id=None):
        def folder(name, children=None):
            return BrowseMedia(media_class="directory", media_content_type="directory",
                media_content_id=name, title=name, can_play=False, can_expand=True,
                children_media_class="track" if name in FOLDERS else "directory",
                children=children)
        if media_content_id not in FOLDERS:
            return folder("Library", [folder(name) for name in FOLDERS])
        offset = 5 * FOLDERS.index(media_content_id)
        return folder(media_content_id, [
            BrowseMedia(media_class="track", media_content_type="music",
                        media_content_id=str(i), title=TITLES[i], can_play=True,
                        can_expand=False, thumbnail="/local/harbour.svg")
            for i in [*range(offset, len(TITLES)), *range(offset)]])

    async def async_play_media(self, media_type, media_id, **kwargs):
        self._attr_media_content_id = media_id
        self._attr_media_title = TITLES[int(media_id)]
        self._attr_media_position = 0
        await self.async_media_play()

    async def async_media_play(self):
        self._attr_state = State.PLAYING
        self._attr_media_position_updated_at = dt.utcnow()
        self.async_write_ha_state()

    async def async_media_pause(self):
        self._attr_state = State.PAUSED
        self.async_write_ha_state()

    async def async_media_seek(self, position):
        self._attr_media_position = int(position)
        self._attr_media_position_updated_at = dt.utcnow()
        self.async_write_ha_state()

    async def async_media_next_track(self):
        await self.async_play_media("music", str((int(self.media_content_id)+1)%len(TITLES)))

    async def async_media_previous_track(self):
        await self.async_play_media("music", str((int(self.media_content_id)-1)%len(TITLES)))

    async def async_set_volume_level(self, volume):
        self._attr_volume_level = volume
        self.async_write_ha_state()

    async def async_mute_volume(self, mute):
        self._attr_is_volume_muted = mute
        self.async_write_ha_state()
