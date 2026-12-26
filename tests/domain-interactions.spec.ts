import { test, expect } from "@playwright/test";

const origin="http://127.0.0.1:8127";
const clientId=origin+"/";
test("isolated native switch and helper commands, visibility and editor preview",async({page,request})=>{
  test.setTimeout(120000);
  const user=await request.post(origin+"/api/onboarding/users",{data:{name:"Interaction Lab",username:"native_info_lab",password:"isolated-test-only-password",client_id:clientId,language:"en"}});
  expect(user.ok()).toBeTruthy();
  const token=await request.post(origin+"/auth/token",{form:{grant_type:"authorization_code",code:(await user.json()).auth_code,client_id:clientId}});
  expect(token.ok()).toBeTruthy();
  const data=await token.json();
  const auth={...data,hassUrl:origin,clientId,expires:Date.now()+data.expires_in*1000};
  const headers={Authorization:"Bearer "+data.access_token};
  await page.addInitScript(tokens=>localStorage.setItem("hassTokens",JSON.stringify(tokens)),auth);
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
    // Do not send a keyboard command while HA's onboarding modal still
    // owns focus (the hosted runner can keep it open during its transition).
    await expect(pendingHttp).toBeHidden();
  }
  const all:any[]=await (await request.get(origin+"/api/states",{headers})).json();
  const entities=[all.find(s=>s.entity_id.startsWith("switch.")&&["on","off"].includes(s.state)&&!s.attributes.assumed_state),all.find(s=>s.entity_id==="input_boolean.garage_open")];
  for(const state of entities){
    expect(state).toBeTruthy();
    await card.evaluate((el:any,id)=>el.setConfig({entity:id}),state.entity_id);
    const toggle=card.locator("ha-state-control-toggle").getByRole("switch");
    await expect(toggle).toBeVisible();
    const expected=state.state==="on"?"off":"on";
    await expect(card.locator("ha-more-info-info")).toHaveJSProperty("entityId",state.entity_id);
    await expect(card.locator("ha-more-info-info")).toHaveJSProperty("inert",false);
    await expect(toggle).toHaveAttribute("aria-checked",String(state.state==="on"));
    await toggle.focus();
    await expect(toggle).toBeFocused();
    const count=calls.length;
    console.log("Native command",state.entity_id,state.state,"→",expected);
    await toggle.press("Space");
    const command=()=>calls.slice(count).map(c=>[c.domain,c.service,c.service_data?.entity_id]);
    // Distinguish a missing keyboard event from a delayed backend update.
    await expect.poll(command,{timeout:15000,message:"Exactly one native command for "+state.entity_id}).toEqual([[state.entity_id.split(".")[0],"turn_"+expected,state.entity_id]]);
    await expect.poll(async()=> (await (await request.get(origin+"/api/states/"+state.entity_id,{headers})).json()).state,{timeout:15000,message:state.entity_id}).toBe(expected);
    expect(command()).toEqual([[state.entity_id.split(".")[0],"turn_"+expected,state.entity_id]]);
    await card.evaluate((el:any,id)=>el.setConfig({entity:id,show_control:false,show_state:false}),state.entity_id);
    await expect(toggle).toBeHidden();
    await expect(card.locator("ha-more-info-state-header")).toBeHidden();
    await card.evaluate((el:any,id)=>el.setConfig({entity:id}),state.entity_id);
    await expect(toggle).toBeVisible();
    await expect(card.locator("ha-more-info-state-header")).toBeVisible();
    const before=calls.length;
    await card.evaluate((el:any)=>el.preview=true);
    await expect(card.locator("ha-more-info-info")).toHaveJSProperty("inert",true);
    await page.waitForTimeout(100);
    expect(calls.length).toBe(before);
    await card.evaluate((el:any)=>el.preview=false);
  }
  // Reproduce a speed-only fan and then enable oscillation in this disposable HA.
  const fan="fan.nmic_test_fan";
  const setFan=async(oscillation:boolean)=>{
    const features=oscillation?51:49;
    const response=await request.post(origin+"/api/states/"+fan,{headers,data:{state:"on",
      attributes:{friendly_name:"NMIC Test Fan",percentage:80,percentage_step:10,
        supported_features:features,...(oscillation?{oscillating:false}:{})}}});
    expect(response.ok()).toBeTruthy();
    await expect.poll(()=>card.evaluate((el:any,id)=>el.hass.states[id]?.attributes.supported_features,fan)).toBe(features);
  };
  const configureFan=(buttons:boolean,menus=true)=>card.evaluate((el:any,config)=>el.setConfig(config),
    {entity:fan,show_state:false,details:"collapsed",show_buttons:buttons,show_secondary_controls:menus});
  const gap=async(buttons:boolean)=>{
    const control=card.locator(buttons?"more-info-fan .buttons ha-outlined-icon-button":"ha-state-control-fan-speed");
    const header=card.locator("ha-card > .card-actions");
    await expect(control).toBeVisible();
    await expect(header).toBeVisible();
    const padding=await card.locator("ha-more-info-info").evaluate(el=>
      parseFloat(getComputedStyle(el.shadowRoot!.querySelector(".content")!).paddingBottom));
    expect(padding).toBeGreaterThan(0);
    const measure=async()=>Math.round(await header.evaluate(el=>el.getBoundingClientRect().top) -
      await control.evaluate(el=>el.getBoundingClientRect().bottom));
    await expect.poll(measure).toBe(padding);
    console.log("Fan gap",buttons?"power":"slider",await measure(),"native padding",padding);
  };
  const beforeFan=calls.length;
  await setFan(false);
  for(const buttons of [true,false,true]){
    await configureFan(buttons);
    await expect(card.locator("more-info-fan .buttons")).toBeVisible({visible:buttons});
    await gap(buttons);
  }
  await setFan(true);
  const menu=card.locator("more-info-fan ha-control-select-menu").first();
  // The select container has its own .controls in a nested shadow root.
  const margin=()=>card.locator("more-info-fan").evaluate(el=>
    el.shadowRoot!.querySelector<HTMLElement>("div.controls")!.style.marginBottom);
  await expect(menu).toBeVisible();
  await expect.poll(margin).toBe("");
  await configureFan(true,false);
  await expect(menu).toBeHidden();
  await gap(true);
  await configureFan(true);
  await expect(menu).toBeVisible();
  await expect.poll(margin).toBe("");
  // The native menu must remain usable outside the shell. Trial-click its
  // last option without changing the fan, then dismiss it with the keyboard.
  const trigger=menu.locator('button[slot="trigger"]');
  await trigger.focus();
  await expect(trigger).toBeFocused();
  await trigger.press("Enter");
  const lastOption=menu.locator("ha-dropdown-item").last();
  await expect(lastOption).toBeVisible();
  await lastOption.click({trial:true});
  await page.keyboard.press("Escape");
  await expect(lastOption).toBeHidden();
  expect(calls.length).toBe(beforeFan);
  // The actual native camera wrapper has no top padding. The card must
  // preserve the unmodified HA header, unlike a padded controls view.
  const camera=all.find(s=>s.entity_id.startsWith("camera."));
  expect(camera).toBeTruthy();
  await card.evaluate((el:any,id)=>el.setConfig({entity:id,show_name:true}),camera.entity_id);
  const title=card.locator("h1.card-header");
  await expect(title).toBeVisible();
  await expect.poll(()=>card.evaluate(el=>{
    const heading=el.querySelector("h1.card-header");
    const content=el.querySelector("ha-more-info-info")?.shadowRoot?.querySelector(".content");
    return content&&heading ? {top:parseFloat(getComputedStyle(content).paddingBlockStart),hasHeaderPadding:parseFloat(getComputedStyle(heading).paddingBlockEnd)>0,override:(heading as HTMLElement).style.paddingBlockEnd} : null;
  })).toEqual({top:0,hasHeaderPadding:true,override:""});
  // Demo's full-featured vacuum uses the same native cleaning-by-area
  // action as Roborock. Opening the child must not start a cleaning task.
  const vacuum=all.find(s=>s.entity_id.startsWith("vacuum.") && s.entity_id.includes("ground_floor"));
  expect(vacuum).toBeTruthy();
  await card.evaluate((el:any,id)=>el.setConfig({entity:id,show_name:true}),vacuum.entity_id);
  await expect.poll(()=>title.evaluate(el=>getComputedStyle(el).paddingBlockEnd)).toBe("0px");
  const area=card.getByRole("button",{name:/Cleaning.*By area/i});
  await expect(area).toBeVisible({timeout:15000});
  const before=calls.length;
  await area.click();
  const dialog=page.locator("ha-more-info-dialog");
  const child=dialog.locator("ha-more-info-view-vacuum-clean-areas");
  await expect(child).toBeVisible({timeout:15000});
  await expect.poll(()=>child.evaluate((el:any)=>el.params?.entityId)).toBe(vacuum.entity_id);
  expect(calls.length).toBe(before);
  await expect(dialog.locator("ha-more-info-info")).toHaveCount(0);
  // Nested configure must remain entirely native: Back from the segment
  // mapping screen goes back to Clean areas, not the dashboard.
  await child.getByRole("button",{name:"Configure",exact:true}).click();
  const mapping=dialog.locator("ha-more-info-view-vacuum-segment-mapping");
  await expect(mapping).toBeVisible({timeout:15000});
  await dialog.locator("ha-icon-button-prev").click();
  await expect(child).toBeVisible();
  await expect(mapping).toHaveCount(0);
  // Back from the first child returns directly to the dashboard.
  await dialog.locator("ha-icon-button-prev").click();
  await expect(dialog).toBeHidden();
  await expect(area).toBeVisible();
  expect(calls.length).toBe(before);
  // The same native dialog instance opened normally must not retain the
  // card navigation adapter, even for the same entity.
  await card.evaluate((el,id)=>el.dispatchEvent(new CustomEvent("hass-more-info",{detail:{entityId:id},bubbles:true,composed:true})),vacuum.entity_id);
  await expect(dialog.locator("ha-more-info-info")).toHaveJSProperty("entityId",vacuum.entity_id);
  await dialog.getByRole("button",{name:/Cleaning.*By area/i}).click();
  await expect(child).toBeVisible();
  await dialog.locator("ha-icon-button-prev").click();
  await expect(dialog.locator("ha-more-info-info")).toHaveJSProperty("entityId",vacuum.entity_id);
  await expect(child).toHaveCount(0);
  expect(calls.length).toBe(before);

  // The actual Assist component calls scrollIntoView on the newest bubble.
  // Place its composer in view on a scrollable dashboard, so an unscoped
  // block:start scroll would visibly move the page.
  await dialog.getByRole("button",{name:"Close",exact:true}).click();
  await expect(dialog).toBeHidden();
  const conversation=all.find(s=>s.entity_id.startsWith("conversation."));
  expect(conversation).toBeTruthy();
  await card.evaluate((el:any,id)=>{
    el.style.marginBlock="900px";
    el.setConfig({entity:id,show_name:true});
  },conversation.entity_id);
  const chat=card.locator("ha-assist-chat");
  const input=chat.getByRole("textbox");
  await expect(input).toBeVisible({timeout:15000});
  await input.click();
  await input.pressSequentially("native info card test nonsense");
  await input.evaluate(el=>el.scrollIntoView({block:"center"}));
  await page.waitForTimeout(300);
  const top=await card.evaluate(el=>el.getBoundingClientRect().top);
  await chat.getByRole("button",{name:"Send text",exact:true}).click();
  await expect(chat.locator(".message.user")).toContainText("native info card test nonsense");
  await expect(chat.locator(".message.hass").last()).not.toContainText("How can I assist?");
  await page.waitForTimeout(800);
  expect(Math.abs(await card.evaluate(el=>el.getBoundingClientRect().top)-top)).toBeLessThanOrEqual(2);
  // A second request uses newly rendered bubbles, not just the first one.
  await input.fill("second test nonsense");
  await input.evaluate(el=>el.scrollIntoView({block:"center"}));
  await page.waitForTimeout(300);
  const secondTop=await card.evaluate(el=>el.getBoundingClientRect().top);
  await input.press("Enter");
  await expect(chat.locator(".message.user").last()).toContainText("second test nonsense");
  await expect(chat.locator(".message.hass")).toHaveCount(3);
  await page.waitForTimeout(800);
  expect(Math.abs(await card.evaluate(el=>el.getBoundingClientRect().top)-secondTop)).toBeLessThanOrEqual(2);
  await expect.poll(()=>chat.evaluate(el=>{
    const messages=el.shadowRoot?.querySelector(".messages");
    return messages ? messages.scrollHeight-messages.clientHeight : null;
  })).toBe(0);
  // Ordinary native dialogs are not patched, and removing the card
  // restores its original bubble methods even if a reference survives.
  const bubble=await chat.locator(".message.user").last().elementHandle();
  expect(await bubble!.evaluate(el=>Object.hasOwn(el,"scrollIntoView"))).toBe(true);
  await card.evaluate((el,id)=>el.dispatchEvent(new CustomEvent("hass-more-info",{detail:{entityId:id},bubbles:true,composed:true})),conversation.entity_id);
  const normalChat=dialog.locator("ha-assist-chat");
  await expect(normalChat.locator(".message")).toBeVisible();
  expect(await normalChat.locator(".message").evaluate(el=>Object.hasOwn(el,"scrollIntoView"))).toBe(false);
  await card.evaluate((el:any,id)=>el.setConfig({entity:id}),vacuum.entity_id);
  expect(await bubble!.evaluate(el=>Object.hasOwn(el,"scrollIntoView"))).toBe(false);

});
