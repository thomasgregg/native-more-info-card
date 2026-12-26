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
for i,(sky,light,hill,water) in enumerate([("f9c891","fff6ba","467780","185674"),("fa9d91","ffe595","98435a","412a52"),("9bcfc6","ffedb9","23878d","154564"),("f6ce85","ffffcb","668f63","295554"),("b9a5dc","ffc88d","665497","302c60"),("7fb0e8","e4f6ff","486da2","183456"),("f6cead","fff1b9","a35a4d","663b52"),("9ab7d2","f6c6d6","575b8b","222d56"),("123651","f9d793","24536a","0b243e")]):
    x=[64,38,77,32,63,38,44,74,31][i]
    (lab/f"www/p{i}.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="300" height="300"><path fill="#{sky}" d="M0 0h100v100H0z"/><circle fill="#{light}" cx="{x}" cy="34" r="19"/><path fill="#{hill}" d="M0 36Q30 44 43 57T100 42V100H0"/><path fill="#{water}" d="M0 70Q30 59 51 64T100 58V100H0"/><path stroke="#{sky}" stroke-width="2" d="M{x-13} 71h23m-17 5h16m-14 5h9"/></svg>')

Path("tests/ha/custom_components/native_info_lab/__init__.py").write_text(f.read_text())

import cairosvg
for path in (lab/"www").glob("p*.svg"):
    cairosvg.svg2png(url=str(path),write_to=str(path.with_suffix(".png")),output_width=640,output_height=640)
