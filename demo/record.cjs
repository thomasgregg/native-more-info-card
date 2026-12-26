const {chromium, request}=require("playwright"), fs=require("fs"),{spawn}=require("child_process")
const origin="http://127.0.0.1:8127",clientId=origin+"/"
async function main(){
const browser=await chromium.launch({headless:false,args:["--kiosk","--no-first-run","--disable-infobars","--window-position=0,0","--window-size=1440,810","--force-device-scale-factor=1.33333333","--disable-session-crashed-bubble","--disable-features=Translate"]})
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
const config={views:[{title:"Zuhause",type:"sections",max_columns:3,path:"haus",sections:[
sec(head("Einfahrt","mdi:home-outline"),tile(gate,"Schiebetor","mdi:gate"),card(gate)),
sec(head("Beleuchtung","mdi:lightbulb-outline"),tile(light,"Esstisch","mdi:ceiling-light"),card(light)),
sec(head("Raumklima","mdi:thermometer"),tile(heat,"Wohnzimmer","mdi:thermostat"),card(heat),tile(blind,"Rollladen","mdi:window-shutter"))]},
{title:"Musik",type:"sections",max_columns:2,path:"musik",sections:[
sec(head("Wohnzimmer","mdi:speaker"),card(player,{show_state:true})),
sec(head("Sommer am See","mdi:playlist-music"),card(player,{view:"media_browser",show_navigation:false,start_location:{media_content_type:"playlist",media_content_id:"see",title:"Sommer am See"}}))]}]}
await first.evaluate(async(e,config)=>{const h=e.hass
await h.callWS({type:"lovelace/dashboards/create",title:"Mein Zuhause",url_path:"mein-haus",mode:"storage",show_in_sidebar:false,require_admin:true})
await h.callWS({type:"lovelace/config/save",url_path:"mein-haus",config})
},config)
await p.goto(origin+"/mein-haus/haus");await first.waitFor({timeout:20000})
await hass(e=>e.dispatchEvent(new CustomEvent("hass-language-select",{detail:"de",bubbles:true,composed:true})))
await wait(3000)
console.log(await p.evaluate(()=>[innerWidth,innerHeight,devicePixelRatio,screen.width,screen.height]))
await shot("home");console.log(await loc("body").ariaSnapshot())
await loc("hui-tile-card").first().click();await shot("popup");await p.keyboard.press("Escape");await wait(800)
await p.goto(origin+"/mein-haus/musik");await first.waitFor();await wait(1700);await shot("music")
await p.getByText("Fensterplatz",{exact:true}).first().click().catch(()=>{});await shot("song")
await p.goto(origin+"/mein-haus/haus?edit=1");await first.waitFor();await wait(1200)
const edit=loc("hui-card-edit-mode").filter({has:cards}).first()
await edit.hover();await shot("edit");await edit.getByRole("button",{name:/Karte bearbeiten|Edit card/}).first().click();await shot("editor")
await loc("native-more-info-card-editor ha-selector-entity").first().click();await shot("picker");await p.keyboard.type("Rollladen");await shot("find")
} catch(e){await shot("error").catch(()=>{});throw e} finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exit(1)})