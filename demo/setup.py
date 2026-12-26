from pathlib import Path
lab = Path(".ha-test/functional")
f = lab/"configuration.yaml"
f.write_text(f.read_text().replace("Lab Gate","Schiebetor").replace("Lab Shutter","Rollladen").replace("initial: 25","initial: 0").replace("Native Info Test Lab","Zuhause").replace("Native Info Lab","Demo"))
f = lab/"custom_components/native_info_lab/__init__.py"
s=f.read_text()
a=s.index("    _attr_name",s.index("class LabPlayer"))
b=s.index("class LabOfflinePlayer")
s=s.replace('if hass.config.path().rstrip("/").endswith("/functional"):', 'if True:')
f.write_text(s[:a]+Path("demo/player.py").read_text()+"\n\n"+s[b:])
Path("tests/ha/custom_components/native_info_lab/__init__.py").write_text(f.read_text())
