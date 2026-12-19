"""Local test fixture: no physical network interfaces or discovery."""
import ifaddr
import runpy
ifaddr.get_adapters = lambda: [ifaddr.Adapter('lo','lo',[ifaddr.IP('127.0.0.1',8,'lo')], index=1)]
from homeassistant.components.network import util
util.async_get_source_ip = lambda _target: "127.0.0.1"
runpy.run_module("homeassistant", run_name="__main__")
