import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
test.use({deviceScaleFactor:2,hasTouch:process.env.HA_TEST_BROWSER!=="firefox",viewport:{width:930,height:1050}});
const origin="http://127.0.0.1:8127";
const clientId=origin+"/";
test("narrow native controls",async({page,request})=>{
  test.setTimeout(330000);
  const user=await request.post(origin+"/api/onboarding/users",{data:{name:"Domain Audit Lab",username:"native_info_lab",password:"isolated-test-only-password",client_id:clientId,language:"en"}});
  expect(user.ok()).toBeTruthy();
  const token=await request.post(origin+"/auth/token",{form:{grant_type:"authorization_code",code:(await user.json()).auth_code,client_id:clientId}});
  expect(token.ok()).toBeTruthy();
  const data=await token.json();
  const auth={...data,hassUrl:origin,clientId,expires:Date.now()+data.expires_in*1000};
  const headers={Authorization:"Bearer "+data.access_token};
  await page.addInitScript(tokens=>localStorage.setItem("hassTokens",JSON.stringify(tokens)),auth);

  mkdirSync("test-results/readme",{recursive:true});
  const browser=test.info().project.use.browserName;
  const failures:string[]=[];let changed=new Set<string>();
  for (const patch of [false,true]) {
    if(patch) await page.route(/\.js(?:\?|$)/,async route=>{
      const response=await route.fetch();
      let body=await response.text();
      if(body.includes(".bottom-controls")){
        body=body.replace(/\.(main-controls|controls-row|volume)\s*\{(?=[^}]*display:\s*flex)/g,m=>m+"flex-wrap:wrap;").replace(/\.volume-slider-container\s*\{[^}]*\}/g,".volume-slider-container{flex:1}");
        body=body.replace(/\.bottom-controls\s*\{/g,m=>{changed.add("media_player");return m+"max-width:100%;"});
      }
      if(body.includes("more-info-conversation") && body.includes("ha-assist-chat")){
         body=body.replace(/ha-assist-chat\s*\{[^}]*min-height:\s*400px;?\s*\}/g,m=>{changed.add("conversation");return m.slice(0,-1)+";min-width:0;}";});
      }
      await route.fulfill({response,body});
    });
  await page.goto(origin+"/native-info-lab/lab");
  const card=page.locator("native-more-info-card").first();
  await expect(card.locator("ha-state-control-cover")).toBeVisible({timeout:25000});
  const pendingHttp=page.getByRole("dialog",{name:"Confirm new HTTP server configuration"});
  if(await pendingHttp.waitFor({state:"visible",timeout:3000}).then(()=>true,()=>false))await page.getByRole("button",{name:"Confirm",exact:true}).click();

    const all=await (await request.get(origin+"/api/states",{headers})).json();
    console.log("HA",await card.evaluate((e:any)=>e.hass.config.version));
    for (const domain of ["media_player","conversation"]) {
      const ids=all.filter((s:any)=>s.entity_id.startsWith(domain+".")).sort((a:any,b:any)=>Number(b.state==="playing")-Number(a.state==="playing")).slice(0,domain==="conversation"?1:4);
      expect(ids.length).toBeGreaterThan(0);
      for(const [index,s] of ids.entries()){
        await card.evaluate((e:any,id)=>{e.style.width="420px";e.setConfig({entity:id});},s.entity_id);
        const selector=domain==="conversation"?"ha-assist-chat":".bottom-controls";
        const target=card.locator(selector).first();
        if(!await target.isVisible() && !await target.waitFor({state:"visible",timeout:5000}).then(()=>true,()=>false)){throw Error("absent "+s.entity_id)}
        await page.waitForTimeout(420);
        const report=[];
        for(const width of [420,320,280,246,220,183,420]){
          await card.evaluate((e:any,w)=>e.style.width=w+"px",width);
          await page.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
          const result=await target.evaluate((e:any)=>{
            const r=e.getBoundingClientRect(),p=(e.parentElement||e.getRootNode().host).getBoundingClientRect();
            const rows=Array.from(e.querySelectorAll(".main-controls,.controls-row,.volume")).map((row:any)=>[row.className,row.clientWidth,row.scrollWidth,Array.from(row.children).map((b:any)=>[b.action||b.getAttribute("action")||b.className,Math.round(b.getBoundingClientRect().width)])]);
            const input=e.shadowRoot?.querySelector("ha-input");
            return [Math.round(p.width),Math.round(r.width),e.scrollWidth,Math.round(r.left-p.left),rows,input&&[input.clientWidth,input.scrollWidth]];
          });
          report.push([width,...result]);
          if(patch&&(result[1]>result[0]+1||result[2]>result[1]+1)) failures.push(s.entity_id+" "+width+" "+result.slice(0,4));
          if(((domain==="media_player"&&index===2)||domain==="conversation")&&width===246&&browser==="chromium"){
            await card.evaluate((el:any,id)=>{
              const surface=document.createElement("dialog");surface.style.cssText="position:fixed;inset:12px auto auto 12px;padding:12px;outline:none;border:0;max-width:none;max-height:none;overflow:visible;margin:0;background:#f2f2f2";
              const gallery=document.createElement("div");gallery.id="capture";gallery.style.cssText="width:246px;box-sizing:content-box;padding:24px;background:#f2f2f2";surface.append(gallery);el.parentElement.append(surface);surface.showModal();
              const copy:any=document.createElement("native-more-info-card");copy.setConfig({entity:id,show_name:false,show_state:false});
              const state=el.hass.states[id];copy.hass=id.startsWith("media_player.")?{...el.hass,states:{...el.hass.states,[id]:{...state,attributes:{...state.attributes,media_title:"Daylight",media_artist:"Demo player",media_position:42,media_position_updated_at:new Date().toISOString()}}}}:el.hass;gallery.append(copy);
            },s.entity_id);
            const frame=page.locator("#capture");await expect(frame.locator(selector).first()).toBeVisible();await page.waitForTimeout(700);
            const file=domain+index+"-"+(patch?"after":"before");
            console.log("TIMES",await frame.locator(".position-time").allTextContents());const shot=await frame.screenshot({path:"test-results/readme/"+file+".png",animations:"disabled",timeout:9000});
            await frame.evaluate(e=>e.parentElement!.remove());
            for(const line of shot.toString('base64').match(/.{1,6000}/g)!)console.log("SHOT-"+file+" "+line);
          }
        }
        console.log("METRIC",patch,s.entity_id,JSON.stringify(report));
        if(patch&&(domain==="conversation"||index===2)){
          await card.evaluate((e:any)=>e.style.width="246px");
          for(const locale of ["ar","de","en"]){
            const dark=locale==="ar";await page.emulateMedia({colorScheme:dark?"dark":"light"});
            await card.evaluate((el:any,value)=>el.dispatchEvent(new CustomEvent("hass-language-select",{detail:value,bubbles:true,composed:true})),locale);
            await expect.poll(()=>card.evaluate((el:any)=>el.hass.locale.language)).toBe(locale);
            await expect.poll(()=>card.evaluate((el:any)=>el.hass.themes.darkMode)).toBe(dark);
            await expect.poll(()=>card.evaluate(el=>getComputedStyle(el).direction)).toBe(dark?"rtl":"ltr");
            await page.waitForTimeout(400);
            const sizing=await target.evaluate(e=>[e.clientWidth,e.scrollWidth,(e.parentElement||e.getRootNode().host).clientWidth]);
            console.log("LOCALE",domain,locale,sizing);if(sizing[1]>sizing[0]+1||sizing[0]>sizing[2]+1)failures.push(domain+locale+sizing);
            if(domain==="conversation"){
              const input=target.locator("input").first();
              await input.evaluate(e=>e.scrollIntoView({block:"center",inline:"center",behavior:"instant"}));await page.waitForTimeout(300);
              const box=(await input.boundingBox())!;const x=box.x+box.width/2,y=box.y+box.height/2;
              console.log("INPUT",locale,box,await input.evaluate((e,{x,y})=>{let hit:any=document.elementFromPoint(x,y);let path=[];while(hit){path.push(hit.tagName+"."+hit.className);let next=hit.shadowRoot?.elementFromPoint(x,y);if(next===hit)break;hit=next;}return path},{x,y}));
              await page.touchscreen.tap(x,y);
              if(!await input.evaluate(e=>e.matches(":focus"))){failures.push("Touch missed "+locale);continue;}
              await page.keyboard.type("test");await expect(input).toHaveValue("test");await input.fill("");await page.keyboard.press("Tab");
            }else{
              const play=target.locator(".center-control").first();
              await play.scrollIntoViewIfNeeded();
              if(browser!=="firefox")await play.tap({trial:true,timeout:5000});else await play.click({trial:true,timeout:5000});
              const button=play.locator("button").first();await button.focus({timeout:5000});await expect(button).toBeFocused();await page.keyboard.press("Tab");await expect(button).not.toBeFocused();
            }
          }
        }
      }
    }
  }
  console.log("MATCHES",Array.from(changed));
  console.log("BOUNDS",JSON.stringify(failures));expect(failures).toEqual([]);expect(changed.size).toBe(2);
});
