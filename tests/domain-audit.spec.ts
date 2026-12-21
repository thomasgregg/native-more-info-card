import {compact,inspectWidths} from "./compact-lab";
import { test, expect } from "@playwright/test";
import { writeFileSync } from "node:fs";

const origin="http://127.0.0.1:8127";
const clientId=origin+"/";
test("isolated native domain matrix",async({page,request})=>{
  test.setTimeout(420000);
  const user=await request.post(origin+"/api/onboarding/users",{data:{name:"Domain Audit Lab",username:"native_info_lab",password:"isolated-test-only-password",client_id:clientId,language:"en"}});
  expect(user.ok()).toBeTruthy();
  const token=await request.post(origin+"/auth/token",{form:{grant_type:"authorization_code",code:(await user.json()).auth_code,client_id:clientId}});
  expect(token.ok()).toBeTruthy();
  const data=await token.json();
  const auth={...data,hassUrl:origin,clientId,expires:Date.now()+data.expires_in*1000};
  const headers={Authorization:"Bearer "+data.access_token};
  await page.addInitScript(tokens=>localStorage.setItem("hassTokens",JSON.stringify(tokens)),auth);
  let errors:string[]=[];let calls:any[]=[];let failures:any[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("websocket",ws=>{
    const messages=new Map<number,any>();
    ws.on("framesent",f=>{try{const m=JSON.parse(String(f.payload));messages.set(m.id,m.type);if(m.type==="call_service")calls.push(m.domain+"."+m.service);}catch{}});
    ws.on("framereceived",f=>{try{for(const m of [JSON.parse(String(f.payload))].flat())if(m.type==="result"&&m.success===false)failures.push({type:messages.get(m.id),error:m.error?.code});}catch{}});
  });
  await page.goto(origin+"/native-info-lab/lab");
  const card=page.locator("native-more-info-card").first();
  await expect(card.locator("ha-state-control-cover")).toBeVisible({timeout:25000});
  const pendingHttp=page.getByRole("dialog",{name:"Confirm new HTTP server configuration"});
  if(await pendingHttp.waitFor({state:"visible",timeout:3000}).then(()=>true,()=>false))await page.getByRole("button",{name:"Confirm",exact:true}).click();
  // Demo setup is asynchronous. Let the official simulated integrations register.
  await expect.poll(async()=>{const r=await request.get(origin+"/api/states",{headers});return new Set((await r.json()).map((x:any)=>x.entity_id.split(".")[0])).size;},{timeout:20000}).toBeGreaterThan(20).catch(()=>{});
  const all:any[]=await (await request.get(origin+"/api/states",{headers})).json();
  const byDomain=new Map<string,any[]>();
  for(const s of all){
    const domain=s.entity_id.split(".")[0];
    byDomain.set(domain,[...(byDomain.get(domain)??[]),s]);
  }
  console.log("LAB DOMAINS", [...byDomain.keys()].sort().join(", "));
  const results:any[]=[];
  const selected=[...byDomain.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([domain,states])=>[domain,states.find(s=>!["unknown","unavailable"].includes(s.state))??states[0]] as const);
  // A single real card is reconfigured between each domain. Comparing the
  // actual selected native view is independent of its routing/tag names.
  for(const [domain,state] of selected){
    errors=[];calls=[];failures=[];
    const row:any={domain,entity:state.entity_id,state:state.state};
    try{
      await card.evaluate((el:any,id)=>{el.style.width="420px";el.setConfig({entity:id,show_name:true});},state.entity_id);
      await expect(card.locator("ha-more-info-info")).toBeVisible({timeout:5000});
      await expect.poll(()=>card.evaluate(el=>{
        const info=el.querySelector("ha-more-info-info")?.shadowRoot;
        const content=info?.querySelector("more-info-content");
        if(!content?.shadowRoot)return false;
        const choices=Array.from(content.shadowRoot.children).filter(e=>e.localName.startsWith("more-info-"));
        return choices.every(e=>customElements.get(e.localName)||e.localName==="more-info-scene");
      }),{timeout:5000}).toBeTruthy();
      await page.waitForTimeout(200);
      const geometry=()=>card.evaluate(el=>{
        const shell=el.querySelector("ha-card")!;
        const r=shell.getBoundingClientRect();
        const info=el.querySelector("ha-more-info-info")!.shadowRoot!;
        const content=info.querySelector(".content")!;
        const roots=Array.from(content.children);
        const domainRoot=info.querySelector("more-info-content")?.shadowRoot;
        const domainElements=Array.from(domainRoot?.children??[]);
        const tags=domainElements.map(e=>e.localName);
        const over:string[]=[];
        // Only report visible box overflow; ignore native leaf overflow
        // inside controls (e.g. clipped text, shadows, modal overlays).
        const candidates=[...roots,...domainElements,...domainElements.flatMap(e=>Array.from(e.shadowRoot?.children??[]))].filter(e=>e.localName!=="style");
        for(const candidate of candidates){
          const b=candidate.getBoundingClientRect();
          if(b.width>2&&b.height>2&&(b.left<r.left-2||b.right>r.right+2||b.bottom>r.bottom+2))over.push(candidate.localName+"."+candidate.className);
        }
        return {tags,summary:roots.map(e=>e.localName),overflow:over,height:Math.round(r.height),stateText:info.textContent?.trim().slice(0,80)};
      });
      row.wide=await geometry();
      await card.evaluate((el:any)=>el.style.width="246px");
      await page.waitForTimeout(200);
      row.narrow=await geometry();
      for(const [label,config] of [["defaults",{}],["compact",compact]] as const) {
        await card.evaluate((el:any,cfg)=>el.setConfig(cfg),{entity:state.entity_id,...config});
        await page.waitForTimeout(100);
        const sizes=await inspectWidths(card);
        const flagged=sizes.filter(s=>s.out.length).map(s=>s.width);
        const controls=sizes.filter(s=>s.controls.length).map(s=>s.width);
        const names=[...new Set(sizes.flatMap(s=>s.controls))];
        console.log("MATRIX",domain,label,JSON.stringify({flagged,controls,names,count:sizes[0].active}));
        row[label]=sizes;
      }
      await card.evaluate((el:any,id)=>el.setConfig({entity:id,show_name:true}),state.entity_id);
      await page.waitForTimeout(150);
      // Real More Info dialog is the comparison for the selected entity.
      await card.evaluate((el,id)=>el.dispatchEvent(new CustomEvent("hass-more-info",{detail:{entityId:id},bubbles:true,composed:true})),state.entity_id);
      const dialog=page.locator("ha-more-info-dialog");
      await expect(dialog.locator("ha-more-info-info")).toBeVisible({timeout:5000});
      await expect(dialog.locator("ha-more-info-info")).toHaveJSProperty("entityId",state.entity_id,{timeout:5000});
      await expect.poll(()=>dialog.locator("ha-more-info-info").evaluate(el=>{
        const routed=el.shadowRoot?.querySelector("more-info-content")?.shadowRoot;
        return Array.from(routed?.children??[]).map(el=>el.localName);
      }),{timeout:5000}).toEqual(row.wide.tags);
      await page.waitForTimeout(150);
      row.dialog=await dialog.locator("ha-more-info-info").evaluate(el=>{
        const root=el.shadowRoot!;
        const info=root.querySelector(".content")!;
        return {summary:Array.from(info.children).map(e=>e.localName),tags:Array.from(root.querySelector("more-info-content")?.shadowRoot?.children??[]).map(e=>e.localName)};
      });
      await dialog.evaluate((el:any)=>new Promise<void>((resolve,reject)=>{
        const timeout=setTimeout(()=>reject(new Error("Native dialog close timed out")),5000);
        const closed=(event:Event)=>{
          if((event as CustomEvent).detail?.dialog!==el.localName)return;
          clearTimeout(timeout);el.removeEventListener("dialog-closed",closed);resolve();
        };
        el.addEventListener("dialog-closed",closed);el.closeDialog();
      }));
      await expect(dialog).toBeHidden({timeout:5000});
    }catch(error){row.failure=String(error).slice(0,400);await page.locator("ha-more-info-dialog").evaluateAll((els:any[])=>els.forEach(el=>el.closeDialog?.())).catch(()=>{});}
    row.errors=errors;row.serviceCalls=calls;row.wsFailures=failures;
    results.push(row);console.log(domain, row.failure??"ok", JSON.stringify(row.narrow?.overflow??[]));
  }
  writeFileSync("test-results/domain-audit.json",JSON.stringify(results,null,2));
  expect(results.length).toBeGreaterThanOrEqual(55);
  for(const domain of ["configurator","image","timer_list"])expect(results.some(x=>x.domain===domain),domain).toBeTruthy();
  for(const entry of results){
    expect(entry.failure,entry.domain).toBeUndefined();
    expect(entry.errors,entry.domain).toEqual([]);
    expect(entry.serviceCalls,entry.domain).toEqual([]);
    expect(entry.wide.tags,entry.domain).toEqual(entry.dialog.tags);
    expect(entry.wide.summary,entry.domain).toEqual(entry.dialog.summary);
    expect(entry.wide.overflow,entry.domain).toEqual([]);
    // Registry lookups for unregistered demo entities legitimately return
    // not_found from both the card and the actual dialog.
    expect(entry.wsFailures.filter((f:any)=>f.type!=="config/entity_registry/get"||f.error!=="not_found"),entry.domain).toEqual([]);
    // Known native minimum-width outliers are explicitly recorded, not
    // silently clipped or overwritten by domain-specific CSS.
    if(!["conversation","media_player"].includes(entry.domain))expect(entry.narrow.overflow,entry.domain).toEqual([]);
  }
  // The missing native views use actual HA backend fixtures, not fake states.
  for(const [domain,selector] of [["configurator","ha-input"],["image","more-info-image img"],["timer_list","ha-timer-list"]]) {
    const id=byDomain.get(domain)![0].entity_id;
    await card.evaluate((el:any,id)=>{el.style.width="420px";el.setConfig({entity:id});},id);
    await expect(card.locator(selector)).toBeVisible();
    if(domain==="image")await expect.poll(()=>card.locator(selector).evaluate((el:any)=>el.naturalWidth)).toBeGreaterThan(0);
    if(domain==="timer_list")await expect(card.getByText("Audit countdown",{exact:true})).toBeVisible();
  }
  const previewCalls=calls.length;
  for(const domain of ["camera","conversation"]){
    // A fresh Assist agent reports unknown until the first conversation.
    // In that case the editor can still select it manually.
    const states=byDomain.get(domain)!;
    const id=(states.find(s=>!["unknown","unavailable"].includes(s.state))??states[0]).entity_id;
    const selection=await card.evaluate((el:any,id)=>{
      const entry=(window as any).customCards.find((c:any)=>c.type==="native-more-info-card");
      const suggestion=entry.getEntitySuggestion(el.hass,id);
      el.preview=true;el.setConfig(suggestion?.config??{entity:id});
      return {id:suggestion?.config.entity,state:el.hass.states[id].state};
    },id);
    expect(selection.id).toBe(["unknown","unavailable"].includes(selection.state)?undefined:id);
    if(domain==="camera"){
      await expect(card.locator("ha-more-info-info, ha-camera-player, ha-camera-stream, video")).toHaveCount(0);
      await expect.poll(()=>card.locator("img").evaluateAll(els=>els.some(e=>(e as HTMLImageElement).naturalWidth>0)),{timeout:15000}).toBe(true);
    }else{
      await expect(card.locator("ha-more-info-info")).toHaveJSProperty("inert",true);
      await expect(card.locator("ha-assist-chat")).toBeVisible({timeout:15000});
      await expect(card.locator("ha-assist-chat .message.user")).toHaveCount(0);
    }
    expect(await card.evaluate((el:any)=>el.getGridOptions().min_columns)).toBe(domain==="conversation"?12:6);
    await card.evaluate((el:any)=>el.preview=false);
    await expect(card.locator("ha-more-info-info")).toBeVisible();
    await expect(card.locator("ha-more-info-info")).toHaveJSProperty("inert",false);
  }
  expect(calls).toHaveLength(previewCalls);
  const vacuum=byDomain.get("vacuum")!.find(s=>s.entity_id.includes("ground_floor"));
  expect(vacuum).toBeTruthy();
  await card.evaluate((el:any,id)=>{el.style.width="420px";el.setConfig({entity:id});},vacuum.entity_id);
  const initialCalls=calls.length;
  await card.locator(".clean-areas-button").click();
  const dialog=page.locator("ha-more-info-dialog");
  // A single click must open HA's actual child view with the original
  // entity, not reopen the root More Info screen and require a second click.
  const child=dialog.locator("ha-more-info-view-vacuum-clean-areas");
  await expect(child).toBeVisible({timeout:15000});
  await expect.poll(()=>child.evaluate((el:any)=>el.params?.entityId)).toBe(vacuum.entity_id);
  await expect(dialog.locator("ha-more-info-info")).toHaveCount(0);
  expect(calls.length).toBe(initialCalls);
  // Close the original dialog before exercising the separate Siren dialog.
  await dialog.evaluate((el:any)=>new Promise<void>((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(new Error("Native dialog close timed out")),5000);
    const closed=(event:Event)=>{
      if((event as CustomEvent).detail?.dialog!==el.localName)return;
      clearTimeout(timeout);el.removeEventListener("dialog-closed",closed);resolve();
    };
    el.addEventListener("dialog-closed",closed);el.closeDialog();
  }));
  const siren=byDomain.get("siren")!.find(s=>s.attributes.available_tones?.length);
  expect(siren).toBeTruthy();
  await card.evaluate((el:any,id)=>el.setConfig({entity:id}),siren.entity_id);
  await card.locator("more-info-siren ha-button").click();
  const advanced=page.getByRole("dialog",{name:"More controls",exact:true});
  await expect(advanced).toBeVisible();
  expect(calls.length).toBe(initialCalls);

});
