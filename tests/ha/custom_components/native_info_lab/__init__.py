"""Isolated test fixtures for native domains not present in the HA demo."""
from base64 import b64decode
from datetime import timedelta

from homeassistant.components.configurator import async_request_config
from homeassistant.components.image import ImageEntity
from homeassistant.components.image.const import DATA_COMPONENT as IMAGE_COMPONENT
from homeassistant.components.timer_list import InMemoryTimerListEntity
from homeassistant.components.timer_list.const import DATA_COMPONENT as TIMER_COMPONENT
from homeassistant.util import dt

# One valid tiny PNG, no external traffic or hardware.
PNG = b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=")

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


async def async_setup(hass, config):
    """Use actual HA entity implementations, services and subscriptions."""
    await hass.data[IMAGE_COMPONENT].async_add_entities([LabImage(hass)])
    timers = LabTimers()
    await hass.data[TIMER_COMPONENT].async_add_entities([timers])
    await timers.async_create_timer(name="Audit countdown", duration=timedelta(minutes=30))
    async_request_config(
        hass, "Audit Configurator", description="Isolated test form",
        submit_caption="Submit", fields=[{"id": "test", "name": "Test field", "type": "text"}],
    )
    return True
