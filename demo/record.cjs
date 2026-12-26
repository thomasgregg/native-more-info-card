const {chromium, request}=require("playwright"), fs=require("fs"),{spawn}=require("child_process")
const origin="http://127.0.0.1:8127",clientId=origin+"/"
async function main(){
const browser=await chromium.launch({headless:false,args:["--kiosk","--no-first-run","--disable-infobars","--window-position=0,0","--window-size=1440,897","--force-device-scale-factor=1.33333333","--disable-session-crashed-bubble","--disable-features=Translate"]})
const p=await browser.newPage({viewport:null,locale:"de-DE",timezoneId:"Europe/Berlin"})
p.setDefaultTimeout(5000)
const q=await request.newContext()
const wait=t=>new Promise(r=>setTimeout(r,t)), loc=s=>p.locator(s), shot=async n=>{await wait(850);await p.screenshot({path:"capture/"+n+".png"});fs.writeFileSync("capture/"+n+".txt",await loc("body").ariaSnapshot())}
try{
const user=await q.post(origin+"/api/onboarding/users",{data:{name:"Thomas",username:"demo_show",password:require("crypto").randomUUID(),client_id:clientId,language:"en"}})
const data=await (await q.post(origin+"/auth/token",{form:{grant_type:"authorization_code",code:(await user.json()).auth_code,client_id:clientId}})).json()
await p.addInitScript(tokens=>{localStorage.setItem("hassTokens",JSON.stringify(tokens));localStorage.setItem("dockedSidebar",JSON.stringify("always_hidden"))},{...data,hassUrl:origin,clientId,expires:Date.now()+data.expires_in*1000})
await p.goto(origin+"/native-info-lab/lab")
const cards=loc("native-more-info-card"), first=cards.first()
await first.waitFor({timeout:30000}); await wait(3400)
const ok=p.getByRole("button",{name:/^(Confirm|Bestätigen)$/})
if(await ok.first().isVisible())await ok.first().click()
const hass=async fn=>first.evaluate(fn)
const [light,heat,found]=await hass(e=>{
const s=Object.values(e.hass.states)
return [s.find(v=>v.entity_id.startsWith("light.")&&v.attributes.color_mode==="color_temp"&&v.state==="on")?.entity_id,s.find(v=>v.entity_id.startsWith("climate.")&&v.state==="heat")?.entity_id,s.find(v=>v.attributes.media_title==="Am Steg")?.entity_id]
})
console.log(await hass(e=>Object.values(e.hass.states).filter(x=>/^(media_player|cover)\./.test(x.entity_id)).map(x=>[x.entity_id,x.attributes.media_title,x.state])))
const player=found||"media_player.wohnzimmer"
const gate="cover.schiebetor",blind="cover.rollladen"
const tile=(entity,name,icon)=>({entity,type:"tile",name,icon,tap_action:{action:"more-info"},grid_options:{columns:12,rows:1}})
const card=(entity,x={})=>({type:"custom:native-more-info-card",entity,show_state:false,...x})
const sec=(...cards)=>({type:"grid",cards})
const head=(heading,icon)=>({type:"heading",heading,icon})
// The opener contains only standard HA tiles. All state fixtures stay on the loopback simulator.
const fake = [
  ["binary_sensor.haustuer","off","door"], ["binary_sensor.bewegung","off","motion"],
  ["light.hof","off"], ["light.sofa","on",null,null,{brightness:115,color_mode:"brightness",supported_color_modes:["brightness"]}],
  ["light.leselampe","off"], ["light.kueche","on",null,null,{brightness:218,color_mode:"brightness",supported_color_modes:["brightness"]}],
  ["sensor.feuchte","47","humidity","%"], ["sensor.arbeitszimmer","21.4","temperature","°C"],
  ["sensor.schlafzimmer","18.5","temperature","°C"], ["sensor.terrasse","9.4","temperature","°C"],
  ["sensor.wind","8","wind_speed","km/h"], ["sensor.regen","0","precipitation","mm"],
  ["binary_sensor.gartentor","off","door"], ["binary_sensor.fenster","off","window"],
  ["sensor.leistung","428","power","W"],["sensor.solar","1.8","power","kW"],
  ["sensor.akku","84","battery","%"],["sensor.ladestand","71","battery","%"]
]
for(const [id,state,device_class,unit_of_measurement,extra] of fake){
const resp=await q.post(origin+"/api/states/"+id,{headers:{Authorization:"Bearer "+data.access_token},data:{state,attributes:{device_class:device_class||undefined,unit_of_measurement,...extra}}})
if(!resp.ok())throw Error("State unavailable: "+id)
}
const half=(...args)=>({...tile(...args),grid_options:{columns:6,rows:1}})
const feature=(entity,name,icon,type)=>({...tile(entity,name,icon),grid_options:{columns:12,rows:2},features:[{type}]})
const intro={title:"Zuhause",type:"sections",max_columns:3,path:"ueberblick",sections:[
sec(head("Einfahrt","mdi:home-outline"),
tile(gate,"Schiebetor","mdi:gate"),
feature("cover.lab_garage","Garage","mdi:garage","cover-open-close"),
half("light.hof","Hoflicht","mdi:outdoor-lamp"),half("binary_sensor.bewegung","Bewegung","mdi:motion-sensor")),
sec(head("Beleuchtung","mdi:lightbulb-outline"),
tile(light,"Esstisch","mdi:ceiling-light"),
feature("light.sofa","Sofa","mdi:floor-lamp","light-brightness"),
half("light.kueche","Küche","mdi:track-light"),half("light.leselampe","Leselampe","mdi:desk-lamp")),
sec(head("Raumklima","mdi:thermometer"),
tile("sensor.feuchte","Luftfeuchte","mdi:water-percent"),
feature(heat,"Wohnzimmer","mdi:radiator","target-temperature"),
half("sensor.arbeitszimmer","Büro","mdi:thermometer"),half("sensor.schlafzimmer","Schlafzimmer","mdi:thermometer")),
sec(head("Garten","mdi:tree-outline"),
tile("sensor.terrasse","Terrasse","mdi:thermometer"),
tile("binary_sensor.gartentor","Gartentor","mdi:gate"),
half("sensor.wind","Wind","mdi:weather-windy"),half("sensor.regen","Regen","mdi:weather-rainy")),
sec(head("Fenster und Türen","mdi:window-closed-variant"),
tile(blind,"Rollladen","mdi:window-shutter"),
tile("binary_sensor.haustuer","Haustür","mdi:door-closed"),
half("binary_sensor.fenster","Küchenfenster","mdi:window-closed"),half("cover.bedroom_curtains","Vorhang","mdi:curtains")),
sec(head("Energie","mdi:lightning-bolt-outline"),
tile("sensor.solar","Solaranlage","mdi:solar-power"),
tile("sensor.leistung","Hausverbrauch","mdi:home-lightning-bolt-outline"),
half("sensor.akku","Speicher","mdi:battery-high"),half("sensor.ladestand","E-Auto","mdi:car-electric"))]}
const config={views:[intro,{title:"Steuerung",type:"sections",max_columns:3,path:"haus",sections:[
sec(head("Einfahrt","mdi:home-outline"),tile(gate,"Schiebetor","mdi:gate"),card(gate)),
sec(head("Beleuchtung","mdi:lightbulb-outline"),tile(light,"Esstisch","mdi:ceiling-light"),card(light)),
sec(head("Raumklima","mdi:thermometer"),tile(heat,"Wohnzimmer","mdi:thermostat"),card(heat,{show_buttons:false}))]},
{title:"Musik",type:"sections",max_columns:2,path:"musik",sections:[
sec(head("Wohnzimmer","mdi:speaker"),card(player,{show_state:true,zoom:85})),
sec(head("Sommer am See","mdi:playlist-music"),card(player,{view:"media_browser",show_navigation:false,start_location:{media_content_type:"playlist",media_content_id:"see",title:"Sommer am See"}}))]}]}
await first.evaluate(async(e,config)=>{const h=e.hass
await h.callWS({type:"lovelace/dashboards/create",title:"Mein Zuhause",url_path:"mein-haus",mode:"storage",show_in_sidebar:false,require_admin:true})
await h.callWS({type:"lovelace/config/save",url_path:"mein-haus",config})
},config)
await p.goto(origin+"/mein-haus/haus");await first.waitFor({timeout:20000})
await hass(e=>e.dispatchEvent(new CustomEvent("hass-language-select",{detail:"de",bubbles:true,composed:true})))
await wait(3000)
console.log(await p.evaluate(()=>[innerWidth,innerHeight,devicePixelRatio,screen.width,screen.height]))
await roleTab("Musik");await roleTab("Zuhause")
if(await cards.count())throw new Error("Custom card visible before the reveal")
console.log("Overview",await loc("body").ariaSnapshot())
async function roleTab(name){await p.getByRole("tab",{name}).click();await wait(1100)}
const dims=await p.evaluate(()=>[innerWidth,innerHeight])
const sx=1920/dims[0],sy=sx
const dy=await p.evaluate(()=>Math.round((outerHeight-innerHeight)*devicePixelRatio));console.log({dy,dims})
const pointer=spawn("python",["-u","demo/pointer.py"],{stdio:["pipe","inherit","inherit"]})
let x=358,y=206
function move(a,b,button=0){x=a;y=b;pointer.stdin.write([Math.round(x*sx),dy+Math.round(y*sy),button].join(" ")+"\n")}
const glide=async(a,b,d=750,bend=22)=>{
const ox=x,oy=y,start=performance.now()
for(;;){let u=Math.min((performance.now()-start)/d,1),t=u*u*(3-2*u)
move(ox+(a-ox)*t,oy+(b-oy)*t+bend*Math.sin(t*Math.PI))
if(u===1)break;await wait(12)}
}
const go=async(el,fx=.5,fy=.5,d=700)=>{
await el.waitFor({timeout:2300})
const r=await el.boundingBox();console.log("target",String(el),r)
await glide(r.x+r.width*fx,r.y+r.height*fy,d)
}
const down=()=>move(x,y,1),up=()=>move(x,y,-1)
async function tap(){await wait(135);down();await wait(105);up();await wait(370)}
async function hit(el,fx,fy,d){await go(el,fx,fy,d);await tap()}
const drag=async(el,from,to,duration)=>{
const r=await el.boundingBox();console.log("drag",String(el),r)
await go(el,...from);await wait(120);down();await wait(100)
await glide(r.x+r.width*to[0],r.y+r.height*to[1],duration,0);await wait(250);up();await wait(450)
}
move(x,y);await wait(600)
const ff=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','x11grab','-draw_mouse','1','-framerate','30','-video_size','1920x1080','-i',process.env.DISPLAY+"+0,"+dy,'-an','-vcodec','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-threads','3','-g','300','-movflags','+faststart','capture/show.mp4'],{stdio:['pipe','inherit','inherit']})
const closed=new Promise(resolve=>ff.on('close',resolve))
const zero=performance.now()
const at=async s=>{const left=s*1000-(performance.now()-zero);if(left>0)await wait(left);else console.log("late",s,-left)}
try{
const role=(name,r="button",scope=p)=>scope.getByRole(r,{name,exact:typeof name==="string"}).first()
const dialog=loc("ha-more-info-dialog")
async function pull(ax,ay,bx,by,d){await glide(ax,ay,760);await wait(140);down();await wait(110);await glide(bx,by,d,0);await wait(200);up();await wait(400)}
const popupSlider=role("Position","slider",dialog)
await at(1.7);await hit(loc("hui-tile-card").first(),.4,.5,1050)
await at(5);await pull(849,412,655,412,2450)
await at(9.7);await hit(role("Position auf 0% einstellen","button",dialog))
await at(12.4);await glide(765,434,1170)
await at(14.5);await glide(838,457,1060)
await at(18.43);await hit(role("Schließen","button",dialog),.5,.5,940)
await at(20.12);await hit(role("Steuerung","tab"),.5,.5,635)
await at(21.75);await pull(387,382,154,382,3250)
await at(27.5);await glide(287,597,1000)
await at(30);await hit(role("Abdeckung schließen","button",first))
await at(33);await glide(232,408,1040)
await at(36.2);await glide(720,309,1350)
await at(40.7);await pull(720,303,720,455,1660)
await at(44);await hit(role("Temperatur erhöhen"));await wait(340);await tap()
await at(47);await hit(role("Dashboard-Menü öffnen"))

await wait(460);await hit(p.getByText("Dashboard bearbeiten",{exact:true}).first(),.5,.5,400)
const edit=loc("hui-card-edit-mode").filter({has:cards}).first()
await wait(500);await go(edit,.4,.5,930);await wait(400);await hit(role("Karte bearbeiten","button",edit),.5,.5,350)
await at(53.8);await hit(role(/Entität Schiebetor/))
await p.keyboard.type("Rollladen",{delay:155})
await at(57.4);await hit(role(/Rollladen Abdeckung/,"option"))
await at(59.3);await glide(970,423,1100)
await at(61.2);await glide(575,520,690)
await p.mouse.move(575,520);await p.mouse.wheel(0,355);await wait(700)

await at(64);await hit(role("Aktionsschaltflächen anzeigen","switch"))
await at(65.8);await hit(role("Bevorzugte Positionen anzeigen","switch"))
await at(67.5);await hit(role("Abbrechen"))
await at(69);await hit(role("Fertig"))
await at(70.7);await hit(role("Musik","tab"),.5,.5,950)
await at(75.5);await go(p.getByText("Morgenrot",{exact:true}).first(),.5,.5,1100)
await at(79);await hit(p.getByText("Fensterplatz",{exact:true}).first())
await at(81.3);await glide(500,397,800)
await at(84);await hit(p.getByText("Letzte Fähre",{exact:true}).first())
await at(86.7);console.log("Track",await hass(e=>e.hass.states["media_player.wohnzimmer"].attributes.media_title));await glide(784,685,1050)
await at(91)
} finally {pointer.stdin.end();ff.stdin.write("q\n");await closed}
} catch(e){await shot("error").catch(()=>{});throw e} finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exit(1)})