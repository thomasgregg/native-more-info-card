import { measureView } from "./view-layout.ts";
import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";

const origin="http://127.0.0.1:8127";
const clientId=origin+"/";

test.use({deviceScaleFactor:2,colorScheme:"light",viewport:{width:1440,height:1100}});
test("capture the simulated media browser and its editor",async({page,request})=>{
  test.setTimeout(150000);
  const user=await request.post(origin+"/api/onboarding/users",{data:{name:"Functional Lab",username:"native_info_lab",password:"isolated-test-only-password",client_id:clientId,language:"en"}});
  expect(user.ok()).toBeTruthy();
  const token=await request.post(origin+"/auth/token",{form:{grant_type:"authorization_code",code:(await user.json()).auth_code,client_id:clientId}});
  expect(token.ok()).toBeTruthy();
  const data=await token.json();
  const headers={Authorization:"Bearer "+data.access_token};
  await page.addInitScript(tokens=>localStorage.setItem("hassTokens",JSON.stringify(tokens)),{...data,hassUrl:origin,clientId,expires:Date.now()+data.expires_in*1000});
  const calls:any[]=[];
  page.on("websocket",ws=>ws.on("framesent",f=>{try{
    const msg=JSON.parse(String(f.payload));
    if(msg.type==="call_service")calls.push(msg);
  }catch{}}));
  await page.goto(origin+"/native-info-lab/lab");
  const card=page.locator("native-more-info-card").first();
  await expect(card.locator("ha-state-control-cover")).toBeVisible({timeout:25000});
  const pendingHttp=page.getByRole("dialog",{name:"Confirm new HTTP server configuration"});
  if(await pendingHttp.waitFor({state:"visible",timeout:3000}).then(()=>true,()=>false)){
    await page.getByRole("button",{name:"Confirm",exact:true}).click();
    await expect(pendingHttp).toBeHidden();
  }
  const entity="media_player.kitchen_speaker";
  const config={type:"custom:native-more-info-card",entity,view:"media_browser"};
  const location=(key:string,name="Acoustic Mornings")=>({media_content_type:"playlist",media_content_id:key,title:name});
  await expect.poll(()=>card.evaluate((el:any,id)=>el.hass.states[id]?.state,entity)).toBe("idle");
  await page.mouse.move(0,0);
  const url_path="location-lab";
  await card.evaluate(async (el:any,args)=>{
    const {url_path,cards}=args;
    await el.hass.callWS({type:"lovelace/dashboards/create",title:"Location lab",url_path,mode:"storage",show_in_sidebar:false,require_admin:true});
    await el.hass.callWS({type:"lovelace/config/save",url_path,config:{views:cards.map((cfg:any,i:number)=>({title:"Editor "+i,type:"masonry",cards:[cfg]}))}});
  },{url_path,cards:["mini","mix","mini","mix8"].map((id,i)=>({...config,show_name:i>1,show_navigation:false,start_location:location(id)}))});
  for(let i of [2]){
    await page.goto(origin+"/location-lab/"+i+"?edit=1");
    await page.getByRole("button",{name:"Edit",exact:true}).click({timeout:15000});
    const editor=page.locator("hui-dialog-edit-card");
    const surface=editor.locator("ha-dialog wa-dialog [part~=dialog]").first();
    await surface.waitFor({timeout:15000});
    await page.mouse.move(0,0);
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    await page.waitForTimeout(1500);
    await editor.locator("ha-selector-boolean").filter({hasText:"Show navigation"}).locator("ha-switch").click();
    await page.mouse.move(0,0);
    await page.waitForTimeout(550);
    await editor.locator("ha-selector-boolean").filter({hasText:"Show navigation"}).locator("ha-switch").click();
    await page.mouse.move(0,0);
    await page.waitForTimeout(850);
    const box=await surface.boundingBox();
    if (!box) throw Error("Missing editor");
    const pad=24;
    const clip={x:box.x-pad,y:box.y-pad,width:box.width+2*pad,height:box.height+2*pad};
    const shadow=await surface.evaluate(el=>getComputedStyle(el).boxShadow);
    console.log("Geometry",JSON.stringify({box,shadow}));
    const plain="dialog::backdrop, [part~=overlay], wa-dialog::part(overlay) { background: #f2f2f2 !important; opacity:1!important; backdrop-filter:none!important; }";
    const surround="[part~=dialog] {box-shadow:"+(shadow==="none"?"":shadow+",")+"0 0 0 100vmax #f2f2f2 !important;}";
    for (const [label,style] of [["editor",plain],["surround",plain+surround],["backdrop","dialog::backdrop {background:#f2f2f2 !important}"]]){
      await page.screenshot({path:"ci-evidence/"+label+".png",clip,animations:"disabled",style,timeout:10000});
    }
  }
  expect(calls).toHaveLength(0);
});
