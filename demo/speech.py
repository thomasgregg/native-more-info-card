import json, numpy as np, soundfile as sf
from pathlib import Path
try:
    from piper_tts import PiperVoice, SynthesisConfig
except ImportError:
    from piper import PiperVoice, SynthesisConfig

model = PiperVoice.load("de_DE-thorsten-high.onnx")
rate=model.config.sample_rate
phrases=json.loads(Path("demo/de.json").read_text())
pronunciation={"Hi Simon":"Hai Simon","Home Assistant":"[[hˈoːm ɐsˈɪstənt]]","Dashboard":"Däschbord","YAML":"Jämmel","Native More Info Card":"[[nˈeɪtɪv mˈoːɐ ˈɪnfoː kˈaːɐt]]","Marketplace":"[[mˈaːɐkɪtplˌeɪs]]","Reddit":"[[ɹˈɛdɪt]]","Schiebetor":"Schiebe-Tor","Medienbrowser":"Medienbrauser"}
output=[]
def render(text, speed):
    cfg=SynthesisConfig(length_scale=speed,noise_scale=.68,noise_w_scale=.83)
    parts=[]
    for chunk in model.synthesize(text,syn_config=cfg):
        a=chunk.audio_int16_array.astype(np.float32)/32768
        idx=np.where(abs(a)>.007)[0]
        if len(idx):
            a=a[max(0,idx[0]-int(.05*rate)):idx[-1]+int(.10*rate)]
        if len(parts): parts.append(np.zeros(int(.14*rate)))
        parts.append(a)
    return np.concatenate(parts)
for i,(start,end,text) in enumerate(phrases):
    for word,pron in pronunciation.items(): text=text.replace(word,pron)
    speed=1.07
    a=render(text,speed)
    target=end-start
    if len(a)/rate>target*1.04 or len(a)/rate<target*.75:
        speed=np.clip(speed*target*rate/len(a),.87,1.16)
        a=render(text,speed)
    print("CUE",i,rate,len(a),round(len(a)/rate,3),target)
    output.append(a)
sf.write("narration.flac",np.concatenate(output),rate)
