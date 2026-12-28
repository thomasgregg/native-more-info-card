import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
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
  let changed=new Set<string>();
  for (const patch of [false,true]) {
    if(patch) await page.route(/\.js(?:\?|$)/,async route=>{
      const response=await route.fetch();
      let body=await response.text();
      if(body.includes(".bottom-controls")){
        console.log("CSS",body.match(/\.bottom-controls\s*\{[^}]+\}/g)?.slice(0,2));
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
        if(!await target.isVisible() && !await target.waitFor({state:"visible",timeout:5000}).then(()=>true,()=>false)){console.log("absent",s.entity_id);continue}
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
          if(index===0&&width===246&&browser==="chromium")await card.screenshot({path:"test-results/readme/"+domain+"-"+(patch?"after":"before")+".png",animations:"disabled",timeout:8000});
        }
        console.log("METRIC",patch,s.entity_id,JSON.stringify(report));
      }
    }
  }
  console.log("MATCHES",Array.from(changed));
  expect(changed.size).toBe(2);
});
