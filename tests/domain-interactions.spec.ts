import { test, expect } from "@playwright/test";

const origin="http://127.0.0.1:8127";
const clientId=origin+"/";
test("isolated native switch and helper commands, visibility and editor preview",async({page,request})=>{
  test.setTimeout(60000);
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
});
