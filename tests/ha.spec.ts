import { test, expect, type Page } from '@playwright/test';

const origin = process.env.HA_URL ?? 'http://127.0.0.1:8127';
if (origin !== 'http://127.0.0.1:8127') throw Error('HA tests only operate on the isolated loopback lab.');
const clientId = origin + '/';
let auth: Record<string, unknown>;

test.beforeAll(async ({request}) => {
  const onboarding = await request.get(origin+'/api/onboarding');
  expect(onboarding.ok(), 'Start a fresh isolated HA test instance').toBeTruthy();
  const steps: {step:string;done:boolean}[] = await onboarding.json();
  const user = await request.post(origin+'/api/onboarding/users',{data:{
    name:'Native Info Lab',username:'native_info_lab',password:'isolated-test-only-password',client_id:clientId,language:'en',
  }});
  expect(user.ok(), 'Create disposable lab user').toBeTruthy();
  const code=(await user.json()).auth_code;
  const token=await request.post(origin+'/auth/token',{form:{grant_type:'authorization_code',code,client_id:clientId}});
  expect(token.ok()).toBeTruthy();
  const data=await token.json();
  auth={...data,hassUrl:origin,clientId,expires:Date.now()+data.expires_in*1000};
  const headers={Authorization:'Bearer '+data.access_token};
  for (const [step,body] of [['core_config',{}],['analytics',{}],['integration',{client_id:clientId,redirect_uri:clientId}]] as const) {
    if (steps.find(value=>value.step===step)?.done) continue;
    const response=await request.post(origin+'/api/onboarding/'+step,{headers,data:body});
    expect(response.ok(),step).toBeTruthy();
  }
});

async function openDashboard(page: Page) {
  await page.addInitScript(tokens => localStorage.setItem('hassTokens',JSON.stringify(tokens)),auth);
  await page.goto(origin+'/native-info-lab/lab');
  await expect(page.locator('native-more-info-card')).toHaveCount(3,{timeout:25000});
  await expect(page.locator('native-more-info-card ha-more-info-info')).toHaveCount(3,{timeout:15000});
  await expect(page.locator('native-more-info-card ha-state-control-cover')).toHaveCount(3,{timeout:15000});
  // HA 2026.12 requires confirmation of the explicitly configured lab port.
  const pendingHttp=page.getByRole('dialog',{name:'Confirm new HTTP server configuration'});
  if(await pendingHttp.waitFor({state:'visible',timeout:3000}).then(()=>true,()=>false)){
    await page.getByRole('button',{name:'Confirm',exact:true}).click({timeout:5000});
    await expect(pendingHttp).toBeHidden();
  }
}
test('real HA: cold start, native controls, correct state and interaction',async ({page,request})=>{
  test.setTimeout(90000);
  const errors: string[]=[];page.on('pageerror',err=>errors.push(err.message));
  // Capture structured rejections, which Chromium can report merely as 'Object'.
  await page.addInitScript(() => {
    window.addEventListener('unhandledrejection', event => {
      console.error('LAB_UNHANDLED_REJECTION', JSON.stringify(event.reason));
    });
  });
  const rejections: string[]=[];
  page.on('console',message=>{if(message.text().startsWith('LAB_UNHANDLED_REJECTION'))rejections.push(message.text());});
  const commands: Record<string,unknown>[]=[];
  const failedCommands: unknown[]=[];
  page.on('websocket', ws => {
    const sent=new Map<number,string>();
    ws.on('framesent',frame=>{try {const msg=JSON.parse(String(frame.payload));if(typeof msg.id==='number')sent.set(msg.id,msg.type);if(msg.type==='call_service'&&msg.domain==='cover')commands.push({service:msg.service,service_data:msg.service_data,target:msg.target});} catch { /* ignore non-JSON */ }});
    ws.on('framereceived',frame=>{try {const payload=JSON.parse(String(frame.payload));for(const msg of Array.isArray(payload)?payload:[payload])if(msg.type==='result'&&msg.success===false)failedCommands.push({type:sent.get(msg.id),error:msg.error});}catch { /* ignore non-JSON */ }});
  });
  await openDashboard(page);
  const headers={Authorization:'Bearer '+auth.access_token};
  const controls=page.locator('native-more-info-card ha-state-control-cover');
  const first=page.locator('native-more-info-card').first();
  const firstControl=await controls.first().elementHandle();
  const cards=page.locator('native-more-info-card');
  await expect(first.getByRole('heading',{name:'Lab Shutter',exact:true})).toHaveCount(0);
  await expect(cards.nth(1).getByRole('heading',{name:'Lab Gate',exact:true})).toBeVisible();
  await expect(cards.nth(2).getByRole('heading',{name:'Lab Shutter',exact:true})).toHaveCount(0);
  // Compare the supported slotted native header to ha-card's built-in
  // header. Only the duplicate bottom padding should differ.
  const titleCard=cards.nth(1);
  const titleGeometry=await titleCard.evaluate(async(el:any)=>{
    const shell=el.querySelector("ha-card")!;
    const title=shell.querySelector("h1.card-header")!;
    const native=el.querySelector("ha-more-info-info")!;
    const content=native.shadowRoot!.querySelector(".content")!;
    const read=(heading:Element)=>{
      const css=getComputedStyle(heading);
      return {color:css.color,fontFamily:css.fontFamily,fontSize:css.fontSize,fontWeight:css.fontWeight,lineHeight:css.lineHeight,
        top:css.paddingTop,left:css.paddingLeft,bottom:parseFloat(css.paddingBottom),
        gap:Math.round(content.getBoundingClientRect().top-heading.getBoundingClientRect().bottom),
        nativeTop:parseFloat(getComputedStyle(content).paddingTop)};
    };
    const compact=read(title);
    // Detached title temporarily replaced by HA's standard property on a
    // disposable lab card, then restored before any further assertions.
    title.remove();shell.header="Lab Gate";
    await shell.updateComplete;
    const standard=read(shell.shadowRoot!.querySelector("h1.card-header")!);
    shell.header="";shell.prepend(title);
    await shell.updateComplete;
    return {compact,standard};
  });
  const {bottom:compactBottom,...compactStyle}=titleGeometry.compact;
  const {bottom:standardBottom,...standardStyle}=titleGeometry.standard;
  expect(compactBottom).toBe(0);
  expect(standardBottom).toBeGreaterThan(0);
  expect(compactStyle).toEqual(standardStyle);
  await titleCard.evaluate((el:any)=>el.setConfig({entity:"cover.lab_gate",show_name:true,name:"Custom gate"}));
  await expect(titleCard.getByRole("heading",{name:"Custom gate",exact:true})).toBeVisible();
  await titleCard.evaluate((el:any)=>{el.style.width="230px";el.setConfig({entity:"cover.lab_gate",show_name:true,name:"VeryLongUnbrokenCustomGateNameThatMustWrap"});});
  await expect.poll(()=>titleCard.locator("h1.card-header").evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
  await titleCard.evaluate((el:any)=>{el.style.removeProperty("width");el.setConfig({entity:"cover.lab_gate",show_name:true});});
  if (process.env.CAPTURE_README === "1") {
    await page.setViewportSize({width:1440,height:1100});
    await page.emulateMedia({colorScheme:"light"});
    await first.evaluate((el:any)=>el.setConfig({entity:"cover.lab_shutter",show_name:true,name:"Living room",show_favorites:false}));
    await titleCard.evaluate((el:any)=>el.setConfig({entity:"cover.lab_gate",show_name:true,name:"Driveway gate",show_favorites:false}));
    await cards.nth(2).evaluate((el:any)=>el.setConfig({entity:"cover.lab_shutter",show_name:true,name:"Bedroom",show_state:false,show_buttons:false,show_favorites:false}));
    await expect(cards.nth(2).getByRole("heading",{name:"Bedroom"})).toBeVisible();
    await expect(cards.nth(2).locator("ha-more-info-cover-buttons")).toBeHidden();
    await page.waitForTimeout(1000);
    const boxes=await Promise.all([0,1,2].map(i=>cards.nth(i).locator("ha-card").boundingBox()));
    if(boxes.some(b=>!b))throw Error("Screenshot cards not visible");
    const present=boxes.map(b=>b!);
    const x=Math.floor(Math.min(...present.map(b=>b.x))-8);
    const y=Math.floor(Math.min(...present.map(b=>b.y))-8);
    const right=Math.ceil(Math.max(...present.map(b=>b.x+b.width))+8);
    const bottom=Math.ceil(Math.max(...present.map(b=>b.y+b.height))+8);
    await page.screenshot({path:"docs/images/cover-gallery.png",clip:{x,y,width:right-x,height:bottom-y},animations:"disabled"});
    await first.evaluate((el:any)=>el.setConfig({entity:"cover.lab_shutter"}));
    await titleCard.evaluate((el:any)=>el.setConfig({entity:"cover.lab_gate",show_name:true}));
    await cards.nth(2).evaluate((el:any)=>el.setConfig({entity:"cover.lab_shutter"}));
  }
  const initial=await request.get(origin+'/api/states/cover.lab_shutter',{headers});
  expect((await initial.json()).attributes.current_position).toBe(65);
  // First exercise an actual native button, then the native keyboard slider.
  await first.getByRole('button',{name:'Open cover',exact:true}).click();
  await expect.poll(async()=>{const r=await request.get(origin+'/api/states/cover.lab_shutter',{headers});return (await r.json()).attributes.current_position;},{timeout:10000}).toBe(100);
  expect(await controls.first().evaluate((el,old)=>el===old,firstControl)).toBeTruthy();
  expect(commands).toHaveLength(1);
  const slider=first.getByRole('slider',{name:'Position'});
  await expect(slider).toBeVisible();
  await slider.focus();
  await slider.press('Home');
  await expect.poll(async()=>{const r=await request.get(origin+'/api/states/cover.lab_shutter',{headers});return (await r.json()).attributes.current_position;},{timeout:10000,message:'Native keyboard command '+JSON.stringify(commands)}).toBe(0);
  expect(commands).toHaveLength(2);
  const gate=await request.get(origin+'/api/states/cover.lab_gate',{headers});
  expect((await gate.json()).attributes.current_position).toBe(25);
  for(const viewport of [{width:375,height:812},{width:1440,height:900}]){
    await page.setViewportSize(viewport);
    // Compare each native control against its containing card boundaries.
    await expect.poll(async()=>page.locator('native-more-info-card').evaluateAll(cards=>cards.every(card=>{
      const view=card.querySelector('ha-card'); if(!view)return false;
      const r=view.getBoundingClientRect();return r.width>0&&r.right<=window.innerWidth+2;
    }))).toBeTruthy();
  }
  // Reproduce a narrow grid cell on a wide viewport; viewport-only checks
  // miss overflow when the native control's preferred width is 300px.
  for(const width of [480,320,246,180,480]){
    await first.evaluate((el:HTMLElement,width)=>{el.style.width=width+"px";},width);
    await expect.poll(async()=>first.evaluate((el:HTMLElement)=>{
      const card=el.querySelector("ha-card")!.getBoundingClientRect();
      const native=el.querySelector("ha-more-info-info")!;
      const cover=native.shadowRoot!.querySelector("more-info-content")!.shadowRoot!.querySelector("more-info-cover")!;
      const control=cover.shadowRoot!.querySelector("ha-state-control-cover")!.shadowRoot!.querySelector(".control")!;
      const rect=control.getBoundingClientRect();
      return rect.width>0 && rect.left>=card.left-1 && rect.right<=card.right+1 && Math.abs(rect.width-rect.height)<1;
    }),{message:"native graphical control fits "+width+"px"}).toBeTruthy();
    await expect(first.getByRole("button",{name:"Stop cover",exact:true})).toBeVisible();
  }
  await first.evaluate((el:HTMLElement)=>el.style.removeProperty("width"));
  expect(await controls.first().evaluate((el,old)=>el===old,firstControl)).toBeTruthy();
  // Check real native spacing in intrinsic flow. Hiding a trailing
  // component must not leave the original inter-component margin behind.
  const geometry=async(card: ReturnType<Page["locator"]>)=>card.evaluate(el=>{
    const shell=el.querySelector("ha-card")!;
    const content=el.querySelector("ha-more-info-info")!.shadowRoot!.querySelector(".content")!;
    const cover=content.querySelector("more-info-content")!.shadowRoot!.querySelector("more-info-cover")!;
    const stack=cover.shadowRoot!.querySelector(".controls")!;
    const children=Array.from(stack.children);
    const visible=children.filter(child=>getComputedStyle(child).display!=="none");
    const top=visible[0]?.getBoundingClientRect().top;
    const bottom=visible.at(-1)?.getBoundingClientRect().bottom;
    const rect=shell.getBoundingClientRect(),nativeStyle=getComputedStyle(content);
    return {
      top:top===undefined?null:Math.round(top-rect.top),
      bottom:bottom===undefined?null:Math.round(rect.bottom-bottom),
      paddingTop:parseFloat(nativeStyle.paddingTop),paddingBottom:parseFloat(nativeStyle.paddingBottom),
      borderTop:parseFloat(getComputedStyle(shell).borderTopWidth),
      borderBottom:parseFloat(getComputedStyle(shell).borderBottomWidth),
      lastMargin:visible.length?getComputedStyle(visible.at(-1)!).marginBottom:null,
      inlinePadding:(shell as HTMLElement).style.padding,
      scroll:[shell,...Array.from(shell.children)].some(el=>["auto","scroll"].includes(getComputedStyle(el).overflowY)),
    };
  });
  const spacingCard=cards.nth(1);
  for(const width of [246,480]){
    await spacingCard.evaluate((el:HTMLElement,width)=>{el.style.width=width+"px";},width);
    for(const flags of [
      {show_control:true,show_buttons:true,show_favorites:false},
      {show_control:true,show_buttons:false,show_favorites:false},
      {show_control:false,show_buttons:true,show_favorites:false},
      {show_control:true,show_buttons:true,show_favorites:true},
    ]){
      await spacingCard.evaluate((el:any,flags)=>el.setConfig({entity:"cover.lab_gate",show_state:false,...flags}),flags);
      await expect.poll(async()=>{const g=await geometry(spacingCard);return {
        top:g.top===g.paddingTop+g.borderTop,bottom:g.bottom===g.paddingBottom+g.borderBottom,
        margin:g.lastMargin,padding:g.inlinePadding,scroll:g.scroll,
      };}).toEqual({top:true,bottom:true,margin:"0px",padding:"",scroll:false});
      if(flags.show_favorites) {
        await expect.poll(()=>spacingCard.locator("ha-more-info-cover-buttons").evaluate(el=>({inline:(el as HTMLElement).style.marginBottom,computed:getComputedStyle(el).marginBottom}))).toEqual({inline:"",computed:"24px"});
      }
    }
  }
  // Compare to HA's own card-content inset, including a live theme change.
  const inset=(card:typeof spacingCard)=>card.locator("ha-more-info-info .content").first()
    .evaluate(el=>getComputedStyle(el).paddingInlineStart);
  const ownPadding=()=>spacingCard.locator("ha-card > .card-content").first()
    .evaluate(el=>getComputedStyle(el).paddingInlineStart);
  const dialogPadding=await inset(spacingCard);
  const neighborPadding=await inset(first);
  await spacingCard.evaluate((el:any)=>{
    el.style.width="184px";
    el.setConfig({entity:"cover.lab_gate",show_state:false,show_buttons:false,show_favorites:false});
  });
  const control=spacingCard.locator("ha-state-control-cover .control");
  await expect.poll(()=>inset(spacingCard)).toBe(await ownPadding());
  await expect(control).toHaveCSS("width","150px");
  // HA reserves screen insets at the dashboard edge. Keep nested controls
  // aware of them without adding a second inset inside the card.
  for (const bottom of ["34px","48px","0px"]) {
    await spacingCard.evaluate((el,v)=>el.style.setProperty("--safe-area-inset-bottom",v),bottom);
    await expect(spacingCard.locator("ha-more-info-info .content").first()).toHaveCSS("padding-bottom",await ownPadding());
    expect(await control.evaluate(el=>getComputedStyle(el).getPropertyValue("--safe-area-inset-bottom").trim())).toBe(bottom);
    await expect(spacingCard.locator("ha-card").first()).toHaveCSS("height","184px");
  }
  await spacingCard.evaluate(el=>el.style.removeProperty("--safe-area-inset-bottom"));
  await spacingCard.evaluate(el=>el.style.setProperty("--ha-space-4","18px"));
  await expect.poll(()=>inset(spacingCard)).toBe("18px");
  await expect(control).toHaveCSS("width","146px");
  expect(await inset(first)).toBe(neighborPadding);
  await spacingCard.evaluate((el:any)=>{
    el.style.removeProperty("--ha-space-4");
    el.style.removeProperty("width");
    el.setConfig({entity:"cover.lab_gate",show_name:true});
  });
  await expect.poll(()=>inset(spacingCard)).toBe(dialogPadding);
  // Toggle visibility on actual native components, without recreating them.
  const gateCard=cards.nth(1);
  const oldGate=await gateCard.locator("ha-state-control-cover").elementHandle();
  await gateCard.evaluate((el:any)=>el.setConfig({entity:"cover.lab_gate",show_buttons:false,show_favorites:false}));
  await expect(gateCard.locator("ha-more-info-cover-buttons")).toBeHidden();
  await expect(gateCard.locator("ha-more-info-cover-favorite-positions")).toBeHidden();
  await expect(gateCard.locator("ha-state-control-cover")).toBeVisible();
  await gateCard.evaluate((el:any)=>el.setConfig({entity:"cover.lab_gate",show_state:false,show_control:false}));
  await expect(gateCard.locator("ha-more-info-state-header")).toBeHidden();
  await expect(gateCard.locator("ha-state-control-cover")).toBeHidden();
  await expect(gateCard.locator("ha-more-info-cover-buttons")).toBeVisible();
  await gateCard.evaluate((el:any)=>el.setConfig({entity:"cover.lab_gate",show_name:true}));
  await expect(gateCard.locator("ha-more-info-state-header")).toBeVisible();
  await expect(gateCard.locator("ha-state-control-cover")).toBeVisible();
  await expect(gateCard.locator("ha-more-info-cover-favorite-positions")).toBeVisible();
  expect(await gateCard.locator("ha-state-control-cover").evaluate((el,old)=>el===old,oldGate)).toBeTruthy();
  // Stop-capable shutters honor the explicit opt-out. The native slider remains operable.
  await first.evaluate((el:any)=>el.setConfig({entity:"cover.lab_shutter",show_buttons:false}));
  await expect(first.locator("ha-more-info-cover-buttons")).toBeHidden();
  await expect(slider).toBeVisible();
  await slider.focus();
  await slider.press('End');
  await expect.poll(async()=>{const r=await request.get(origin+'/api/states/cover.lab_shutter',{headers});return (await r.json()).attributes.current_position;},{timeout:10000}).toBe(100);
  expect(commands).toHaveLength(3);
  await first.evaluate((el:any)=>el.setConfig({entity:"cover.lab_shutter"}));
  await expect(first.getByRole("button",{name:"Stop cover",exact:true})).toBeVisible();
  expect(await controls.first().evaluate((el,old)=>el===old,firstControl)).toBeTruthy();
  // Actual HA editor, not just the mocked form. The lab dashboard is YAML,
  // so create an independent storage-mode test dashboard using HA's own API.
  await first.evaluate(async (el:any)=>{
    await el.hass.callWS({type:"lovelace/dashboards/create",title:"Editor Lab",url_path:"editor-lab",mode:"storage",show_in_sidebar:false,require_admin:true});
    await el.hass.callWS({type:"lovelace/config/save",url_path:"editor-lab",config:{views:[{title:"Editor",type:"masonry",cards:[{type:"custom:native-more-info-card",entity:"cover.lab_shutter"}]}]}});
  });
  await page.goto(origin+"/editor-lab/0?edit=1");
  await expect(page.locator("native-more-info-card")).toHaveCount(1,{timeout:15000});
  await page.getByRole("button",{name:"Edit",exact:true}).click();
  const editor=page.locator("native-more-info-card-editor");
  await expect(editor).toHaveCount(1);
  await expect(editor.getByText("Show name",{exact:true})).toBeVisible();
  await expect(editor.getByText("Show action buttons",{exact:true})).toBeVisible();
  await expect(editor.getByText("Show favorite positions",{exact:true})).toBeVisible();
  const form=editor.locator("ha-form.card-selection");
  const setView=async(view:string)=>form.evaluate((el:any,v)=>{
    el.dispatchEvent(new CustomEvent("value-changed",{detail:{value:{...el.data,view:v}}}));
  },view);
  await expect(editor.locator("ha-selector-select")).toHaveCount(2);
  await setView("details");
  const sample=page.locator("hui-dialog-edit-card native-more-info-card");
  await expect(sample.locator("ha-more-info-details")).toHaveJSProperty("inert",true);
  await expect(sample.locator("ha-more-info-info,.card-actions")).toHaveCount(0);
  await expect(editor.locator("ha-selector-select")).toHaveCount(1);
  const zoomField=editor.getByRole("spinbutton",{name:"Zoom",exact:true});
  await expect(zoomField).toHaveValue("100");
  await expect(editor.locator('ha-input[label="Zoom"][hint]')).toHaveCount(0);
  await zoomField.fill("80");
  await zoomField.press("Enter");
  await expect(sample.locator("ha-card")).toHaveCSS("zoom","0.8");
  await setView("info");
  await expect(sample.locator("ha-more-info-info")).toHaveJSProperty("inert",true);
  await expect(sample.locator("ha-card")).toHaveCSS("zoom","0.8");
  await expect(editor.locator("ha-selector-select")).toHaveCount(2);
  await zoomField.fill("");
  await zoomField.blur();
  await expect(zoomField).toHaveValue("100");
  const previewShell=sample.locator("ha-card");
  const originalViewport=page.viewportSize()!;
  for (const width of [originalViewport.width,390]) {
    await page.setViewportSize({width,height:originalViewport.height});
    await expect(zoomField).toHaveValue("100");
    await zoomField.scrollIntoViewIfNeeded();
    const fieldTop=await zoomField.evaluate(el=>el.getBoundingClientRect().top);
    const normalHeight=await previewShell.evaluate(el=>el.getBoundingClientRect().height);
    await zoomField.fill("4");
    await expect(previewShell).toHaveCSS("zoom","1");
    await zoomField.fill("40");
    await zoomField.press("Enter");
    await expect(previewShell).toHaveCSS("zoom","0.4");
    await expect.poll(()=>previewShell.evaluate(el=>el.getBoundingClientRect().height)).toBeLessThan(normalHeight);
    await expect(sample.locator("ha-more-info-info")).toHaveJSProperty("inert",true);
    await expect(zoomField).toBeInViewport();
    await expect.poll(()=>zoomField.evaluate((el,top)=>Math.abs(el.getBoundingClientRect().top-top),fieldTop)).toBeLessThanOrEqual(16);
    await zoomField.fill("");
    await zoomField.blur();
    await expect(previewShell).toHaveCSS("zoom","1");
    await expect(zoomField).toHaveValue("100");
  }
  await page.setViewportSize(originalViewport);
  const nameSwitch=editor.locator("ha-selector-boolean").filter({hasText:"Show name"});
  const nameInput=editor.locator("ha-selector-text input");
  await expect(nameInput).toHaveCount(0);
  await nameSwitch.locator("ha-switch").click();
  await expect(nameInput).toBeVisible();
  await expect(nameInput).toHaveAttribute("placeholder","Lab Shutter");
  await expect(nameInput).toHaveValue("");
  await nameInput.fill("Office shutter");
  await expect(page.locator("hui-dialog-edit-card native-more-info-card").getByRole("heading",{name:"Office shutter",exact:true})).toBeVisible();
  await nameInput.fill("");
  await expect(page.locator("hui-dialog-edit-card native-more-info-card").getByRole("heading",{name:"Lab Shutter",exact:true})).toBeVisible();
  await nameInput.fill("Office shutter");
  if (process.env.CAPTURE_README === "1" || process.env.CAPTURE_EDITOR === "1") {
    const previous=page.viewportSize()!;
    const output=process.env.CAPTURE_EDITOR === "1" ? "ci-evidence" : "docs/images";
    const dialog=page.locator("hui-dialog-edit-card");
    const previewCard=dialog.locator("native-more-info-card ha-card").first();
    // Only the disposable lab is used here. Drive the editor through the same
    // form event as the selectors, and capture the actual HA dialog and card.
    const choose=async(details:string, showName=true, showState=true)=>{
      await editor.locator("ha-form.card-options").evaluate((form:any,patch)=>{
        form.dispatchEvent(new CustomEvent("value-changed",{detail:{value:{...form.data,...patch}}}));
      },{details,show_name:showName,show_state:showState});
    };
    await page.setViewportSize({width:1440,height:1200});
    await page.mouse.move(0,0);
    await nameInput.blur();
    await choose("collapsed");
    await expect(previewCard.locator(".card-actions")).toBeVisible();
    await expect(editor.locator("ha-selector-select").last()).toBeInViewport({ratio:1});
    await expect(previewCard).toBeInViewport({ratio:1});
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    await page.screenshot({path:output+"/card-editor.png",animations:"disabled"});
    const surface=dialog.locator("ha-dialog wa-dialog [part~=dialog]").first();
    if (await surface.isVisible()) {
      await surface.screenshot({path:output+"/card-editor-dialog.png",animations:"disabled"});
    }
    const toggle=previewCard.locator("ha-expansion-panel.card-actions #summary, div.card-actions > ha-button");
    const yaml=previewCard.locator(".card-actions ha-icon-button[aria-pressed]");
    const lists=previewCard.locator("ha-more-info-details ha-grouped-list");
    await toggle.click();
    await expect(lists).toHaveCount(2);
    await yaml.click();
    await expect(previewCard.locator("ha-yaml-editor")).toHaveJSProperty("readOnly",true);
    await yaml.click();
    await expect(lists).toHaveCount(2);
    expect(await editor.locator("ha-form.card-options").evaluate((f:any)=>f.data.details)).toBe("collapsed");
    await expect(previewCard.locator("ha-more-info-info")).toHaveJSProperty("inert",true);
    await toggle.click();
    await expect(previewCard.locator("ha-more-info-details")).toHaveCount(0);
    expect(commands).toHaveLength(3);
    await page.setViewportSize({width:1440,height:1640});
    await choose("collapsed",false,false);
    await expect(previewCard.locator("h1.card-header")).toHaveCount(0);
    await expect(previewCard.locator("ha-more-info-state-header")).toBeHidden();
    await previewCard.screenshot({path:output+"/details-collapsed.png",animations:"disabled"});
    await choose("expanded",false,false);
    await expect(previewCard.locator("ha-more-info-details ha-grouped-list")).toHaveCount(2);
    await expect(previewCard.getByText("cover.lab_shutter",{exact:true})).toBeVisible();
    await previewCard.screenshot({path:output+"/details-expanded.png",animations:"disabled"});
    await choose("hidden");
    await expect(previewCard.locator(".card-actions")).toHaveCount(0);
    await expect(nameInput).toHaveValue("Office shutter");
    await page.setViewportSize(previous);
  }
  const buttonSwitch=editor.locator("ha-selector-boolean").filter({hasText:"Show action buttons"});
  const detailsField=editor.locator("ha-selector-select ha-picker-field").last();
  await expect(detailsField).toHaveJSProperty("hideClearIcon",true);
  await expect(detailsField.getByRole("button",{name:"Clear",exact:true})).toHaveCount(0);
  const previewButtons=page.locator("hui-dialog-edit-card native-more-info-card ha-more-info-cover-buttons");
  for (const visible of [false,true,false]) {
    await buttonSwitch.locator("ha-switch").click();
    await expect(previewButtons).toBeVisible({visible});
    await expect(editor.locator("ha-alert")).toHaveCount(0);
  }
  await page.getByRole("button",{name:"Save",exact:true}).click();
  await page.getByRole("button",{name:"Done",exact:true}).click();
  await expect(page.locator("native-more-info-card ha-more-info-cover-buttons")).toBeHidden();
  await expect(page.locator("native-more-info-card").getByRole("heading",{name:"Office shutter",exact:true})).toBeVisible();
  await expect(page.locator("native-more-info-card ha-state-control-cover")).toBeVisible();
  expect(commands).toHaveLength(3);
  // Actual Sections layout, including an old undersized fixed row and the
  // same six-column card using auto height. Never operate a real entity.
  await page.locator("native-more-info-card").evaluate(async(el:any)=>{
    await el.hass.callWS({type:"lovelace/config/save",url_path:"editor-lab",config:{views:[{title:"Sections",type:"sections",sections:[{type:"grid",cards:[
      {type:"custom:native-more-info-card",entity:"cover.lab_shutter",show_state:false,show_favorites:false,grid_options:{columns:6,rows:1}},
      {type:"custom:native-more-info-card",entity:"cover.lab_shutter",show_state:false,show_favorites:false,grid_options:{columns:6,rows:"auto"}}
    ]}]}]}});
  });
  await page.goto(origin+"/editor-lab/0");
  const sectionCards=page.locator("native-more-info-card");
  await expect(sectionCards).toHaveCount(2,{timeout:15000});
  await expect(sectionCards.locator("ha-state-control-cover")).toHaveCount(2);
  const checkContainment=()=>sectionCards.evaluateAll(cards=>cards.map(card=>{
    const shell=card.querySelector("ha-card")!.getBoundingClientRect();
    // Check the actual outer grid cell, not hui-card (which can itself
    // overflow a too-short cell). Edit mode inserts an extra wrapper.
    let element:Element|null=card;
    while(element && !(element.classList.contains("card") && element.parentElement?.classList.contains("container"))) {
      element=element.parentElement || ((element.getRootNode() as ShadowRoot).host??null);
    }
    if(!element)throw Error("HA grid cell not found");
    const grid=element.getBoundingClientRect();
    const shellEl=card.querySelector("ha-card")!;
    // Card and every visible native control must fit; no scrolling or
    // clipping at any wrapper. Actual min_rows is derived from content.
    const native=card.querySelector("ha-more-info-info")!;
    const cover=native.shadowRoot!.querySelector("more-info-content")!.shadowRoot!.querySelector("more-info-cover")!;
    const children=Array.from(cover.shadowRoot!.querySelector(".controls")!.children).filter(el=>getComputedStyle(el).display!=="none");
    const fitsChildren=children.every(el=>el.getBoundingClientRect().bottom<=shell.bottom+1);
    const overflow=[card,shellEl,...Array.from(shellEl.children)].some(el=>["auto","scroll","hidden"].includes(getComputedStyle(el).overflowY) && getComputedStyle(el).display!=="none");
    return {fits:shell.bottom<=grid.bottom+2&&shell.top>=grid.top-2&&shell.width<=grid.width+2&&fitsChildren&&!overflow, height:shell.height, gridHeight:grid.height, controlHeight:native.getBoundingClientRect().height};
  }));
  await expect.poll(async()=> (await checkContainment()).map(x=>x.fits)).toEqual([true,true]);
  await expect.poll(async()=>sectionCards.first().evaluate((el:any)=>el.getGridOptions().min_rows)).toBeGreaterThan(1);
  // The allocated cell may round up to a whole row. Its contents must
  // retain their natural dimensions even when the background grows.
  for(const viewport of [{width:375,height:812},{width:1440,height:900}]){
    await page.setViewportSize(viewport);
    await expect.poll(async()=>{
      const [fixed,auto]=await checkContainment();
      return fixed.fits && auto.fits && Math.abs(fixed.height-fixed.gridHeight)<1 &&
        Math.abs(fixed.controlHeight-auto.controlHeight)<1 && fixed.height>=auto.height-1;
    }).toBe(true);
  }
  await page.goto(origin+"/editor-lab/0?edit=1");
  await expect(sectionCards.locator("ha-state-control-cover")).toHaveCount(2,{timeout:15000});
  // Preview should use the same native graphical controls but be inert.
  await expect.poll(()=>sectionCards.locator("ha-more-info-info").evaluateAll(els=>els.every(el=>(el as HTMLElement).inert))).toBeTruthy();
  await expect.poll(async()=> (await checkContainment()).map(x=>x.fits)).toEqual([true,true]);
  const preview=sectionCards.first().locator("ha-more-info-info");
  await preview.locator("ha-more-info-cover-buttons ha-control-button").first().evaluate((el:HTMLElement)=>el.click());
  expect(commands).toHaveLength(3);
  // Native Layout editor has a detached probe, so exercise actual picker
  // constraints after its preview renders, width changes, and visibility changes.
  const editCard=page.locator("hui-card-edit-mode").filter({has:sectionCards}).first();
  await editCard.hover();
  await editCard.getByRole("button",{name:"Edit card",exact:true}).click();
  await page.getByRole("tab",{name:"Layout"}).click();
  const picker=page.locator("ha-grid-size-picker");
  const dialogCard=page.locator("hui-dialog-edit-card native-more-info-card");
  const measured=()=>dialogCard.evaluate((el:any)=>el.getGridOptions().min_rows);
  const pickerState=()=>picker.evaluate((el:any)=>({min:el.rowMin,rows:el.value?.rows,columns:el.value?.columns,autoRows:el.autoRows}));
  await expect.poll(async()=>{const p=await pickerState(),m=await measured();return m>1&&p.min===Math.min(m,8)&&p.rows===p.min&&p.columns===6&&p.autoRows===p.min;}).toBeTruthy();
  const narrowRows=await measured();
  await picker.locator('td[data-column="12"][data-row="1"]').click();
  await expect.poll(async()=>{const p=await pickerState(),m=await measured();return m>=narrowRows&&p.min===Math.min(m,8)&&p.rows===p.min&&p.columns===12&&p.autoRows===p.min;}).toBeTruthy();
  const wideRows=await measured();
  await page.getByRole("tab",{name:"Config"}).click();
  await page.locator("native-more-info-card-editor ha-selector-boolean").filter({hasText:"Show graphical control"}).locator("ha-switch").click();
  await page.getByRole("tab",{name:"Layout"}).click();
  await expect.poll(async()=>{const p=await pickerState(),m=await measured();return m<wideRows&&p.min===Math.min(m,8)&&p.autoRows===p.min;}).toBeTruthy();
  // Restore old visibility, then choose native fit-content (without saving
  // the user test dashboard). No device command must be sent from preview.
  await page.getByRole("tab",{name:"Config"}).click();
  await page.locator("native-more-info-card-editor ha-selector-boolean").filter({hasText:"Show graphical control"}).locator("ha-switch").click();
  await page.getByRole("tab",{name:"Layout"}).click();
  await expect.poll(async()=>{const p=await pickerState(),m=await measured();return m===wideRows&&p.min===Math.min(m,8);}).toBeTruthy();
  await expect.poll(()=>picker.evaluate((el:any)=>el.columnMin)).toBe(6);
  await page.getByRole("tab",{name:"Config"}).click();
  await zoomField.fill("40");
  await zoomField.press("Enter");
  await page.getByRole("tab",{name:"Layout"}).click();
  await expect.poll(()=>picker.evaluate((el:any)=>el.columnMin)).toBe(3);
  await picker.locator('td[data-column="3"][data-row="1"]').click();
  await expect.poll(async()=> (await pickerState()).columns).toBe(3);
  await page.getByText("Fit height to content",{exact:true}).click();
  await expect.poll(async()=> (await pickerState()).rows).toBe("auto");
  await page.getByRole("button",{name:"Cancel",exact:true}).click();
  await expect(page.locator("hui-dialog-edit-card")).toBeHidden();
  await page.getByRole("button",{name:"Done",exact:true}).click();
  await expect.poll(()=>sectionCards.locator("ha-more-info-info").evaluateAll(els=>els.every(el=>(el as HTMLElement).inert===false))).toBeTruthy();
  expect(commands).toHaveLength(3);
  // Exercise native Stop, tilt and a binary cover (no position support)
  // using only disposable template covers in the loopback lab.
  await page.goto(origin+"/native-info-lab/lab");
  await expect(first.getByRole("button",{name:"Stop cover",exact:true})).toBeVisible({timeout:15000});
  await first.getByRole("button",{name:"Stop cover",exact:true}).click();
  await expect.poll(()=>commands.at(-1)?.service).toBe("stop_cover");
  await first.locator('ha-icon-button-toggle[data-mode="tilt"]').click();
  const tiltSlider=first.getByRole("slider");
  await expect(tiltSlider).toBeVisible();
  await tiltSlider.focus();
  await tiltSlider.press("Home");
  await expect.poll(async()=>{const r=await request.get(origin+"/api/states/cover.lab_shutter",{headers});return (await r.json()).attributes.current_tilt_position;}).toBe(0);
  expect(commands.at(-1)?.service).toBe("set_cover_tilt_position");
  const garage=cards.nth(2);
  await garage.evaluate((el:any)=>el.setConfig({entity:"cover.lab_garage",show_name:true}));
  await expect(garage.getByRole("heading",{name:"Lab Garage"})).toBeVisible();
  await expect(garage.locator("ha-more-info-cover-favorite-positions")).toHaveCount(0);
  await expect(garage.getByRole("button",{name:"Stop cover",exact:true})).toHaveCount(0);
  await garage.getByRole("button",{name:"Open cover",exact:true}).click();
  await expect.poll(async()=>{const r=await request.get(origin+"/api/states/cover.lab_garage",{headers});return (await r.json()).state;}).toBe("open");
  await garage.getByRole("button",{name:"Close cover",exact:true}).click();
  await expect.poll(async()=>{const r=await request.get(origin+"/api/states/cover.lab_garage",{headers});return (await r.json()).state;}).toBe("closed");
  await first.evaluate(el=>el.dispatchEvent(new CustomEvent("hass-more-info",{detail:{entityId:"cover.lab_shutter"},bubbles:true,composed:true})));
  const dialog=page.locator("ha-more-info-dialog");
  await expect(dialog.locator("ha-state-control-cover")).toBeVisible();
  await expect(first.locator("ha-state-control-cover")).toBeVisible();
  expect(commands).toHaveLength(7);
  expect({errors,rejections,failedCommands}).toEqual({errors:[],rejections:[],failedCommands:[]});
});

test('real HA: system theme, custom theme and live locale inheritance',async({page})=>{
  test.setTimeout(90000);
  await page.emulateMedia({colorScheme:"light"});
  await openDashboard(page);
  const first=page.locator("native-more-info-card").first();
  const native=first.locator("ha-more-info-info");
  const old=await native.elementHandle();
  const shell=first.locator("ha-card");
  const tile=page.locator("hui-tile-card ha-card").first();
  const theme=(theme:string,dark?:boolean)=>first.evaluate((el,{theme,dark})=>el.dispatchEvent(new CustomEvent("settheme",{detail:{theme,dark},bubbles:true,composed:true})),{theme,dark});
  const background=(card:any)=>card.evaluate((el:Element)=>getComputedStyle(el).backgroundColor);
  const color=(card:any)=>card.evaluate((el:Element)=>getComputedStyle(el).color);
  await theme("default");
  await expect.poll(()=>first.evaluate((el:any)=>el.hass.themes.darkMode)).toBe(false);
  const light=await background(shell);
  expect(light).toBe(await background(tile));
  await page.emulateMedia({colorScheme:"dark"});
  await expect.poll(()=>first.evaluate((el:any)=>el.hass.themes.darkMode)).toBe(true);
  await expect.poll(()=>background(shell)).not.toBe(light);
  await expect.poll(async()=>await background(shell)===await background(tile)).toBeTruthy();
  if(process.env.CAPTURE_README === "1"){
    await first.evaluate((el:any)=>el.setConfig({entity:"cover.lab_shutter",show_name:true,name:"Living room",show_favorites:false}));
    await expect(first.getByRole("heading",{name:"Living room"})).toBeVisible();
    await first.locator("ha-card").screenshot({path:"docs/images/dark-mode.png",animations:"disabled"});
    await first.evaluate((el:any)=>el.setConfig({entity:"cover.lab_shutter"}));
  }
  await theme("default",false);
  await expect.poll(()=>background(shell)).toBe(light);
  await theme("Lab contrast",true);
  await expect.poll(()=>background(shell)).toBe("rgb(38, 55, 70)");
  await expect.poll(async()=>await background(shell)===await background(tile)).toBeTruthy();
  await expect.poll(async()=>await color(shell)===await color(tile)).toBeTruthy();
  await expect(shell).toHaveCSS("border-top-left-radius","22px");
  await theme("Lab contrast",false);
  await expect.poll(()=>background(shell)).toBe("rgb(234, 242, 250)");
  await theme("default",false);
  await expect.poll(()=>background(shell)).toBe(light);
  const oldRows=await first.evaluate((el:any)=>el.getGridOptions().min_rows);
  const oldHeight=await shell.evaluate(el=>el.getBoundingClientRect().height);
  await theme("Lab compact",false);
  await expect.poll(()=>first.evaluate(el=>getComputedStyle(el).getPropertyValue("--row-height").trim())).toBe("40px");
  await expect.poll(()=>first.evaluate((el:any)=>el.getGridOptions().min_rows)).toBeGreaterThan(oldRows);
  expect(Math.abs(await shell.evaluate(el=>el.getBoundingClientRect().height)-oldHeight)).toBeLessThan(1);
  // Locale event is the same one native profile language picker dispatches.
  // Leave the actual card mounted to detect accidental reinitialization.
  const language=(value:string)=>first.evaluate((el,value)=>el.dispatchEvent(new CustomEvent("hass-language-select",{detail:value,bubbles:true,composed:true})),value);
  const control=first.locator("ha-more-info-cover-buttons");
  for(const [locale,open] of [["fr","Ouvrir"],["de","Öffnen"],["ar",null],["en","Open"]] as const){
    await language(locale);
    await expect.poll(()=>first.evaluate((el:any)=>el.hass.locale.language)).toBe(locale);
    if(open)await expect(control.getByText(open,{exact:true})).toBeVisible();
    if(locale==="ar")await expect.poll(()=>first.evaluate(el=>getComputedStyle(el).direction)).toBe("rtl");
    await expect.poll(()=>first.evaluate(el=>{
      const r=el.querySelector("ha-card")!.getBoundingClientRect();
      return Array.from(el.querySelector("ha-more-info-info")!.shadowRoot!.querySelector("more-info-content")!.shadowRoot!.querySelector("more-info-cover")!.shadowRoot!.querySelector(".controls")!.children).filter(child=>getComputedStyle(child).display!=="none").every(child=>{const c=child.getBoundingClientRect();return c.left>=r.left-1&&c.right<=r.right+1&&c.bottom<=r.bottom+1;});
    })).toBeTruthy();
    expect(await native.evaluate((el,node)=>el===node,old)).toBeTruthy();
  }
  // Real HA form, narrow container, French text and hidden action buttons. No device action.
  await language("fr");
  await first.evaluate((el:any)=>{
    const editor:any=document.createElement("native-more-info-card-editor");
    editor.setConfig({entity:"cover.lab_shutter",show_buttons:false});
    editor.hass=el.hass;
    editor.style.display="block";editor.style.width="230px";
    el.append(editor);
  });
  const editor=first.locator("native-more-info-card-editor");
  await expect(editor.getByText("Afficher les boutons d’action",{exact:true})).toBeVisible();
  await expect(editor.locator("ha-alert")).toHaveCount(0);
  await expect.poll(()=>editor.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
  await theme("default");
  await language("en");
});

test("real HA: Details inherits dialog spacing and toggles read-only YAML without remounting controls",async({page})=>{
  const errors:string[]=[];
  page.on("pageerror",err=>errors.push(err.message));
  await openDashboard(page);
  const first=page.locator("native-more-info-card").first();
  const native=first.locator("ha-more-info-info");
  const initial=await native.elementHandle();
  const view=first.locator("ha-more-info-details");
  const header=first.locator("ha-card > .card-actions");
  await expect(view).toHaveCount(0);
  await first.evaluate((el:any)=>el.setConfig({entity:"cover.lab_shutter",details:"collapsed"}));
  await expect(header).toBeVisible();
  expect(await header.evaluate(el=>({
    inline:el.hasAttribute("style"),
    nativeInset:getComputedStyle(el).paddingInlineStart===getComputedStyle(el).getPropertyValue("--ha-space-2").trim(),
  }))).toEqual({inline:false,nativeInset:true});
  await expect(view).toHaveCount(0);
  const collapsedPadding=await header.evaluate(el=>getComputedStyle(el).paddingBlockEnd);
  expect(parseFloat(collapsedPadding)).toBeGreaterThan(0);
  const toggle=first.locator("ha-card > ha-expansion-panel.card-actions #summary, ha-card > div.card-actions > ha-button");
  await toggle.click();
  await expect(view.locator("ha-grouped-list")).toHaveCount(2);
  await expect(view.getByText("cover.lab_shutter",{exact:true})).toBeVisible();
  const spacing=await view.evaluate(el=>{
    const shell=el.closest("ha-card")!;
    const content=el.shadowRoot!.querySelector(".content")!;
    const group=content.querySelector("ha-grouped-list")!;
    const box=group.getBoundingClientRect();
    const card=shell.getBoundingClientRect();
    const actions=shell.querySelector<HTMLElement>(".card-actions")!;
    const summary=actions.shadowRoot?.querySelector("#summary") ?? actions;
    return {
      top:Math.round(box.top-summary.getBoundingClientRect().bottom),
      nativeTop:parseFloat(getComputedStyle(content).paddingBlockStart),
      left:Math.round(box.left-card.left-parseFloat(getComputedStyle(shell).borderLeftWidth)),
      right:Math.round(card.right-box.right-parseFloat(getComputedStyle(shell).borderRightWidth)),
      native:parseFloat(getComputedStyle(content).paddingInlineStart),
      viewStyled:el.hasAttribute("style"),
      headerStyles:Array.from(actions.style),
    };
  });
  expect(spacing.native).toBeGreaterThan(0);
  expect(spacing.left).toBe(spacing.native);
  expect(spacing.right).toBe(spacing.native);
  expect(spacing.nativeTop).toBeGreaterThan(0);
  expect(spacing.top).toBe(spacing.nativeTop);
  expect(spacing.viewStyled).toBe(false);
  expect(spacing.headerStyles).toEqual(["padding-block-end"]);
  await expect(header).toHaveCSS("padding-block-end","0px");
  const yaml=header.locator("ha-icon-button[aria-pressed]");
  await yaml.click();
  await expect(view.locator("ha-yaml-editor")).toHaveJSProperty("readOnly",true);
  await expect(view.locator("ha-yaml-editor")).toHaveJSProperty("inDialog",false);
  await yaml.click();
  await expect(view.locator("ha-grouped-list")).toHaveCount(2);
  await toggle.click();
  await expect(view).toHaveCount(0);
  await expect(header).toHaveCSS("padding-block-end",collapsedPadding);
  await first.evaluate((el:any)=>el.setConfig({entity:"cover.lab_shutter",details:"expanded"}));
  await expect(view).toBeVisible();
  await expect(header).toHaveCSS("padding-block-end","0px");
  await first.evaluate((el:any)=>el.setConfig({entity:"cover.lab_shutter"}));
  await expect(header).toHaveCount(0);
  await expect(view).toHaveCount(0);
  expect(await native.evaluate((el,node)=>el===node,initial)).toBe(true);
  expect(errors).toEqual([]);
});

test("group member switch updates the real editor preview, persists and leaves the dialog intact", async ({ page, request }) => {
  test.setTimeout(90000);
  const headers = { Authorization: "Bearer " + auth.access_token };
  const id = "light.lab_lamps";
  const bulbs = [1, 2, 3, 4].map(n => "light.lab_bulb_" + n);
  for (const entity of [...bulbs, id]) {
    const response = await request.post(origin + "/api/states/" + entity, { headers, data: {
      state: "off", attributes: {
        supported_color_modes: ["brightness"], supported_features: 0,
        ...(entity === id ? { entity_id: bulbs, friendly_name: "LR Lamps" } : {}),
      },
    } });
    expect(response.ok()).toBe(true);
  }
  const commands: unknown[] = [];
  page.on("websocket", ws => ws.on("framesent", frame => {
    try {
      const msg = JSON.parse(String(frame.payload));
      if (msg.type === "call_service" && msg.domain === "light") commands.push(msg);
    } catch { /* Non-JSON frame */ }
  }));
  await openDashboard(page);
  await page.locator("native-more-info-card").first().evaluate(async (el: any, entity) => {
    const url_path = "members-lab";
    await el.hass.callWS({ type: "lovelace/dashboards/create", title: "Groups", url_path,
      mode: "storage", show_in_sidebar: false, require_admin: true });
    await el.hass.callWS({ type: "lovelace/config/save", url_path, config: { views: [
      { title: "Members", type: "masonry", cards: [
        { type: "custom:native-more-info-card", entity, show_secondary_controls: false }
      ] }
    ] } });
  }, id);
  const preview = page.locator("hui-dialog-edit-card native-more-info-card").first();
  const toggle = page.locator("native-more-info-card-editor ha-selector-boolean")
    .filter({ hasText: "Show group members" }).locator("ha-switch");
  const section = preview.locator("more-info-content hui-section");
  const edit = async () => {
    await page.goto(origin + "/members-lab/0?edit=1");
    await page.getByRole("button", { name: "Edit", exact: true }).click({ timeout: 15000 });
    await expect(toggle).toBeVisible();
    await expect(section).toHaveCount(1);
  };
  await edit();
  await expect(section).toBeVisible();
  await expect(section.locator("hui-tile-card")).toHaveCount(4);
  for (const visible of [false, true, false]) {
    await toggle.click();
    await expect(section).toBeVisible({ visible });
    await expect(toggle).toBeVisible();
    await expect(preview.locator("ha-state-control-light-brightness")).toBeVisible();
  }
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  const saved = page.locator("native-more-info-card").first();
  await expect(saved.locator("more-info-content hui-section")).toHaveJSProperty("hidden", true);
  await saved.evaluate((el, entityId) => el.dispatchEvent(new CustomEvent("hass-more-info", {
    detail: { entityId }, bubbles: true, composed: true,
  })), id);
  const full = page.locator("ha-more-info-dialog more-info-content hui-section");
  await expect(full).toBeVisible();
  await expect(full.locator("hui-tile-card")).toHaveCount(4);
  await edit();
  await expect(section).toBeHidden();
  await toggle.click();
  await expect(section).toBeVisible();
  expect(commands).toEqual([]);

  // Capture just the two dashboard cards, like the other README comparisons.
  if (process.env.CAPTURE_EDITOR === "1") {
    const names = ["Sofa", "Desk", "Shelf", "Corner"];
    for (const [index, entity] of [...bulbs, id].entries()) {
      const response = await request.post(origin + "/api/states/" + entity, { headers, data: {
        state: "on", attributes: {
          supported_color_modes: ["brightness"], color_mode: "brightness", brightness: 166,
          supported_features: 0, friendly_name: names[index] ?? "Living room",
          ...(entity === id ? { entity_id: bulbs } : {}),
        },
      } });
      expect(response.ok()).toBe(true);
    }
    await page.setViewportSize({ width: 1280, height: 1280 });
    await page.emulateMedia({ colorScheme: "light" });
    await page.mouse.move(0, 0);
    await expect.poll(() => preview.evaluate((el: any, key) => el.hass.states[key]?.state, id)).toBe("on");
    await preview.evaluate((el: any, entity) => {
      const surface = document.createElement("dialog");
      surface.style.cssText = "border:0;padding:0;max-height:none;max-width:none;background:transparent";
      const pair = document.createElement("div");
      pair.id = "readme-members";
      pair.style.cssText = "display:grid;grid-template-columns:repeat(2,440px);align-items:start;gap:8px;padding:12px;background:var(--primary-background-color);color:var(--primary-text-color)";
      surface.append(pair);
      el.parentElement.append(surface);
      surface.showModal();
      for (const visible of [true, false]) {
        const copy: any = document.createElement("native-more-info-card");
        copy.setConfig({ entity, show_name: true, show_members: visible });
        copy.hass = el.hass;
        pair.append(copy);
      }
    }, id);
    const pair = page.locator("#readme-members");
    await expect(pair.locator("native-more-info-card")).toHaveCount(2);
    await expect(pair.getByRole("heading", { name: "Living room" })).toHaveCount(2);
    await expect(pair.locator("hui-tile-card:visible")).toHaveCount(4);
    await expect(pair.locator("hui-section").last()).toHaveJSProperty("hidden", true);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await pair.screenshot({path: "ci-evidence/group-members.png", animations: "disabled"});
  }
});

test("Sections applies native YAML minimums and fits a standalone responsive graphic",async({page})=>{
  test.setTimeout(60000);
  await openDashboard(page);
  await page.locator("native-more-info-card").first().evaluate(async(el:any)=>{
    await el.hass.callWS({type:"lovelace/dashboards/create",title:"Sizing Lab",url_path:"sizing-lab",mode:"storage",show_in_sidebar:false,require_admin:true});
    const card={type:"custom:native-more-info-card",entity:"cover.lab_gate"};
    const graphic={...card,show_state:false,show_buttons:false,show_favorites:false};
    await el.hass.callWS({type:"lovelace/config/save",url_path:"sizing-lab",config:{views:[
      {title:"Sizing",type:"sections",sections:[{type:"grid",cards:[
        {...graphic,grid_options:{columns:4,rows:"auto"}},
        {...graphic,grid_options:{columns:12,rows:3}},
        {...card,grid_options:{columns:3,rows:1}},
        {...card,grid_options:{columns:3,rows:1,min_columns:1,min_rows:1}}
      ]}]}
    ]}});
  });
  await page.goto(origin+"/sizing-lab/0");
  const cards=page.locator("native-more-info-card");
  await expect(cards.locator("ha-state-control-cover")).toHaveCount(4,{timeout:15000});
  const read=()=>cards.evaluateAll(els=>els.map((el:any)=>{
    let cell:Element | null=el;
    while(cell && !(cell.classList.contains("card") && cell.parentElement?.classList.contains("container"))) {
      cell=cell.parentElement || ((cell.getRootNode() as ShadowRoot).host??null);
    }
    if (!cell) throw Error("missing Sections cell");
    const shell=el.querySelector("ha-card").getBoundingClientRect();
    const grid=cell.getBoundingClientRect();
    const style=getComputedStyle(cell);
    return {min:el.getGridOptions().min_columns,columns:Number(style.getPropertyValue("--column-size")),
      fits:shell.height<=grid.height+1 && shell.width<=grid.width+1,rows:Number(style.getPropertyValue("--row-size"))};
  }));
  for (const width of [1440,375,1280]) {
    await page.setViewportSize({width,height:900});
    await expect.poll(read).toMatchObject([
      {min:4,columns:4,fits:true},{min:4,columns:12,rows:3,fits:true},
      {min:6,columns:6,fits:true},{min:6,columns:3,rows:1,fits:false}
    ]);
    const graphic=cards.first().locator("ha-state-control-cover .control");
    await expect.poll(()=>graphic.evaluate(el=>el.getBoundingClientRect().width)).toBeGreaterThanOrEqual(44);
  }
  // With the same settings, only the gate offers favorite positions.
  // An open/close garage has no Favorites switch to turn off in the editor.
  const standalone = {show_state:false,show_buttons:false};
  await cards.first().evaluate((el:any,options)=>el.setConfig({entity:"cover.lab_garage",...options}),standalone);
  await expect(cards.first().locator("ha-state-control-cover")).toBeVisible();
  await expect(cards.first().locator("ha-more-info-cover-favorite-positions")).toHaveCount(0);
  await expect.poll(()=>cards.first().evaluate((el:any)=>el.getGridOptions().min_columns)).toBe(4);
  await cards.first().evaluate((el:any,options)=>el.setConfig({entity:"cover.lab_gate",...options}),standalone);
  await expect(cards.first().locator("ha-more-info-cover-favorite-positions")).toBeVisible();
  await expect.poll(()=>cards.first().evaluate((el:any)=>el.getGridOptions().min_columns)).toBe(6);
  await cards.first().evaluate((el:any)=>el.setConfig({entity:"cover.lab_gate",show_state:true,show_buttons:false,show_favorites:false}));
  await expect.poll(()=>cards.first().evaluate((el:any)=>el.getGridOptions().min_columns)).toBe(6);

  // The actual editor merges YAML overrides over the card defaults. The
  // detached sizing probe must also pick up a recognized mobile layout.
  await page.goto(origin+"/sizing-lab/0?edit=1");
  const editable=page.locator("hui-card-edit-mode").filter({has:cards});
  await expect(editable).toHaveCount(4,{timeout:15000});
  for (const [index,columns,rows,minimum] of [[0,4,0,2],[1,4,3,2],[3,1,1,1]]) {
    await editable.nth(index).hover();
    await editable.nth(index).getByRole("button",{name:"Edit card",exact:true}).click();
    await page.getByRole("tab",{name:"Layout",exact:true}).click();
    const picker=page.locator("ha-grid-size-picker");
    await expect.poll(()=>picker.evaluate((el:any)=>[el.columnMin,el.rowMin,el.value.rows])).toEqual(
      [columns,minimum,rows || "auto"]);
    await page.getByRole("button",{name:"Cancel",exact:true}).click();
    await expect(page.locator("hui-dialog-edit-card")).toBeHidden();
  }
});

test("Sections centres only a standalone graphic and fills two and four rows",async({page})=>{
  test.setTimeout(60000);
  await openDashboard(page);
  await page.locator("native-more-info-card").first().evaluate(async(el:any)=>{
    const graphic={type:"custom:native-more-info-card",entity:"cover.lab_gate",
      show_state:false,show_buttons:false,show_favorites:false};
    const cards=[2,4,"auto",4,4,6].map((rows,index)=>({
      ...graphic,grid_options:{columns:6,rows},
      ...(index===3 ? {zoom:80} : index===4 ? {entity:"cover.lab_garage"} :
        index===5 ? {show_name:true} : {})
    }));
    await el.hass.callWS({type:"lovelace/dashboards/create",title:"Row Lab",url_path:"row-lab",mode:"storage",show_in_sidebar:false,require_admin:true});
    await el.hass.callWS({type:"lovelace/config/save",url_path:"row-lab",config:{views:[
      {title:"Rows",type:"sections",sections:[{type:"grid",cards}]}
    ]}});
  });
  await page.goto(origin+"/row-lab/0");
  const cards=page.locator("native-more-info-card");
  await expect(cards.locator("ha-state-control-cover .control")).toHaveCount(6,{timeout:15000});
  for (const width of [440,320,1280,393]) {
    await page.setViewportSize({width,height:900});
    await expect.poll(async()=>cards.locator("ha-state-control-cover .control").evaluateAll(controls=>controls.map((control,i)=>{
      let el:Element|null=control;
      while(el && el.localName!=="native-more-info-card") {
        el=el.parentElement ?? (el.getRootNode() as ShadowRoot).host;
      }
      const shell=el!.querySelector("ha-card")!.getBoundingClientRect();
      const image=control.getBoundingClientRect();
      const centred=Math.abs((image.top-shell.top)-(shell.bottom-image.bottom))<1;
      const expected=[120,248,image.height+34,248,248,376][i];
      return Math.abs(shell.height-expected)<1 && image.top>=shell.top && image.bottom<=shell.bottom &&
        Math.abs(image.width-image.height)<1 && (i!==0 || Math.abs(image.height-86)<1) &&
        (i===5 ? !centred && !!el!.querySelector(".card-header") : centred);
    }))).toEqual([true,true,true,true,true,true]);
  }
});

test("real HA: a graphic-only gate keeps its size when remounted during a disconnect",async({page})=>{
  await openDashboard(page);
  // Only the disposable card receives the offline flag. Leave the lab connection intact.
  await page.locator("native-more-info-card").first().evaluate((host:any)=>{
    const card=document.createElement("native-more-info-card") as any;
    card.id="reconnect-lab";
    card.setConfig({entity:"cover.lab_gate",show_state:false,show_buttons:false,show_favorites:false});
    card.hass=host.hass;
    host.append(card);
  });
  const card=page.locator("#reconnect-lab");
  const control=card.locator("ha-state-control-cover .control");
  await expect(control).toBeVisible();
  const height=()=>control.evaluate(el=>Math.round(el.getBoundingClientRect().height));
  const before=await height();
  expect(before).toBeGreaterThan(0);
  await card.evaluate((el:any)=>{
    const host=el.parentElement;
    el.remove();
    el.hass=Object.create(host.hass,{connected:{value:false}});
    host.append(el);
  });
  await expect(card.locator("ha-card").first()).toHaveJSProperty("inert",true);
  await expect(control).toBeVisible();
  await expect.poll(height).toBe(before);
  await expect(card.locator("ha-alert")).toHaveCount(0);
  await card.evaluate((el:any)=>{el.hass=el.parentElement.hass;});
  await expect(card.locator("ha-card").first()).toHaveJSProperty("inert",false);
  await expect.poll(height).toBe(before);
});

test("real HA: compare missing entity warnings with a native Tile throughout startup",async({page})=>{
  await openDashboard(page);
  const host=page.locator("native-more-info-card").first();
  for(const state of ["NOT_RUNNING","STARTING","RUNNING"]) {
    await host.evaluate((parent:any,phase)=>{
      const hass=Object.create(parent.hass,{config:{value:{...parent.hass.config,state:phase}}});
      const entity="sensor.lab_missing";
      parent.querySelector("#startup-tile")?.remove();
      const tile=document.createElement("hui-tile-card") as any;
      tile.id="startup-tile";
      tile.setConfig({type:"tile",entity});
      tile.hass=hass;
      parent.append(tile);
      let card=parent.querySelector("#startup-card");
      if(!card){
        card=document.createElement("native-more-info-card");
        card.id="startup-card";
        card.setConfig({entity});
        parent.append(card);
      }
      card.hass=hass;
    },state);
    const reference=page.locator("#startup-tile hui-warning");
    const warning=page.locator("#startup-card > hui-warning");
    // Playwright's toHaveText also reads the shadow slot's unused
    // "Configuration warning" fallback. Compare both assigned messages.
    await expect(reference.locator("hui-error-card ha-card")).toBeVisible();
    await expect(warning.locator("hui-error-card ha-card")).toBeVisible();
    const expected=(await reference.textContent())!.trim();
    expect(expected).toMatch(/\S/);
    expect((await warning.textContent())!.trim()).toBe(expected);
  }
  await host.evaluate((parent:any)=>{
    const card=parent.querySelector("#startup-card");
    card.hass=parent.hass;
    card.setConfig({entity:"cover.lab_gate"});
  });
  await expect(page.locator("#startup-card hui-warning")).toHaveCount(0);
  await expect(page.locator("#startup-card ha-state-control-cover")).toBeVisible();
});
