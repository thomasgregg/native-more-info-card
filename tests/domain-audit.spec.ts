import { measureView } from "./view-layout.ts";
import { test, expect } from "@playwright/test";
import { writeFileSync } from "node:fs";

// Required lab fixtures only. The card accepts every entity domain.
import auditedDomains from "./ha/audited-domains.json" with { type: "json" };

const origin="http://127.0.0.1:8127";
const clientId=origin+"/";
test("isolated native domain matrix",async({page,request})=>{
  test.setTimeout(330000);
  const user=await request.post(origin+"/api/onboarding/users",{data:{name:"Domain Audit Lab",username:"native_info_lab",password:"isolated-test-only-password",client_id:clientId,language:"en"}});
  expect(user.ok()).toBeTruthy();
  const token=await request.post(origin+"/auth/token",{form:{grant_type:"authorization_code",code:(await user.json()).auth_code,client_id:clientId}});
  expect(token.ok()).toBeTruthy();
  const data=await token.json();
  const auth={...data,hassUrl:origin,clientId,expires:Date.now()+data.expires_in*1000};
  const headers={Authorization:"Bearer "+data.access_token};
  await page.addInitScript(tokens=>localStorage.setItem("hassTokens",JSON.stringify(tokens)),auth);
  let errors:string[]=[];let calls:any[]=[];let failures:any[]=[];
  // Playwright reports plain-object promise rejections as "Object".
  // Keep the actual reason as evidence without cancelling the event.
  const closedStream="Subscription not found.";
  // Cleanup can finish after the next entity has mounted. Associate
  // the rejection with its failed request instead of the current row.
  const pendingClosures:{rejection?:string,diagnostic?:string}[]=[];
  const pendingReports:{diagnostic?:string}[]=[];
  let reportedClosures=0;
  await page.addInitScript(message=>{
    window.addEventListener("unhandledrejection",({reason})=>{
      if(reason?.code==="not_found"&&reason.message===message)console.debug(message);
    });
  },closedStream);
  page.on("console",m=>{
    if(m.type()==="debug"&&m.text()===closedStream&&pendingClosures.length){
      const failure=pendingClosures.shift()!;
      failure.rejection=closedStream;
      pendingReports.push(failure);
      reportedClosures++;
    }
  });
  page.on("pageerror",e=>{
    if(e.message==="Object"&&reportedClosures>0)reportedClosures--;
    else errors.push(e.message);
  });
  page.on("websocket",ws=>{
    const messages=new Map<number,{type:string,subscription?:number,entity_ids?:string[]}>();
    const closed=new Set<number>();
    const received = new Set<number>();
    const emptyImageStreams=new Set<number>();
    ws.on("framesent",f=>{
      try{
        const m=JSON.parse(String(f.payload));
        if(typeof m.id==="number")messages.set(m.id,m);
        if(m.type==="call_service"){
          const name=m.domain+"."+m.service;
          // HA logs its own rejected promise. Record that one diagnostic
          // with its error. Every other service call still fails the test.
          if(name==="system_log.write"&&pendingReports.length){
            pendingReports.shift()!.diagnostic=name;
          }else calls.push(name);
        }
      }catch{ /* non-JSON frame */ }
    });
    ws.on("framereceived",f=>{
      let payload;
      try{payload=JSON.parse(String(f.payload));}catch{return;}
      for(const m of [payload].flat()){
        const request=messages.get(m.id);
        if(m.type==="event")received.add(m.id);
        if(request?.type==="unsubscribe_events" && request.subscription!==undefined){
          const sub=messages.get(request.subscription);
          if(m.success===false) console.log("CLEANUP TRACE",JSON.stringify({
            error:m.error?.code, subscription:request.subscription, duplicate:closed.has(request.subscription),
            received:received.has(request.subscription), stream:sub?.type, entities:sub?.entity_ids,
          }));
          closed.add(request.subscription);
        }
        // Core filters image entities out of the logbook. It sends an
        // empty event without registering a subscription for HA to close.
        if(m.type==="event"&&request?.type==="logbook/event_stream"&&
          request.entity_ids?.length===1&&request.entity_ids[0].startsWith("image.")&&
          m.event?.events?.length===0)emptyImageStreams.add(m.id);
        if(m.type==="result"&&m.success===false){
          const emptyImageCleanup=m.error?.message===closedStream&&request?.type==="unsubscribe_events"&&
            request.subscription!==undefined&&emptyImageStreams.delete(request.subscription);
          const failure={type:request?.type,error:m.error?.code,emptyImageCleanup,rejection:undefined};
          if(emptyImageCleanup&&failure.error==="not_found")pendingClosures.push(failure);
          failures.push(failure);
        }
      }
    });
  });
  await page.goto(origin+"/native-info-lab/lab");
  const card=page.locator("native-more-info-card").first();
  await expect(card.locator("ha-state-control-cover")).toBeVisible({timeout:25000});
  const pendingHttp=page.getByRole("dialog",{name:"Confirm new HTTP server configuration"});
  if(await pendingHttp.waitFor({state:"visible",timeout:3000}).then(()=>true,()=>false))await page.getByRole("button",{name:"Confirm",exact:true}).click();
  // Wait for every fixture by name so an unrelated new entity cannot mask a gap.
  await expect.poll(async()=>{
    const states=await (await request.get(origin+"/api/states",{headers})).json();
    const available=new Set(states.map((s:any)=>s.entity_id.split(".")[0]));
    return auditedDomains.filter(domain=>!available.has(domain));
  },{timeout:30000,message:"Missing Home Assistant lab domains"}).toEqual([]);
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
      // Additional widths are diagnostic. Advanced YAML may deliberately
      // choose sizes below HA's Layout picker recommendations.
      row.grid = {};
      for (const columns of [3,4,6,9,12]) {
        await card.evaluate(async (el:any,n)=>{
          el.style.width=((504+8)*n/12-8)+"px";
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        },columns);
        row.grid[columns]=await geometry();
      }
      await card.evaluate((el:any)=>el.style.width="246px");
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

      // Verify the alternate views available to this lab administrator.
      // Check rendered native content, not just the presence of the host.
      const id=state.entity_id;
      const registered=await card.evaluate((el:any,id)=>!!el.hass.entities?.[id],id);
      const screens:Record<string,string>={
        details:'ha-more-info-details [data-value="'+id+'"]',
        related:'ha-more-info-related ha-related-items',
        add_to:'ha-more-info-add-to ha-add-to-action-list',
      };
      if(domain!=="camera"&&domain!=="configurator")
        screens.history="ha-more-info-history-and-logbook ha-more-info-history";
      if(registered) screens.voice_assistants="entity-voice-settings";
      row.views=["info"];
      row.layout={};
      for(const [view,selector] of Object.entries(screens)){
        await card.evaluate((el:any,cfg)=>{el.style.width="420px";el.setConfig(cfg);},{entity:id,view});
        await expect(card.locator(selector),domain+" "+view).toBeAttached({timeout:5000});
        if(view==="history"){
          // Let HA receive the initial history before switching away.
          const chart=card.locator("ha-more-info-history").locator("state-history-charts, statistics-chart");
          await expect(chart,domain+" history data").toHaveJSProperty("isLoadingData",false,{timeout:5000});
        }
        row.layout[view]=await measureView(card,domain+" "+view);
        row.views.push(view);
      }
    }catch(error){row.failure=String(error).slice(0,400);await page.locator("ha-more-info-dialog").evaluateAll((els:any[])=>els.forEach(el=>el.closeDialog?.())).catch(()=>{});}
    row.errors=errors;row.serviceCalls=calls;row.wsFailures=failures;
    results.push(row);console.log(domain, row.failure??"ok", JSON.stringify(row.narrow?.overflow??[]));
  }
  console.log("LAB VIEW COUNTS",JSON.stringify(results.reduce((counts,row)=>{
    for(const view of row.views??[])counts[view]=(counts[view]??0)+1;
    return counts;
  },{} as Record<string,number>)));
  writeFileSync("test-results/domain-audit.json",JSON.stringify(results,null,2));
  expect(results.map(row=>row.domain)).toEqual(expect.arrayContaining(auditedDomains));
  for(const entry of results){
    expect(entry.failure,entry.domain).toBeUndefined();
    expect(entry.errors,entry.domain).toEqual([]);
    expect(entry.serviceCalls,entry.domain).toEqual([]);
    expect(entry.wide.tags,entry.domain).toEqual(entry.dialog.tags);
    expect(entry.wide.summary,entry.domain).toEqual(entry.dialog.summary);
    expect(entry.wide.overflow,entry.domain).toEqual([]);
    // Registry lookups for unregistered demo entities legitimately return
    // not_found from both the card and the actual dialog.
    expect(entry.wsFailures.filter((f:any)=>f.error!=="not_found"||
      (f.type!=="config/entity_registry/get"&&!f.emptyImageCleanup)),entry.domain).toEqual([]);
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
