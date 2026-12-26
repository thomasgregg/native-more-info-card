import { measureView } from "./view-layout.ts";
import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";

const origin="http://127.0.0.1:8127";
const clientId=origin+"/";

test("native commands, state-dependent controls and visibility across simulated domains",async({page,request})=>{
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
  const getAll=async():Promise<any[]> => (await (await request.get(origin+"/api/states",{headers})).json());
  await expect.poll(async()=> (await getAll()).some(s=>s.entity_id.startsWith("humidifier.")&&s.state==="on"),{timeout:20000}).toBe(true);
  const all=await getAll();
  const getState=async(id:string)=> (await (await request.get(origin+"/api/states/"+id,{headers})).json());
  const choose=(domain:string,condition:(state:any)=>boolean=()=>true):string=>{
    const state=all.find(s=>s.entity_id.startsWith(domain+".")&&condition(s));
    expect(state,domain).toBeTruthy();
    return state.entity_id;
  };
  const configure=async(id:string,settings:Record<string,boolean>={})=>{
    await card.evaluate((el:any,cfg)=>{el.style.width="420px";el.setConfig(cfg);},{entity:id,show_name:true,...settings});
    await expect(card.locator("ha-more-info-info")).toHaveJSProperty("entityId",id);
  };
  const verifyCommand=async(id:string,service:string,action:()=>Promise<void>,stateCheck:(s:any)=>boolean)=>{
    const start=calls.length;
    await action();
    const command=()=>calls.slice(start).map(c=>[c.domain,c.service,c.service_data?.entity_id??c.target?.entity_id]);
    await expect.poll(command,{timeout:15000,message:id+" "+service}).toEqual([[id.split(".")[0],service,id]]);
    await expect.poll(async()=>stateCheck(await getState(id)),{timeout:15000,message:id+" backend state"}).toBe(true);
    expect(command()).toEqual([[id.split(".")[0],service,id]]);
  };
  // Load primary views before opening a dialog or mounting either domain's controls.
  const baseline = calls.length;
  const showView = async (entity:string,view:string,tag:string,inset=false) => {
    const config={entity,view,details:"expanded",show_name:true};
    await card.evaluate((el:any,cfg)=>{ el.style.width="420px"; el.setConfig(cfg); },config);
    await expect(card.locator(tag)).toHaveCount(1,{timeout:12000});
    await expect(card.locator("ha-more-info-info, .card-actions")).toHaveCount(0);
    await expect(page.locator("ha-more-info-dialog ha-adaptive-dialog, dialog-media-player-browse ha-dialog")).toHaveCount(0);
    // Check both sides of the gap after HA finishes loading the view.
    await expect.poll(()=>card.evaluate((el,tag)=>{
      const heading = el.querySelector("h1.card-header")!;
      const view = el.querySelector(tag)!;
      const content = view.shadowRoot?.querySelector(".content");
      const top = (e:Element) => parseFloat(getComputedStyle(e).paddingBlockStart);
      return {
        title: parseFloat(getComputedStyle(heading).paddingBlockEnd) > 0,
        native: top(view)>0 || (!!content && top(content)>0),
      };
    },tag),{timeout:12000,message:view+" title spacing"}).toEqual({title:!inset,native:inset});
    const mounted=card.locator(tag);
    const native=await mounted.elementHandle();
    await card.evaluate((el:any,cfg)=>el.setConfig({...cfg,zoom:80}),config);
    await expect(card.locator(":scope > ha-card")).toHaveCSS("zoom","0.8");
    expect(await mounted.evaluate((el,original)=>el===original,native)).toBe(true);
    await card.evaluate((el:any,cfg)=>el.setConfig(cfg),config);
    await expect(card.locator(":scope > ha-card")).toHaveCSS("zoom","1");
  };
  const browse = choose("media_player",s=>s.entity_id!=="media_player.bookmark_lab" && s.state!=="unavailable" && (s.attributes.supported_features & 131072)!==0);
  await showView(browse,"media_browser","ha-media-player-browse");
  const browser=card.locator("ha-media-player-browse");
  await expect(browser).toHaveJSProperty("entityId",browse);
  await expect(browser.locator(".content")).toBeVisible({timeout:15000});
  await expect(browser.locator("ha-alert")).toHaveCount(0);
  await measureView(card,"media_browser");
  const browserConfig = {entity:browse,view:"media_browser",show_name:true};
  const mediaHeight = () => card.evaluate(el=>el.querySelector(":scope > ha-card")!.getBoundingClientRect().height);
  const originalHeight = await mediaHeight();
  await card.evaluate((el:any,cfg)=>el.setConfig({...cfg,grid_options:{rows:6}}),browserConfig);
  await expect.poll(async()=>Math.abs(await mediaHeight() - (6*64-8))).toBeLessThan(2);
  await expect(browser.locator(".content")).toBeVisible();
  await card.evaluate((el:any,cfg)=>el.setConfig({...cfg,zoom:50,grid_options:{rows:3}}),browserConfig);
  await expect.poll(async()=>Math.abs(await mediaHeight() - (3*64-8))).toBeLessThan(2);
  await expect(browser.locator(".content")).toBeVisible();
  await card.evaluate((el:any,cfg)=>el.setConfig(cfg),browserConfig);
  await expect.poll(async()=>Math.abs(await mediaHeight()-originalHeight)).toBeLessThan(2);
  // Check HA's real selection callback without sending commands to the lab.
  const selected = await card.evaluate((el:any)=>{
    const original = el.hass;
    const picked:unknown[]=[];
    const list=el.querySelector("ha-media-player-browse");
    el.hass={...original,callService:async(...args:unknown[])=>{picked.push(args)}};
    try {
      for(const [media_content_id,media_content_type] of [["song-1","music"],["media-source://tts/demo","provider"]]){
        list.dispatchEvent(new CustomEvent("media-picked",{detail:{item:{media_content_id,media_content_type}},bubbles:true,composed:true}));
      }
    } finally {el.hass=original}
    return picked;
  });
  expect(selected).toEqual([
    ["media_player","play_media",{entity_id:browse,media_content_id:"song-1",media_content_type:"music"}],
    ["media_player","play_media",{entity_id:browse,media_content_id:"media-source://tts/demo",media_content_type:"provider",announce:true}],
  ]);
  // Use HA's actual directory picker, native browser and websocket round trip.
  const lab=choose("media_player",s=>s.entity_id==="media_player.bookmark_lab");
  await card.evaluate((el:any,entity)=>{
    const editor:any=document.createElement("native-more-info-card-editor");
    editor.hass=el.hass;
    editor.setConfig({entity,view:"media_browser"});
    editor.addEventListener("config-changed",(ev:any)=>el.setConfig(ev.detail.config));
    el.parentElement.append(editor);
  },lab);
  const editor=page.locator("native-more-info-card-editor");
  const location=editor.locator("ha-picker-field[label='Starting location']");
  await expect(location).toHaveJSProperty("value","Media library");
  await expect(location.locator("ha-icon-button")).toHaveCount(0);
  // Compare the separate rows to HA's own Entity-to-View gap, including
  // when the editor is narrow. Do not freeze any pixel value in the test.
  await expect(editor.locator(".card-selection ha-selector")).toHaveCount(2);
  for (const width of ["420px","280px"]) {
    await editor.evaluate((el,size)=>el.style.width=size,width);
    await expect.poll(()=>editor.evaluate(el=>{
      const form=el.querySelector(".card-selection")!;
      const fields=Array.from(form.shadowRoot!.querySelectorAll("ha-selector"));
      const rows=[...fields,...Array.from(el.children).slice(1)].map(row=>row.getBoundingClientRect());
      const gap=rows[1].top-rows[0].bottom;
      return gap>0 && rows.length===5 && rows.slice(2).every((row,i)=>
        Math.abs(row.top-rows[i+1].bottom-gap)<1);
    })).toBe(true);
  }
  await editor.evaluate(el=>el.style.removeProperty("width"));
  await location.getByRole("button").click();
  const picker=page.locator("dialog-media-player-browse ha-media-player-browse");
  await expect(picker).toHaveJSProperty("action","pick");
  for (const name of ["My folders","Current playlists"]) {
    await picker.locator(".content .title").filter({hasText:name}).first().click();
    await expect(picker.locator(".header h1.title")).toHaveText(name);
  }
  await picker.locator(".header-content ha-button").click();
  await expect(picker).toBeHidden();
  await expect(location).toHaveJSProperty("value","Current playlists");
  await expect(browser.locator(".content .title").filter({hasText:"Morning train"})).toBeVisible();
  const navigation=card.locator('ha-dialog-header > ha-icon-button-arrow-prev[slot="navigationIcon"]');
  const back=navigation.getByRole("button",{name:"Back",exact:true});
  const mediaTitle=card.locator('ha-dialog-header > span[slot="title"]');
  await expect(mediaTitle).toHaveText("Current playlists");
  await expect(mediaTitle).toBeVisible();
  await expect(card.locator("h1.card-header")).toHaveCount(0);
  await expect(back).toBeVisible();
  await measureView(card,"media_browser with back arrow");
  const showNavigation=editor.locator("ha-selector-boolean").filter({hasText:"Show navigation"}).locator("ha-switch");
  const originalBrowser=await browser.elementHandle();
  await showNavigation.click();
  await expect(card.locator("ha-dialog-header")).toHaveCount(0);
  // Reproduce a media surface flush with the themed shell when both titles are off.
  const shell=card.locator(":scope > ha-card");
  await expect(shell).toHaveCSS("overflow","clip");
  expect(await shell.evaluate(el=>{
    const view=el.querySelector("ha-media-player-browse")!;
    const style=getComputedStyle(el);
    return parseFloat(style.borderTopLeftRadius)>0 &&
      Math.abs(view.getBoundingClientRect().top-el.getBoundingClientRect().top-parseFloat(style.borderTopWidth))<1;
  })).toBe(true);
  await expect(browser.locator(".content .title").filter({hasText:"Morning train"})).toBeVisible();
  await showNavigation.click();
  await expect(mediaTitle).toHaveText("Current playlists");
  expect(await browser.evaluate((el,node)=>el===node,originalBrowser)).toBe(true);
  await back.click();
  await expect(browser.locator(".content .title").filter({hasText:"My folders"})).toBeVisible();
  await expect(card.locator("ha-dialog-header")).toHaveCount(0);
  await expect(location).toHaveJSProperty("value","Current playlists");
  await card.evaluate((el:any,entity)=>el.setConfig({entity,view:"media_browser",show_name:true}),lab);
  const cardTitle=card.locator("h1.card-header");
  const folders=browser.locator(".content .title").filter({hasText:"My folders"}).first();
  await expect(folders).toBeVisible();
  const titlePadding=await cardTitle.evaluate(el=>getComputedStyle(el).paddingBlockEnd);
  expect(parseFloat(titlePadding)).toBeGreaterThan(0);
  await folders.click();
  await expect(mediaTitle).toHaveText("My folders");
  await expect(cardTitle).toHaveCSS("padding-block-end","0px");
  await browser.locator(".content .title").filter({hasText:"Current playlists"}).first().click();
  await expect(mediaTitle).toHaveText("Current playlists");
  await back.click();
  await expect(mediaTitle).toHaveText("My folders");
  await back.click();
  await expect(mediaTitle).toHaveCount(0);
  await expect(cardTitle).toHaveCSS("padding-block-end",titlePadding);
  // Hide only the saved starting header. Keep HA's native browser and controls.
  await card.evaluate((el:any,entity)=>el.setConfig({entity,view:"media_browser",
    show_navigation:false,show_name:true,start_location:{media_content_type:"directory",media_content_id:"shelf"}}),lab);
  const child=browser.locator(".content .title").filter({hasText:"Current playlists"}).first();
  await expect(child).toBeVisible();
  await expect(card.locator("ha-dialog-header")).toHaveCount(0);
  await expect(cardTitle).toHaveCSS("padding-block-end",titlePadding);
  await child.click();
  await expect(mediaTitle).toHaveText("Current playlists");
  await expect(cardTitle).toHaveCSS("padding-block-end","0px");
  await back.click();
  await expect(child).toBeVisible();
  await expect(card.locator("ha-dialog-header")).toHaveCount(0);
  await expect(cardTitle).toHaveCSS("padding-block-end",titlePadding);
  // With the library as the starting location the first child still has Back.
  await card.evaluate((el:any,entity)=>el.setConfig({entity,view:"media_browser",show_navigation:false}),lab);
  await browser.locator(".content .title").filter({hasText:"My folders"}).first().click();
  await expect(mediaTitle).toHaveText("My folders");
  await back.click();
  await expect(card.locator("ha-dialog-header")).toHaveCount(0);
  await card.evaluate((el:any,entity)=>el.setConfig({entity,view:"media_browser",
    show_name:true,start_location:{media_content_type:"directory",media_content_id:"deleted"}}),lab);
  await expect(card.locator("h1.card-header")).toBeVisible();
  await expect(browser.locator("ha-alert")).toBeVisible();
  await expect(mediaTitle).toHaveText("Media");
  await back.click();
  await expect(browser.locator(".content .title").filter({hasText:"My folders"})).toBeVisible();
  await location.locator("ha-icon-button").click();
  await expect(location).toHaveJSProperty("value","Media library");
  await expect(picker).toBeHidden();
  await editor.evaluate(el=>el.remove());
  expect(calls.slice(baseline)).toEqual([]);
  const cleaner = choose("vacuum",s=>s.entity_id.includes("ground_floor"));
  await showView(cleaner,"clean_areas","ha-more-info-view-vacuum-clean-areas",true);
  await expect(card.locator("ha-more-info-view-vacuum-clean-areas")).toBeVisible();
  await showView("timer.audit_timer","details","ha-more-info-details",true);
  await expect(card.locator("ha-more-info-details ha-grouped-list")).toHaveCount(2);
  await showView("timer.audit_timer","history","ha-more-info-history-and-logbook");
  await expect(card.locator("ha-more-info-history")).toHaveCount(1);
  await expect(card.locator("ha-more-info-logbook")).toHaveCount(1);
  await showView("timer.audit_timer","related","ha-more-info-related",true);
  await expect(card.locator("ha-related-items")).toHaveCount(1);
  await showView("timer.audit_timer","add_to","ha-more-info-add-to",true);
  await expect(card.locator("ha-add-to-action-list")).toBeVisible();
  const registered = choose("light",s=>!!s.attributes.supported_color_modes);
  await showView(registered,"voice_assistants","ha-more-info-view-voice-assistants");
  await expect(card.locator("entity-voice-settings")).toHaveCount(1);
  expect(calls.slice(baseline)).toEqual([]);

  // Save an alias through HA's view, then read the result back from Core.
  const aliases = card.locator("ha-aliases-editor");
  await aliases.evaluate(el=>el.dispatchEvent(new CustomEvent("value-changed",{
    bubbles:true, composed:true, detail:{value:["Lab ceiling light"]},
  })));
  await expect.poll(()=>card.evaluate(async(el:any,id)=>
    (await el.hass.callWS({type:"config/entity_registry/get",entity_id:id})).aliases,registered)
  ).toContain("Lab ceiling light");

  // Save a room mapping while the empty native picker is already visible.
  await showView(cleaner,"clean_areas","ha-more-info-view-vacuum-clean-areas",true);
  await expect(card.locator(".empty-title")).toBeVisible();
  const areaId = await card.evaluate(async(el:any,id)=>{
    const areas = await el.hass.callWS({type:"config/area_registry/list"});
    const kitchen = areas.find((area:any)=>area.name==="Kitchen") ??
      await el.hass.callWS({type:"config/area_registry/create",name:"Kitchen"});
    await el.hass.callWS({type:"config/entity_registry/update",entity_id:id,
      options_domain:"vacuum",options:{area_mapping:{[kitchen.area_id]:["kitchen"]}}});
    return kitchen.area_id;
  },cleaner);
  const room = card.locator('[data-area-id="'+areaId+'"]');
  await expect(room).toBeVisible();
  await measureView(card,"clean_areas");
  await room.click();
  await expect(room.locator(".badge")).toHaveText("1");
  expect(calls.slice(baseline)).toEqual([]);
  await verifyCommand(cleaner,"clean_area",()=>card.getByRole("button",{name:/Start cleaning/i}).click(),
    s=>s.state==="cleaning");
  expect(calls.at(-1).service_data.cleaning_area_id).toEqual([areaId]);
  await showView(registered,"voice_assistants","ha-more-info-view-voice-assistants");
  await expect(aliases).toHaveJSProperty("aliases",["Lab ceiling light"]);

  // Real helper commands, including state-dependent action row reconstruction.
  const timer="timer.audit_timer";
  await configure(timer);
  const timerRow=card.locator("more-info-timer .actions");
  await expect(timerRow).toBeVisible();
  await verifyCommand(timer,"start",()=>timerRow.getByRole("button",{name:"Start",exact:true}).click(),s=>s.state==="active");
  await verifyCommand(timer,"pause",()=>timerRow.getByRole("button",{name:"Pause",exact:true}).click(),s=>s.state==="paused");
  await configure(timer,{show_buttons:false});
  await expect(timerRow).toBeHidden();
  await expect(card.locator("ha-duration-input")).toBeVisible();
  await configure(timer);
  await verifyCommand(timer,"cancel",()=>timerRow.getByRole("button",{name:"Cancel",exact:true}).click(),s=>s.state==="idle");
  const counter="counter.audit_counter";
  await configure(counter);
  const counterRow=card.locator("more-info-counter .actions");
  const initial=Number((await getState(counter)).state);
  await verifyCommand(counter,"increment",()=>counterRow.getByRole("button",{name:"Increment",exact:true}).click(),s=>Number(s.state)===initial+1);
  await verifyCommand(counter,"decrement",()=>counterRow.getByRole("button",{name:"Decrement",exact:true}).click(),s=>Number(s.state)===initial);
  await configure(counter,{show_buttons:false});
  await expect(counterRow).toBeHidden();
  await configure(counter);
  await expect(counterRow).toBeVisible();

  const light=choose("light",s=>s.state==="on"&&s.attributes.supported_color_modes?.includes("hs")&&s.attributes.brightness<255);
  await configure(light);
  const brightness=card.locator("ha-state-control-light-brightness");
  const before=Number((await getState(light)).attributes.brightness);
  const slider=brightness.getByRole("slider");
  await expect(slider).toBeVisible();
  await verifyCommand(light,"turn_on",()=>slider.press("End"),s=>s.state==="on"&&s.attributes.brightness>before);
  // Switching modes is native and must not send a device command.
  const mode=card.locator("ha-icon-button-toggle").filter({has:page.locator(".wheel.color")});
  await expect(mode).toBeVisible();
  const modeCalls=calls.length;
  await mode.click();
  const color=card.locator("light-color-rgb-picker");
  await expect(color).toBeVisible();
  expect(calls.length).toBe(modeCalls);
  await configure(light,{show_control:false});
  await expect(color).toBeHidden();
  await configure(light);
  await expect(color).toBeVisible();

  const fan=choose("fan",s=>s.state==="off"&&s.attributes.percentage_step>20);
  await configure(fan);
  const speed=card.locator("ha-state-control-fan-speed");
  const high=speed.getByRole("radio").first();
  await expect(high).toBeVisible();
  await verifyCommand(fan,"set_percentage",()=>high.click(),s=>s.state==="on"&&s.attributes.percentage>0);
  await configure(fan,{show_control:false});
  await expect(speed).toBeHidden();
  await configure(fan);
  await expect(speed).toBeVisible();

  const media=choose("media_player",s=>s.state==="playing"&&typeof s.attributes.volume_level==="number"&&Boolean(s.attributes.supported_features&1));
  await configure(media);
  const playPause=card.locator("more-info-media_player .center-control").first();
  await expect(playPause).toBeVisible();
  const action=await playPause.getAttribute("action");
  expect(["media_pause","media_play_pause"]).toContain(action);
  await verifyCommand(media,action!,()=>playPause.click(),s=>s.state==="paused");

  const humidifier=choose("humidifier",s=>s.state==="on"&&s.attributes.humidity<90);
  await configure(humidifier);
  const humidity=card.locator("ha-state-control-humidifier-humidity");
  await expect(humidity).toBeVisible();
  const level=Number((await getState(humidifier)).attributes.humidity);
  await verifyCommand(humidifier,"set_humidity",()=>humidity.locator("ha-outlined-icon-button").last().click(),s=>s.attributes.humidity>level);
  await configure(humidifier,{show_control:false});
  await expect(humidity).toBeHidden();
  await configure(humidifier);
  await expect(humidity).toBeVisible();

  const climate=choose("climate",s=>["heat","cool"].includes(s.state)&&typeof s.attributes.temperature==="number");
  await configure(climate);
  const temperature=card.locator("ha-state-control-climate-temperature");
  await expect(temperature).toBeVisible();
  const target=Number((await getState(climate)).attributes.temperature);
  await verifyCommand(climate,"set_temperature",()=>temperature.locator("ha-outlined-icon-button").last().click(),s=>s.attributes.temperature>target);

  // The simulator supplies a full-featured vacuum. Hide only its native
  // command row, not its distinct secondary selector or child navigation.
  const vacuum=choose("vacuum",s=>s.entity_id.includes("ground_floor"));
  await configure(vacuum,{show_buttons:false});
  await expect(card.locator("more-info-vacuum .buttons")).toBeHidden();
  await expect(card.getByRole("button",{name:/Cleaning.*By area/i})).toBeVisible();
  await configure(vacuum);
  await expect(card.locator("more-info-vacuum .buttons")).toBeVisible();

  // Exercise the cover profile and shared header logic on native HA views.
  // Keep the same mounted card through state loss and recovery.
  for (const [source, normal] of [["cover.lab_shutter", "closed"], [light, "on"]]) {
    const domain = source.split(".")[0];
    const id = domain + ".state_visibility_lab";
    const {attributes} = await getState(source);
    const header = card.locator("ha-more-info-state-header");
    const hidden = {show_state: false, show_buttons: false, show_name: false};
    const update = async (state: string) => {
      const result = await request.post(origin + "/api/states/" + id, {headers, data: {state, attributes}});
      expect(result.ok()).toBe(true);
      await expect.poll(() => card.evaluate((el: any, key) => el.hass.states[key]?.state, id)).toBe(state);
    };
    await update(normal);
    await configure(id, hidden);
    const control = card.locator(domain === "cover" ? "ha-state-control-cover" : "ha-state-control-light-brightness");
    await expect(control).toBeVisible();
    for (const state of ["unknown", "unavailable", normal]) {
      await update(state);
      await expect(header).toHaveCount(1);
      await expect(header).toBeHidden();
      await expect(control).toBeAttached();
      await configure(id);
      await expect(header).toBeVisible();
      await configure(id, hidden);
      await expect(header).toBeHidden();
    }
    await expect(control).toBeVisible();
  }

  // Synthetic group states use real demo members. Exercise HA's shared
  // section in all three browser engines, including the cover profile.
  for (const domain of ["light", "cover", "switch"]) {
    const members = all.filter(s => s.entity_id.startsWith(domain + ".") && !s.attributes.entity_id);
    const ids = members.slice(0, 4).map(s => s.entity_id);
    expect(ids.length).toBeGreaterThan(0);
    const id = domain + ".member_visibility_lab";
    const updateGroup = async (entity_id: string[]) => {
      const response = await request.post(origin + "/api/states/" + id, {headers, data: {
        state: members[0].state, attributes: {...members[0].attributes, entity_id},
      }});
      expect(response.ok()).toBe(true);
    };
    await updateGroup(ids);
    await expect.poll(() => card.evaluate((el: any, key) => Boolean(el.hass.states[key]), id)).toBe(true);
    await configure(id);
    const grid = card.locator("more-info-content hui-section");
    await expect(grid).toBeVisible();
    const main = card.locator("more-info-" + domain);
    const original = await main.elementHandle();
    await configure(id, { show_members: false });
    await expect(grid).toHaveJSProperty("hidden", true);
    await updateGroup(ids.slice(-1));
    await expect.poll(() => grid.evaluate((el: any) => el.config.cards.map((c: any) => c.entity))).toEqual(ids.slice(-1));
    await expect(grid).toHaveJSProperty("hidden", true);
    await configure(id);
    await expect(grid).toBeVisible();
    await expect(grid.locator("hui-tile-card")).toHaveCount(1);
    expect(await main.evaluate((node, old) => node === old, original)).toBe(true);
  }

  // The native default view keeps its router even when the last visible
  // component is the state, history or activity. Check actual spacing on
  // the same mounted card in all three engines, including grid restoration.
  const windows = "binary_sensor.summary_spacing_lab";
  const contact = choose("binary_sensor", s => !s.attributes.entity_id);
  const created = await request.post(origin + "/api/states/" + windows, {headers, data: {
    state: "off", attributes: {device_class: "window", entity_id: [contact], friendly_name: "Windows"},
  }});
  expect(created.ok()).toBe(true);
  await expect.poll(() => card.evaluate((el: any, id) => !!el.hass.states[id], windows)).toBe(true);
  const summary = card.locator("ha-more-info-info");
  const spacing = () => summary.evaluate(el => {
    const body = el.shadowRoot!.querySelector<HTMLElement>(".content")!;
    const rows = Array.from(body.children).filter(row =>
      row.localName !== "more-info-content" && row.getBoundingClientRect().height > 0);
    const last = rows.at(-1) as HTMLElement | undefined;
    const grid = body.querySelector("more-info-content")?.shadowRoot?.querySelector<HTMLElement>("hui-section");
    const gap = last && body.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom;
    return {
      last: last?.localName, hidden: grid?.hidden,
      balanced: gap !== undefined && Math.abs(gap - parseFloat(getComputedStyle(body).paddingBottom)) < 1,
      margins: rows.map(row => (row as HTMLElement).style.marginBottom),
    };
  });
  for (const width of [420, 231]) {
    for (const show_history of [true, false]) {
      for (const show_logbook of [true, false]) {
        const last = show_logbook ? "ha-more-info-logbook" : show_history ? "ha-more-info-history" : "state-card-content";
        const margins = Array(1 + Number(show_history) + Number(show_logbook)).fill("");
        for (const show_members of [true, false, true]) {
          await card.evaluate((el: any, cfg) => {
            el.style.width = cfg.width + "px";
            el.setConfig(cfg.options);
          }, {width, options: {entity: windows, show_history, show_logbook, show_members,
            grid_options: {columns: width === 420 ? 12 : 6, rows: width === 420 ? "auto" : 2}}});
          await expect.poll(spacing).toEqual({last, hidden: !show_members, balanced: !show_members,
            margins: show_members ? margins : [...margins.slice(1), "0px"]});
        }
      }
    }
  }
  await configure(contact);
  await expect.poll(spacing).toMatchObject({margins: ["", "", ""]});
  await configure(contact, {show_logbook: false});
  await expect.poll(spacing).toMatchObject({balanced: true, margins: ["", "0px"]});
  await configure(contact);
  await expect.poll(spacing).toMatchObject({margins: ["", "", ""]});

  // Capture real simulated controls, without private household data.
  if(process.env.CAPTURE_README==="1"){
    await page.setViewportSize({width:1500,height:1850});
    await page.emulateMedia({colorScheme:"light"});
    await card.evaluate((el:any,ids)=>{
      // A test-only top-layer dialog stays within HA's context tree while
      // preventing sticky dashboard navigation from covering the capture.
      const surface=document.createElement("dialog");
      surface.style.cssText="padding:0;border:0;max-width:none;max-height:none;overflow:visible;margin:auto;background:transparent";
      const gallery=document.createElement("div");
      gallery.id="readme-gallery";
      gallery.style.cssText="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:start;gap:12px;padding:12px;background:var(--primary-background-color);width:1050px;box-sizing:border-box";
      surface.append(gallery);
      el.parentElement.append(surface);
      surface.showModal();
      for(const [id,name] of ids){
        const copy:any=document.createElement("native-more-info-card");
        copy.setConfig({entity:id,show_name:true,name});copy.hass=el.hass;gallery.append(copy);
      }
    },[["cover.lab_shutter","Shutter"],[light,"Light"],[climate,"Climate"],[humidifier,"Humidifier"],[vacuum,"Vacuum"],[timer,"Timer"]]);
    const gallery=page.locator("#readme-gallery");
    await expect(gallery.locator("ha-more-info-info")).toHaveCount(6);
    await expect(gallery.locator("ha-state-control-cover")).toBeVisible();
    await expect(gallery.locator("ha-state-control-climate-temperature")).toBeVisible();
    await expect(gallery.locator("ha-state-control-humidifier-humidity")).toBeVisible();
    await expect(gallery.locator("ha-state-control-vacuum-status")).toBeVisible();
    await expect(gallery.locator("ha-duration-input")).toBeVisible();
    for(const name of ["Shutter","Light","Climate","Humidifier","Vacuum","Timer"])await expect(gallery.getByRole("heading",{name,exact:true})).toBeVisible();
    await expect.poll(()=>gallery.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.top >=0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
    })).toBe(true);
    mkdirSync("test-results/readme",{recursive:true});
    await gallery.screenshot({path:"test-results/readme/domain-gallery.png",animations:"disabled",timeout:30000});
  }

  // Reproduce Pick inside HA's actual edit-card dialog, including the empty
  // Tracks directory. The simulated player never receives a playback command.
  const offline=choose("media_player",s=>s.entity_id==="media_player.offline_library_lab" && s.state==="unavailable");
  const beforeEdit=calls.length;
  await card.evaluate(async (el:any,entity)=>{
    const url_path="location-lab";
    await el.hass.callWS({type:"lovelace/dashboards/create",title:"Location lab",url_path,
      mode:"storage",show_in_sidebar:false,require_admin:true});
    await el.hass.callWS({type:"lovelace/config/save",url_path,config:{views:[
      {title:"Editor",type:"masonry",cards:[{type:"custom:native-more-info-card",entity,view:"media_browser"}]}
    ]}});
  },offline);
  await page.setViewportSize({width:1280,height:850});
  const openEditor=async()=>{
    // HA consumes ?edit=1 on entry. Always request edit mode on the new
    // document instead of relying on the browser to restore editor history.
    await page.goto(origin+"/location-lab/0?edit=1");
    await page.getByRole("button",{name:"Edit",exact:true}).click({timeout:15000});
  };
  // The dialog host has no box of its own. Assert the visible controls inside it.
  const save=page.locator("hui-dialog-edit-card").getByRole("button",{name:"Save",exact:true});
  await openEditor();
  await expect(location).toHaveJSProperty("value","Media library");
  await location.getByRole("button").press("Enter");
  await picker.locator(".content .title").filter({hasText:"Tracks"}).first().click();
  await expect(picker.locator(".header h1.title")).toHaveText("Tracks");
  await picker.locator(".header-content ha-button").click();
  await expect(picker).toBeHidden();
  await expect(save).toBeVisible();
  await expect(location.getByText("Tracks",{exact:true})).toBeVisible();
  await expect(location).toHaveJSProperty("value","Tracks");
  await showNavigation.click();
  await expect(save).toBeEnabled();
  await save.click();
  await expect(save).toBeHidden();
  await page.setViewportSize({width:390,height:844});
  await openEditor();
  await expect(location).toHaveJSProperty("value","Tracks");
  await expect(editor.locator(".card-options")).toHaveJSProperty("data",{show_name:false,show_navigation:false});
  await location.locator("ha-icon-button").click();
  await expect(location).toHaveJSProperty("value","Media library");
  await expect(picker).toBeHidden();
  await save.click();
  await expect(save).toBeHidden();
  await openEditor();
  await expect(location).toHaveJSProperty("value","Media library");
  expect(calls.slice(beforeEdit)).toEqual([]);
});
