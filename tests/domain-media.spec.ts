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
  await card.evaluate((el:any)=>{
    const surface=document.createElement("dialog");
    surface.style.cssText="padding:0;border:0;max-width:none;max-height:none;overflow:visible;margin:auto;background:transparent";
    const gallery=document.createElement("div");
    gallery.id="readme-gallery";
    gallery.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:16px;padding:16px;background:var(--primary-background-color);box-sizing:border-box";
    surface.append(gallery);
    el.parentElement.append(surface);
    surface.showModal();
  });
  const gallery=page.locator("#readme-gallery");
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  for (const [label,w,id,names] of [
    ["library",416,"mix8",true],["playlist",416,"mix",true],["direct",390,"mix",false],
    ["wide",472,"mix8",true],["compact",380,"mix8",false],
  ] as const){
    const cards=[{...config,show_name:names},{...config,show_name:names,show_navigation:false,start_location:location(id)}];
    await card.evaluate((el:any,args)=>{
      const gallery=el.parentElement.querySelector("#readme-gallery");
      gallery.replaceChildren();
      gallery.style.width=(args.w*2+48)+"px";
      for(const cfg of args.cards){
        const copy:any=document.createElement("native-more-info-card");
        copy.setConfig(cfg);copy.hass=el.hass;gallery.append(copy);
      }
    },{cards,w});
    await page.waitForTimeout(1700);
    console.log("DATA",label,await gallery.evaluate(el=>el.innerText.slice(0,250)));
    await gallery.screenshot({path:"ci-evidence/"+label+".png",animations:"disabled",timeout:10000});
  }
  await gallery.evaluate(el=>el.parentElement!.remove());
  const url_path="location-lab";
  await card.evaluate(async (el:any,args)=>{
    const {url_path,cards}=args;
    await el.hass.callWS({type:"lovelace/dashboards/create",title:"Location lab",url_path,mode:"storage",show_in_sidebar:false,require_admin:true});
    await el.hass.callWS({type:"lovelace/config/save",url_path,config:{views:cards.map((cfg:any,i:number)=>({title:"Editor "+i,type:"masonry",cards:[cfg]}))}});
  },{url_path,cards:["mix8","mix","mix8","mix"].map((id,i)=>({...config,show_name:i>1,show_navigation:false,start_location:location(id)}))});
  for(let i=0;i<4;i++){
    await page.goto(origin+"/location-lab/"+i+"?edit=1");
    await page.getByRole("button",{name:"Edit",exact:true}).click({timeout:15000});
    const editor=page.locator("hui-dialog-edit-card");
    const surface=editor.locator("ha-dialog wa-dialog [part~=dialog]").first();
    await surface.waitFor({timeout:15000});
    await page.mouse.move(0,0);
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    await page.waitForTimeout(1800);
    await surface.screenshot({path:"ci-evidence/editor"+i+".png",animations:"disabled",timeout:10000});
  }
  expect(calls).toHaveLength(0);
});
