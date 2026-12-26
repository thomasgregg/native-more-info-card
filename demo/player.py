    _attr_name = "Wohnzimmer"
    _attr_unique_id = "show_speaker"
    _attr_should_poll = False
    _attr_supported_features = (MediaPlayerEntityFeature.BROWSE_MEDIA | MediaPlayerEntityFeature.PLAY_MEDIA | MediaPlayerEntityFeature.PAUSE | MediaPlayerEntityFeature.PLAY | MediaPlayerEntityFeature.VOLUME_SET)
    _attr_state = MediaPlayerState.PAUSED
    _attr_volume_level = 0.32
    _attr_media_title = "Am Steg"
    _attr_media_artist = "Sommer am See"
    _attr_media_duration = 226
    _attr_media_position = 41
    _attr_media_content_type = "music"
    async def async_get_media_image(self):
        from pathlib import Path
        path = Path(self.hass.config.path("www", f"p{self.titles.index(self._attr_media_title)}.jpg"))
        return await self.hass.async_add_executor_job(path.read_bytes), "image/jpeg"
    @property
    def media_image_url(self):
        return f"/local/p{self.titles.index(self._attr_media_title)}.jpg"
    titles = ["Am Steg", "Morgenrot", "Fensterplatz", "Unter den Linden", "Letzte Fähre", "Blaues Licht", "Abendwind", "Fernweh", "Nachts am Ufer"]
    async def async_play_media(self, media_type, media_id, **kwargs):
        self._attr_media_title = self.titles[int(media_id)]
        self._attr_media_position = 0
        self._attr_media_position_updated_at = dt.utcnow()
        self._attr_state = MediaPlayerState.PLAYING
        self.async_write_ha_state()
    async def async_media_pause(self):
        self._attr_state = MediaPlayerState.PAUSED
        self.async_write_ha_state()
    async def async_media_play(self):
        self._attr_state = MediaPlayerState.PLAYING
        self.async_write_ha_state()
    async def async_set_volume_level(self, volume):
        self._attr_volume_level = volume
        self.async_write_ha_state()
    async def async_browse_media(self, media_content_type=None, media_content_id=None):
        return BrowseMedia(media_class="playlist", media_content_type="playlist", media_content_id="see",
            title="Sommer am See", can_play=False, can_expand=True, children_media_class="track",
            children=[BrowseMedia(media_class="track", media_content_type="music", media_content_id=str(i),
                        title=name, thumbnail=f"/local/p{i}.jpg", can_play=True, can_expand=False) for i,name in enumerate(self.titles)])
