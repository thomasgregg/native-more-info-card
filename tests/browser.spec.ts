import {test, expect} from '@playwright/test';

test.beforeEach(async ({page}) => {
  await page.goto('http://127.0.0.1:8765');
  await page.evaluate(() => customElements.whenDefined('native-more-info-card'));
});
test('cold start waits for native definition, then mounts inside HA context',async ({page})=>{
  await page.evaluate(()=> (window as any).cardFor());
  await expect(page.getByText('Loading native controls…')).toBeVisible();
  await page.evaluate(()=> (window as any).defineNative());
  await expect(page.locator('ha-more-info-info')).toHaveCount(1);
  await expect(page.locator('ha-more-info-info button')).toHaveText('open');
  expect(await page.evaluate(()=> (window as any).fixture.context)).toBe(1);
});
test('1000 state updates preserve native element identity and do not reload registry',async ({page})=>{
  await page.evaluate(()=>{const w=window as any;w.defineNative();w.card=w.cardFor();});
  await expect(page.locator('ha-more-info-info')).toHaveCount(1);
  const result=await page.evaluate(()=>{const w=window as any;const node=w.card.querySelector('ha-more-info-info');for(let i=0;i<1000;i++)w.card.hass=w.hassFor(String(i));return {same:node===w.card.querySelector('ha-more-info-info'),mounts:w.fixture.mounts,registry:w.fixture.registry.length};});
  expect(result).toEqual({same:true,mounts:1,registry:1});
  await expect(page.locator('ha-more-info-info button')).toHaveText('999');
});
test('two cards have independent entity commands; same entity requests deduplicate',async ({page})=>{
  await page.evaluate(()=>{const w=window as any;w.defineNative();w.cardFor('cover.a');w.cardFor('cover.b');w.cardFor('cover.a');});
  await expect(page.locator('ha-more-info-info')).toHaveCount(3);
  await page.locator('ha-more-info-info button').nth(1).click();await page.locator('ha-more-info-info button').nth(2).click();
  expect(await page.evaluate(()=>{const f=(window as any).fixture;return {commands:f.commands,registry:f.registry};})).toEqual({commands:['cover.b','cover.a'],registry:['cover.a','cover.b']});
});
test('entity changes ignore stale registry responses and update only correct view',async ({page})=>{
  await page.evaluate(()=>{const w=window as any;w.defineNative();w.card=w.cardFor();});
  await expect(page.locator('ha-more-info-info button')).toHaveText('open');
  await page.evaluate(()=>{const w=window as any;w.card.setConfig({entity:'cover.b'});});
  await expect(page.locator('ha-more-info-info button')).toHaveText('closed');
  await page.evaluate(()=>{const w=window as any;for(const waiter of w.fixture.waiters)waiter.resolve({entity_id:waiter.id});});
  await expect.poll(()=>page.evaluate(()=> (window as any).card.querySelector('ha-more-info-info').entry?.entity_id)).toBe('cover.b');
});
test('removed while loading never mounts; reattachment initializes once',async ({page})=>{
  await page.evaluate(()=>{const w=window as any;w.card=w.cardFor();w.card.remove();w.defineNative();});
  await expect.poll(()=>page.evaluate(()=> (window as any).fixture.mounts)).toBe(0);
  await page.evaluate(()=>document.body.append((window as any).card));
  await expect(page.locator('ha-more-info-info')).toHaveCount(1);
  expect(await page.evaluate(()=> (window as any).fixture.mounts)).toBe(1);
});
test("By card mounts an inert preview even without the preview property",async({page})=>{
  const registered=await page.evaluate(()=>{
    const w=window as any;
    w.defineNative();
    const picker=document.createElement("hui-card-picker");
    const root=picker.attachShadow({mode:"open"});
    document.body.append(picker);
    const hass=w.hassFor();
    hass.states["cover.a"].attributes={device_class:"shutter",supported_features:15};
    const card=w.card=document.createElement("native-more-info-card") as any;
    card.setConfig(card.constructor.getStubConfig(hass,["cover.a"],[]));
    card.hass=hass;
    root.append(card);
    return w.customCards.find((c:any)=>c.type==="native-more-info-card").preview;
  });
  expect(registered).toBe(true);
  const native=page.locator("hui-card-picker ha-more-info-info");
  await expect(native).toHaveJSProperty("inert",true);
  await expect(native.locator("button")).toHaveText("open");
  await native.locator("button").evaluate((el:HTMLElement)=>el.click());
  expect(await page.evaluate(()=>(window as any).fixture.commands)).toEqual([]);
  await page.evaluate(()=>{
    const card=(window as any).card;
    card.setConfig(card.constructor.getStubConfig(card.hass,[],[]));
  });
  await expect(native).toHaveCount(0);
  await expect(page.locator("hui-card-picker .card-content")).toBeVisible();
});

test('preview uses native content but blocks interaction, then returns to live mode',async ({page})=>{
  await page.evaluate(()=>{const w=window as any;w.defineNative();w.card=w.cardFor('cover.a',true);});
  const native=page.locator('ha-more-info-info');
  await expect(native).toHaveCount(1);
  await expect(native).toHaveJSProperty('inert',true);
  // Programmatic event plus keyboard focus attempt: neither executes commands.
  await native.locator('button').evaluate((el:HTMLElement)=>{el.click();el.focus();});
  expect(await page.evaluate(()=> (window as any).fixture.commands)).toEqual([]);
  expect(await page.evaluate(()=>document.activeElement?.tagName)).not.toBe('BUTTON');
  await page.evaluate(()=> (window as any).card.preview=false);
  await expect(native).toHaveJSProperty('inert',false);
  await native.locator('button').click();
  expect(await page.evaluate(()=> (window as any).fixture.commands)).toEqual(['cover.a']);
});
test("offline startup waits for HA and forwards actual entity states on recovery",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;
    w.defineNative();
    w.card=document.createElement("native-more-info-card");
    w.card.setConfig({entity:"cover.a"});
    w.card.hass={...w.hassFor(),connection:{connected:false},states:{}};
    document.body.append(w.card);
  });
  await expect(page.locator("ha-card")).toHaveJSProperty("inert",true);
  await expect(page.locator("ha-alert")).toHaveCount(0);
  for(const state of ["unavailable","unknown","open"]){
    await page.evaluate(s=>{const w=window as any;w.card.hass=w.hassFor(s);},state);
    await expect(page.locator("ha-card")).toHaveJSProperty("inert",false);
    await expect.poll(()=>page.locator("ha-more-info-info").evaluate((el:any)=>el.hass.states["cover.a"].state)).toBe(state);
  }
  expect(await page.evaluate(()=> (window as any).fixture.commands)).toEqual([]);
});

test('missing entity and disconnect recover and offline body is inert',async ({page})=>{
  await page.evaluate(()=>{const w=window as any;w.defineNative();w.card=w.cardFor();});
  await expect(page.locator('ha-more-info-info')).toHaveCount(1);
  await page.evaluate(()=>{const w=window as any;w.card.hass={...w.hassFor(),connected:false};});
  await expect(page.locator("ha-alert")).toHaveCount(0);
  await expect(page.locator("ha-card")).toHaveJSProperty("inert",true);
  await page.locator("ha-more-info-info button").evaluate((el:HTMLElement)=>el.click());
  expect(await page.evaluate(()=> (window as any).fixture.commands)).toEqual([]);
  expect(await page.locator('ha-more-info-info').evaluate(e=>(e.parentElement as HTMLElement).inert)).toBeTruthy();
  await page.evaluate(()=>{const w=window as any;w.card.hass=w.hassFor();});
  await expect(page.locator("ha-card")).toHaveJSProperty("inert",false);
  expect(await page.evaluate(()=> (window as any).fixture.mounts)).toBe(1);
  expect(await page.locator('ha-more-info-info').evaluate(e=>(e.parentElement as HTMLElement).inert)).toBeFalsy();
  await page.evaluate(()=>{const w=window as any;w.card.hass={...w.hassFor(),states:{}};});
  await expect(page.getByText('Entity not found')).toBeVisible();
  await expect(page.locator('ha-more-info-info')).toHaveCount(0);
  await page.evaluate(()=>{const w=window as any;w.card.hass=w.hassFor();});
  await expect(page.locator('ha-more-info-info')).toHaveCount(1);
});
test('100 attach/detach cycles balance native instance lifetimes',async ({page})=>{
  await page.evaluate(()=>{const w=window as any;w.defineNative();w.card=w.cardFor();});
  await expect(page.locator('ha-more-info-info')).toHaveCount(1);
  const result=await page.evaluate(async()=>{const w=window as any;for(let i=0;i<100;i++){w.card.remove();document.body.append(w.card);await new Promise(r=>setTimeout(r,0));}w.card.remove();return {mounts:w.fixture.mounts,unmounts:w.fixture.unmounts};});
  expect(result.mounts).toBe(101);expect(result.mounts).toBe(result.unmounts);
});

test('name is opt-in and toggling it preserves native control identity', async ({page})=>{
  await page.evaluate(()=>{const w=window as any;w.defineNative();w.card=w.cardFor();});
  await expect(page.locator('ha-more-info-info')).toHaveCount(1);
  const heading=page.locator('ha-card > h1.card-header');
  const native=page.locator('ha-more-info-info');
  const original=await native.elementHandle();
  await expect(heading).toHaveCount(0);
  await page.evaluate(()=>{const w=window as any;w.card.setConfig({entity:'cover.a',show_name:true});});
  await expect(heading).toHaveText('A');
  await page.evaluate(()=>{const w=window as any;const hass=w.hassFor();hass.states['cover.a'].attributes.friendly_name='Renamed';w.card.hass=hass;});
  await expect(heading).toHaveText('Renamed');
  await page.evaluate(()=>{const w=window as any;w.card.setConfig({entity:'cover.a',show_name:true,name:'My gate'});});
  await expect(heading).toHaveText('My gate');
  await page.evaluate(()=>{const w=window as any;w.card.setConfig({entity:'cover.a',show_name:false,name:'My gate'});});
  await expect(heading).toHaveCount(0);
  await page.evaluate(()=>{const w=window as any;w.card.setConfig({entity:'cover.a',show_name:true,name:'My gate'});});
  await expect(heading).toHaveText('My gate');
  await page.evaluate(()=>{const w=window as any;w.card.setConfig({entity:'cover.a',show_name:true,name:'   '});});
  await expect(heading).toHaveText('Renamed');
  await page.evaluate(()=>{const w=window as any;w.card.setConfig({entity:'cover.a'});});
  await expect(heading).toHaveCount(0);
  expect(await native.evaluate((el,old)=>el===old,original)).toBeTruthy();
  expect(await page.evaluate(()=> (window as any).fixture.mounts)).toBe(1);
});

test("adaptive editor preserves hidden config and never mounts native controls",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;w.defineNative();
    w.editor=document.createElement("native-more-info-card-editor");
    w.editor.setConfig({entity:"cover.a",show_favorites:false,grid_options:{columns:6}});
    const hass=w.hassFor();hass.states["cover.a"].attributes.supported_features=7;
    hass.states["cover.b"].attributes.supported_features=11;
    w.editor.hass=hass;
    document.body.append(w.editor);
    w.changes=[];w.editor.addEventListener("config-changed",(e:any)=>w.changes.push(e.detail.config));
  });
  const form=page.locator("ha-form.card-options");
  await expect.poll(()=>form.evaluate((e:any)=>e.schema.map((s:any)=>s.name))).toEqual(["show_name","show_state","show_control","show_buttons","show_favorites","details"]);
  await page.evaluate(()=>{
    const w=window as any;const f=w.editor.querySelector(".card-options");
    f.dispatchEvent(new CustomEvent("value-changed",{detail:{value:{...f.data,show_buttons:false}},bubbles:true}));
  });
  expect(await page.evaluate(()=> (window as any).changes[0])).toEqual({entity:"cover.a",show_favorites:false,grid_options:{columns:6},show_buttons:false});
  await page.evaluate(()=>{
    const w=window as any;const f=w.editor.querySelector(".card-selection");
    f.dispatchEvent(new CustomEvent("value-changed",{detail:{value:{...f.data,entity:"cover.b"}},bubbles:true}));
  });
  await expect.poll(()=>form.evaluate((e:any)=>e.schema.map((s:any)=>s.name))).toEqual(["show_name","show_state","show_control","show_buttons","details"]);
  await expect(page.locator("native-more-info-card-editor ha-alert")).toHaveCount(0);
  expect(await page.evaluate(()=> (window as any).changes[1])).toEqual({entity:"cover.b",show_favorites:false,grid_options:{columns:6},show_buttons:false});
  await page.evaluate(()=>{
    const w=window as any;const f=w.editor.querySelector(".card-options");
    f.dispatchEvent(new CustomEvent("value-changed",{detail:{value:{...f.data,show_buttons:true}},bubbles:true}));
  });
  expect(await page.evaluate(()=> (window as any).changes[2])).toEqual({entity:"cover.b",show_favorites:false,grid_options:{columns:6}});
  await expect(page.locator("ha-more-info-info")).toHaveCount(0);
  expect(await page.evaluate(()=> (window as any).fixture.commands)).toEqual([]);
});

test("per-card zoom updates Sections and Masonry without remounting native controls", async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;
    w.defineNative();
    const config={entity:"cover.a",grid_options:{rows:"auto"}};
    w.card=w.cardFor();
    w.card.layout="grid";
    w.card.setConfig(config);
    w.card.style.width="246px";
    w.other=w.cardFor("cover.b");
    w.editor=document.createElement("native-more-info-card-editor");
    w.editor.setConfig(config);
    w.editor.hass=w.hassFor();
    w.editor.addEventListener("config-changed",(e:CustomEvent)=>w.card.setConfig(e.detail.config));
    document.body.append(w.editor);
  });
  const card=page.locator("native-more-info-card").first();
  const control=card.locator("ha-more-info-info");
  await expect(control.locator("button")).toHaveText("open");
  const native=await control.elementHandle();
  const shell=card.locator("ha-card");
  const field=page.locator("native-more-info-card-editor ha-input");
  await control.evaluate(el=>el.style.height="300px");
  const layout=()=>card.evaluate((el:any)=>({
    rows:el.getGridOptions().min_rows,
    columns:el.getGridOptions().min_columns,
    masonry:el.getCardSize(),
  }));
  await expect.poll(layout).toEqual({rows:5,columns:6,masonry:6});
  await expect(field).toHaveJSProperty("value","100");
  const writeZoom=(zoom:string)=>field.evaluate((el:any,value)=>{el.value=value;},zoom);
  const commitZoom=()=>field.dispatchEvent("focusout");
  await writeZoom("80");
  await expect(shell).toHaveCSS("zoom","1");
  await commitZoom();
  await expect.poll(layout).toEqual({rows:4,columns:5,masonry:5});
  await expect.poll(()=>shell.evaluate(el=>Math.round(el.getBoundingClientRect().width))).toBe(246);
  await expect.poll(()=>shell.evaluate(el=>Math.round(el.getBoundingClientRect().height))).toBe(240);
  expect(await control.evaluate((el,original)=>el===original,native)).toBe(true);
  await expect(page.locator("native-more-info-card").nth(1).locator("ha-card")).toHaveCSS("zoom","1");
  await writeZoom("50");
  await commitZoom();
  await expect.poll(layout).toEqual({rows:3,columns:4,masonry:3});
  await expect.poll(()=>shell.evaluate(el=>Math.round(el.getBoundingClientRect().height))).toBe(150);
  await control.locator("button").click();
  expect(await page.evaluate(()=> (window as any).fixture.commands)).toEqual(["cover.a"]);
  await writeZoom("4");
  await expect(shell).toHaveCSS("zoom","0.5");
  await writeZoom("40");
  await field.dispatchEvent("keydown",{key:"Enter"});
  await expect.poll(layout).toEqual({rows:2,columns:3,masonry:3});
  await writeZoom("");
  await commitZoom();
  await expect.poll(layout).toEqual({rows:5,columns:6,masonry:6});
  await expect(shell).toHaveCSS("zoom","1");
  expect(await control.evaluate((el,original)=>el===original,native)).toBe(true);
});

test("edge-to-edge content follows all four themed corners without changing the controls",async({page})=>{
  // A square, opaque native surface touches every edge, like a media header
  // or a camera. Check the rendered pixels, including a live theme change.
  await page.addStyleTag({content:`
    body { background: white }
    ha-card { position:relative; width:240px; border-radius:var(--ha-card-border-radius) }
    ha-more-info-info { height:120px; position:relative }
    ha-more-info-info:before { content:""; position:absolute; inset:0; background:black }
    ha-more-info-info button { position:relative; margin:30px }
  `});
  await page.evaluate(()=>{const w=window as any;w.defineNative();w.cardFor();});
  const shell=page.locator("ha-card");
  const button=shell.getByRole("button");
  await expect(button).toBeVisible();
  for (const radius of [24,0,36]) {
    await shell.evaluate((el,r)=>el.style.setProperty("--ha-card-border-radius",r+"px"),radius);
    const png=await shell.screenshot({animations:"disabled",scale:"css"});
    const samples=await page.evaluate(async data=>{
      const img=new Image();
      img.src="data:image/png;base64,"+data;
      await img.decode();
      const canvas=document.createElement("canvas");
      const w=canvas.width=img.width, h=canvas.height=img.height;
      const ctx=canvas.getContext("2d")!;
      ctx.drawImage(img,0,0);
      const red=(x:number,y:number)=>ctx.getImageData(x,y,1,1).data[0];
      return [red(2,2),red(w-3,2),red(2,h-3),red(w-3,h-3),red(w/2,2),red(w/2,h-3)];
    },png.toString("base64"));
    const corner=radius===0?0:255;
    expect(samples).toEqual([corner,corner,corner,corner,0,0]);
  }
  await button.focus();
  await expect(button).toBeFocused();
  await button.press("Enter");
  expect(await page.evaluate(()=>(window as any).fixture.commands)).toEqual(["cover.a"]);
});

test("intrinsic size updates notify only a fixed Sections grid, never Masonry or auto",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;w.defineNative();w.card=w.cardFor();
    w.card.layout="masonry";w.notifications=0;
    w.card.addEventListener("card-updated",()=>w.notifications++);
  });
  const native=page.locator("ha-more-info-info");
  await expect(native).toHaveCount(1);
  await native.evaluate((el:HTMLElement)=>el.style.height="180px");
  await expect.poll(()=>page.evaluate(()=> (window as any).card.getGridOptions().min_rows)).toBe(3);
  expect(await page.evaluate(()=> (window as any).notifications)).toBe(0);
  await page.evaluate(()=>{
    const w=window as any;w.card.layout="grid";w.card.setConfig({entity:"cover.a",grid_options:{columns:6,rows:1}});
  });
  await native.evaluate((el:HTMLElement)=>el.style.height="350px");
  await expect.poll(()=>page.evaluate(()=> (window as any).card.getGridOptions().min_rows)).toBe(6);
  expect(await page.evaluate(()=> (window as any).notifications)).toBe(1);
  const shell=page.locator("ha-card");
  await expect(shell).toHaveCSS("overflow-y","clip");
  expect(await shell.evaluate(el=>el.clientHeight>=el.scrollHeight)).toBe(true);
  await page.evaluate(()=> (window as any).card.setConfig({entity:"cover.a",grid_options:{rows:"auto"}}));
  await native.evaluate((el:HTMLElement)=>el.style.height="450px");
  await expect.poll(()=>page.evaluate(()=> (window as any).card.getGridOptions().min_rows)).toBe(8);
  expect(await page.evaluate(()=> (window as any).notifications)).toBe(1);
});

test("layout measurement bridge isolates exact configs and updates a detached probe across width changes",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;w.defineNative();
    w.configA={entity:"cover.a",grid_options:{columns:6,rows:1}};
    w.configB={...w.configA,grid_options:{columns:6,rows:1}};
    const create=(config:any,rendered:boolean)=>{
      const parent:any=document.createElement("hui-card");
      parent.config=config;
      const card:any=document.createElement("native-more-info-card");
      card.setConfig(config);card.preview=true;card.hass=w.hassFor();
      parent.append(card);
      if(rendered){
        card.layout="grid";
        const dialog=document.createElement("hui-dialog-edit-card");dialog.append(parent);document.body.append(dialog);
      }
      return {parent,card};
    };
    w.a=create(w.configA,true);w.b=create(w.configB,true);
    w.probeA=create(w.configA,false);w.probeB=create(w.configB,false);
    w.eventsA=0;w.eventsB=0;
    for(const key of ["A","B"]) {
      const probe=w["probe"+key];
      probe.parent.addEventListener("card-updated",()=>{w["events"+key]++;probe.card.getGridOptions();});
      probe.card.getGridOptions();
    }
  });
  const a=page.locator("hui-dialog-edit-card").first().locator("ha-more-info-info");
  const b=page.locator("hui-dialog-edit-card").last().locator("ha-more-info-info");
  await expect(a).toHaveCount(1);await expect(b).toHaveCount(1);
  await a.evaluate((el:HTMLElement)=>el.style.height="180px");
  await b.evaluate((el:HTMLElement)=>el.style.height="350px");
  const minima=()=>page.evaluate(()=>{const w=window as any;return [w.probeA.card.getGridOptions().min_rows,w.probeB.card.getGridOptions().min_rows];});
  await expect.poll(minima).toEqual([3,6]);
  // HA changes parent.config without reconfiguring the detached child.
  await page.evaluate(()=>{
    const w=window as any;const next={...w.configA,grid_options:{columns:12,rows:1}};
    w.probeA.parent.config=next;w.a.parent.config=next;w.a.card.setConfig(next);
  });
  await a.evaluate((el:HTMLElement)=>el.style.height="470px");
  await expect.poll(minima).toEqual([8,6]);
  expect(await page.evaluate(()=> (window as any).probeA.card.getGridOptions().max_rows)).toBe(8);
  await a.evaluate((el:HTMLElement)=>el.style.height="700px");
  await expect.poll(()=>page.evaluate(()=> (window as any).a.card.getGridOptions().min_rows)).toBe(12);
  await expect.poll(minima).toEqual([8,6]); // native picker limit only
  await page.evaluate(()=> (window as any).a.parent.parentElement.remove());
  await expect.poll(minima).toEqual([undefined,6]);
  const result=await page.evaluate(()=>{const w=window as any;return {eventsA:w.eventsA,eventsB:w.eventsB,commands:w.fixture.commands};});
  expect(result.eventsA).toBeGreaterThan(0);expect(result.eventsB).toBeGreaterThan(0);expect(result.commands).toEqual([]);
});

test("live locale changes update editor labels and status without replacing native content",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;w.defineNative();w.card=w.cardFor();
    w.editor=document.createElement("native-more-info-card-editor");
    w.editor.setConfig({entity:"cover.a",show_buttons:false});
    document.body.append(w.editor);
    w.useLanguage=(language:string,native?:string)=>{
      const hass=w.hassFor();hass.locale={language};hass.states["cover.a"].attributes.supported_features=15;
      if(native)hass.localize=(key:string)=>key.endsWith("show_name")?native:undefined;
      w.card.hass=hass;w.editor.hass=hass;
    };
    w.useLanguage("en");
  });
  const control=page.locator("ha-more-info-info");
  await expect(control).toHaveCount(1);
  const old=await control.elementHandle();
  const labels=()=>page.locator("ha-form").evaluateAll((forms:any[])=>forms.flatMap(el=>el.schema.map((field:any)=>el.computeLabel(field))));
  await expect.poll(labels).toContain("Show action buttons");
  await page.evaluate(()=> (window as any).useLanguage("fr-CH"));
  await expect.poll(labels).toContain("Afficher les boutons d’action");
  await expect(page.locator("native-more-info-card-editor ha-alert")).toHaveCount(0);
  await page.evaluate(()=> (window as any).useLanguage("fr-CH","Nom natif"));
  await expect.poll(labels).toContain("Nom natif");
  await page.evaluate(()=> (window as any).useLanguage("de-AT"));
  await expect.poll(labels).toContain("Aktionsschaltflächen anzeigen");
  await page.evaluate(()=> (window as any).useLanguage("ar"));
  await expect.poll(labels).toContain("Show action buttons");
  expect(await control.evaluate((el,node)=>el===node,old)).toBeTruthy();
  await page.evaluate(()=>{const w=window as any;w.card.hass={...w.hassFor(),language:"fr",connected:false};});
  await expect(page.locator("native-more-info-card ha-alert")).toHaveCount(0);
  await page.evaluate(()=>{const w=window as any;w.card.hass={...w.hassFor(),language:"de",connected:false};});
  await expect(page.locator("native-more-info-card ha-alert")).toHaveCount(0);
  expect(await control.evaluate((el,node)=>el===node,old)).toBeTruthy();
  expect(await page.evaluate(()=> (window as any).fixture.commands)).toEqual([]);
});

test("theme metadata update remeasures row metrics without a native resize",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;w.defineNative();w.card=w.cardFor();
    w.card.layout="grid";w.card.setConfig({entity:"cover.a",grid_options:{rows:1}});
    w.card.hass={...w.hassFor(),themes:{}};
  });
  const native=page.locator("ha-more-info-info");
  await native.evaluate((el:HTMLElement)=>el.style.height="180px");
  const rows=()=>page.evaluate(()=> (window as any).card.getGridOptions().min_rows);
  await expect.poll(rows).toBe(3);
  const height=await page.locator("ha-card").evaluate(el=>el.getBoundingClientRect().height);
  await page.evaluate(()=>{const w=window as any;w.card.style.setProperty("--row-height","40px");w.card.style.setProperty("--row-gap","5px");w.card.hass={...w.hassFor(),themes:{}};});
  await expect.poll(rows).toBe(5);
  expect(await page.locator("ha-card").evaluate(el=>el.getBoundingClientRect().height)).toBe(height);
});

test("editor name field follows visibility, preserves override, clears back to entity default",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;w.editor=document.createElement("native-more-info-card-editor");
    w.editor.setConfig({entity:"cover.a"});w.editor.hass=w.hassFor();document.body.append(w.editor);
    w.changes=[];w.editor.addEventListener("config-changed",(e:any)=>w.changes.push(e.detail.config));
    w.edit=(update:any)=>{const f=w.editor.querySelector("entity" in update?".card-selection":".card-options");f.dispatchEvent(new CustomEvent("value-changed",{detail:{value:{...f.data,...update}},bubbles:true}));};
  });
  const form=page.locator("ha-form.card-options");
  const field=()=>form.evaluate((e:any)=>e.schema.find((s:any)=>s.name==="name")??null);
  expect(await field()).toBeNull();
  await page.evaluate(()=> (window as any).edit({show_name:true}));
  expect(await field()).toEqual({name:"name",default:"A",selector:{text:{}}});
  expect(await form.evaluate((e:any)=>e.data.name)).toBe("");
  await page.evaluate(()=> (window as any).edit({name:"Custom name"}));
  expect(await form.evaluate((e:any)=>e.data.name)).toBe("Custom name");
  await page.evaluate(()=> (window as any).edit({show_name:false}));
  expect(await field()).toBeNull();
  await page.evaluate(()=> (window as any).edit({show_name:true}));
  expect(await form.evaluate((e:any)=>e.data.name)).toBe("Custom name");
  await page.evaluate(()=> (window as any).edit({entity:"cover.b"}));
  expect(await field()).toEqual({name:"name",default:"B",selector:{text:{}}});
  expect(await form.evaluate((e:any)=>e.data.name)).toBe("Custom name");
  await page.evaluate(()=>{const w=window as any;const f=w.editor.querySelector(".card-options");const {name,...value}=f.data;f.dispatchEvent(new CustomEvent("value-changed",{detail:{value},bubbles:true}));});
  expect(await page.evaluate(()=> (window as any).changes.at(-1))).toEqual({entity:"cover.b",show_name:true});
  expect(await form.evaluate((e:any)=>e.data.name)).toBe("");
});

test("native visibility detects lazy domain controls, scopes discovery to its editor, and fails open for unknown controls",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;
    customElements.define("ha-more-info-info",class extends HTMLElement {
      private idValue="";
      set entityId(value:string){this.idValue=value;} get entityId(){return this.idValue;}
      connectedCallback(){
        if(this.shadowRoot)return;
        this.attachShadow({mode:"open"}).innerHTML='<div class="container"><div class="content"><ha-more-info-history>History</ha-more-info-history><more-info-content></more-info-content></div></div>';
        this.shadowRoot!.querySelector("more-info-content")!.attachShadow({mode:"open"}).innerHTML='<more-info-light></more-info-light>';
      }
    });
    const dialog=document.createElement("hui-dialog-edit-card");
    const editor:any=document.createElement("native-more-info-card-editor");
    const card:any=document.createElement("native-more-info-card");
    const config={entity:"light.audit",show_control:false,show_history:false};
    const hass={...w.hassFor(),states:{"light.audit":{entity_id:"light.audit",state:"on",attributes:{}}}};
    editor.setConfig(config);editor.hass=hass;
    card.setConfig(config);card.preview=true;card.hass=hass;
    dialog.append(editor,card);document.body.append(dialog);
    w.card=card;w.editor=editor;
  });
  const control=page.locator("ha-state-control-light-brightness");
  await expect(page.locator("ha-more-info-history")).toBeHidden();
  await page.evaluate(()=>{
    customElements.define("more-info-light",class extends HTMLElement{
      connectedCallback(){
        this.attachShadow({mode:"open"}).innerHTML='<div><ha-more-info-state-header>On</ha-more-info-state-header><ha-state-control-light-brightness>Brightness</ha-state-control-light-brightness><ha-more-info-control-select-container><!-- empty --></ha-more-info-control-select-container><ha-future-control>Future</ha-future-control><ha-other-entity></ha-other-entity></div>';
        this.shadowRoot!.querySelector("ha-other-entity")!.attachShadow({mode:"open"}).innerHTML='<ha-state-control-toggle>Other entity</ha-state-control-toggle>';
      }
    });
  });
  await expect(control).toBeHidden();
  await expect(page.locator("ha-future-control")).toBeVisible();
  await expect(page.locator("ha-state-control-toggle")).toBeVisible();
  await expect.poll(()=>page.evaluate(()=> (window as any).editor.querySelector(".card-options").schema.map((s:any)=>s.name))).toEqual(["show_name","show_state","show_control","show_history","details"]);
  const menus=page.locator("ha-more-info-control-select-container");
  const fields=()=>page.evaluate(()=>(window as any).editor.querySelector(".card-options").schema.map((s:any)=>s.name));
  await expect(menus).toBeHidden();
  await menus.evaluate(el=>el.innerHTML="<ha-control-select-menu>Mode</ha-control-select-menu>");
  await expect(menus).toBeVisible();
  await expect.poll(fields).toContain("show_secondary_controls");
  await menus.evaluate(el=>el.replaceChildren());
  await expect.poll(fields).not.toContain("show_secondary_controls");
  // The switch stays editable even if the entity loses its state mid-edit.
  const header=page.locator("ha-more-info-state-header");
  await page.evaluate(()=>{
    const w=window as any;
    w.editor.addEventListener("config-changed",(e:CustomEvent)=>w.card.setConfig(e.detail.config));
  });
  const setStateVisible=(show_state:boolean)=>page.locator("ha-form.card-options").evaluate((form:any,value)=>{
    form.dispatchEvent(new CustomEvent("value-changed",{detail:{value:{...form.data,show_state:value}}}));
  },show_state);
  await setStateVisible(false);
  for(const state of ["unknown","unavailable","on"]){
    await page.evaluate(value=>{
      const {card,editor}=window as any;
      const current=card.hass.states["light.audit"];
      editor.hass=card.hass={...card.hass,states:{"light.audit":{...current,state:value}}};
    },state);
    await expect.poll(fields).toContain("show_state");
    await expect(header).toBeHidden();
    await setStateVisible(true);
    await expect(header).toBeVisible();
    await setStateVisible(false);
    await expect(header).toBeHidden();
  }
  await page.evaluate(()=> (window as any).card.setConfig({entity:"light.audit"}));
  await expect(control).toBeVisible();
  await expect(page.locator("ha-more-info-history")).toBeVisible();
});

test("native child navigation relays its exact payload once and cancels stale requests",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;w.defineNative();
    // Model HA's app shadow root and native dialog event boundary, without
    // calling any service or implementing the child view ourselves.
    const host=document.createElement("home-assistant");
    const root=host.attachShadow({mode:"open"});
    document.body.append(host);
    const card=w.card=w.cardFor();
    root.append(card);
    w.relayed=[];w.openRequests=[];
    root.addEventListener("hass-more-info",(event:any)=>{
      const id=event.detail.entityId;
      w.openRequests.push(id);
      // The app opens asynchronously, as HA's real dialog manager does.
      setTimeout(()=>{
        root.querySelector("ha-more-info-dialog")?.remove();
        const dialog=document.createElement("ha-more-info-dialog");
        const dialogRoot=dialog.attachShadow({mode:"open"});
        const adaptive=document.createElement("ha-adaptive-dialog") as any;
        adaptive.open=true;
        // Real element is not needed for this fixture: use the native tag
        // and instance without connecting its control lifecycle.
        const fake=document.createElement("ha-more-info-info") as any;
        fake.entityId=id;fake.hass=w.hassFor();
        adaptive.append(fake);dialogRoot.append(adaptive);root.append(dialog);
        adaptive.addEventListener("show-child-view",(e:any)=>w.relayed.push(e.detail));
      },80);
    });
    w.requestChild=()=>{
      const payload={viewTag:"ha-test-child",viewTitle:"Test",viewParams:{entityId:card.querySelector("ha-more-info-info").entityId},viewImport:()=>Promise.resolve(),viewHeaderTag:"ha-test-child-action"};
      w.payload=payload;
      card.querySelector("ha-more-info-info").dispatchEvent(new CustomEvent("show-child-view",{detail:payload,bubbles:true,composed:true}));
    };
  });
  const card=page.locator("native-more-info-card");
  await expect(card.locator("ha-more-info-info")).toBeVisible();
  await page.evaluate(()=> (window as any).requestChild());
  await expect.poll(()=>page.evaluate(()=>{const w=window as any;return w.relayed.length===1&&w.relayed[0]===w.payload;})).toBe(true);
  await page.evaluate(()=>{const w=window as any;w.requestChild();w.card.setConfig({entity:"cover.b"});});
  await expect.poll(()=>page.evaluate(()=> (window as any).openRequests.length)).toBe(2);
  await page.waitForTimeout(150);
  expect(await page.evaluate(()=> (window as any).relayed.length)).toBe(1);
  await page.evaluate(()=>{const w=window as any;w.card.preview=true;});
  await expect(card.locator("ha-more-info-info")).toHaveJSProperty("inert",true);
  await page.evaluate(()=> (window as any).requestChild());
  expect(await page.evaluate(()=> (window as any).openRequests.length)).toBe(2);
});

test("card-origin navigation exits only the initial child, with native safeguards and cleanup",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;w.defineNative();
    const app=document.createElement("home-assistant");
    const root=app.attachShadow({mode:"open"});
    document.body.append(app);
    const card=w.card=w.cardFor();
    root.append(card);
    w.initial={viewTag:"ha-test-child",viewParams:{page:1}};
    w.nested={viewTag:"ha-test-child",viewParams:{page:2}};
    w.closes=0;w.nativeBacks=0;

    // Model the native event surface and rendered child wrapper. Use the
    // same dialog instance across openings to catch leaked ownership.
    const dialog=w.dialog=document.createElement("ha-more-info-dialog") as any;
    const dr=dialog.attachShadow({mode:"open"});
    const adaptive=w.adaptive=document.createElement("ha-adaptive-dialog") as any;
    adaptive.preventScrimClose=false;adaptive.open=false;
    dr.append(adaptive);root.append(dialog);
    let nativeStack:any[]=[];
    const render=()=>{
      adaptive.replaceChildren();
      if (!adaptive.open)return;
      if (nativeStack.length){
        const nav=document.createElement("ha-icon-button-prev");
        nav.slot="headerNavigationIcon";
        nav.addEventListener("click",nativeBack);
        const wrapper=document.createElement("div");wrapper.className="child-view";
        const detail=nativeStack.at(-1);
        const child=document.createElement(detail.viewTag) as any;child.params=detail.viewParams;
        wrapper.append(child);adaptive.append(nav,wrapper);
      }else{
        const info=document.createElement("ha-more-info-info") as any;
        info.entityId="cover.a";info.hass=w.hassFor();adaptive.append(info);
      }
    };
    const nativeBack=()=>{w.nativeBacks++;nativeStack.pop();render()};
    adaptive.addEventListener("show-child-view",(e:any)=>{nativeStack.push(e.detail);render()});
    dialog.addEventListener("close-child-view",nativeBack);
    dialog.closeDialog=()=>{
      adaptive.open=false;nativeStack=[];w.closes++;render();
      dialog.dispatchEvent(new CustomEvent("dialog-closed",{detail:{dialog:dialog.localName},bubbles:true,composed:true}));
    };
    root.addEventListener("hass-more-info",()=>{
      adaptive.open=true;adaptive.preventScrimClose=false;nativeStack=[];render();
    });
    const dispatch=(where:Element,type:string,detail?:any)=>where.dispatchEvent(new CustomEvent(type,{detail,bubbles:true,composed:true,cancelable:true}));
    w.openCard=()=>dispatch(card.querySelector("ha-more-info-info"),"show-child-view",w.initial);
    w.openNormal=()=>dispatch(card,"hass-more-info",{entityId:"cover.a"});
    w.openNested=()=>dispatch(adaptive.querySelector(".child-view").firstElementChild,"show-child-view",w.nested);
    w.openNormalChild=()=>dispatch(adaptive.querySelector("ha-more-info-info"),"show-child-view",w.initial);
    w.back=()=>adaptive.querySelector("ha-icon-button-prev").click();
    w.finish=()=>dispatch(adaptive.querySelector(".child-view").firstElementChild,"close-child-view");
    w.snapshot=()=>({open:adaptive.open,page:(adaptive.querySelector(".child-view")?.firstElementChild as any)?.params?.page??null,closes:w.closes,backs:w.nativeBacks});
  });
  const state=()=>page.evaluate(()=> (window as any).snapshot());
  const run=(action:string)=>page.evaluate(name=>(window as any)[name](),action);
  await expect(page.locator("native-more-info-card ha-more-info-info")).toBeVisible();
  await run("openCard");
  await expect.poll(state).toEqual({open:true,page:1,closes:0,backs:0});
  await run("openNested");
  await expect.poll(state).toEqual({open:true,page:2,closes:0,backs:0});
  await run("back");
  await expect.poll(state).toEqual({open:true,page:1,closes:0,backs:1});
  await run("back");
  await expect.poll(state).toEqual({open:false,page:null,closes:1,backs:1});
  // Completing a native child through its ordinary close-child-view event
  // has the same exit semantics, without intercepting the underlying action.
  await run("openCard");
  await expect.poll(state).toEqual({open:true,page:1,closes:1,backs:1});
  await run("finish");
  await expect.poll(state).toEqual({open:false,page:null,closes:2,backs:1});
  // Dirty/blocked native view: leave the standard HA navigation untouched.
  await run("openCard");
  await expect.poll(state).toEqual({open:true,page:1,closes:2,backs:1});
  await page.evaluate(()=>{(window as any).adaptive.preventScrimClose=true;});
  await run("back");
  await expect.poll(state).toEqual({open:true,page:null,closes:2,backs:2});
  // A normal request supersedes our ownership even on the same dialog.
  await run("openCard");
  await expect.poll(state).toEqual({open:true,page:1,closes:2,backs:2});
  await run("openNormal");
  await run("openNormalChild");
  await run("back");
  await expect.poll(state).toEqual({open:true,page:null,closes:2,backs:3});
});

test("action visibility recognizes audited native rows without hiding unknown or protected actions",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;
    customElements.define("ha-more-info-info",class extends HTMLElement {
      private idValue="";
      set entityId(value:string){this.idValue=value;} get entityId(){return this.idValue;}
      connectedCallback(){
        if(this.shadowRoot)return;
        this.attachShadow({mode:"open"}).innerHTML='<div class="container"><div class="content"><more-info-content></more-info-content></div></div>';
        this.shadowRoot!.querySelector("more-info-content")!.attachShadow({mode:"open"}).innerHTML='<more-info-timer></more-info-timer>';
      }
    });
    customElements.define("more-info-timer",class extends HTMLElement {
      connectedCallback(){
        this.attachShadow({mode:"open"}).innerHTML='<div class="controls"><ha-duration-input>Duration</ha-duration-input><div class="actions" id="known"><ha-button>Start</ha-button></div><div class="actions" id="unknown"><ha-button>Unknown</ha-button><ha-future-control>Future</ha-future-control></div></div><div class="actions" id="unscoped"><ha-button>Other</ha-button></div>';
      }
    });
    const card:any=w.card=document.createElement("native-more-info-card");
    card.setConfig({entity:"timer.audit",show_buttons:false});
    card.hass={...w.hassFor(),states:{"timer.audit":{entity_id:"timer.audit",state:"idle",attributes:{}}}};
    document.body.append(card);
  });
  const known=page.locator("#known");
  await expect(known).toBeHidden();
  await expect(page.locator("#unknown")).toBeVisible();
  await expect(page.locator("#unscoped")).toBeVisible();
  await expect(page.locator("ha-duration-input")).toBeVisible();
  // Native update changes the structure: stop filtering immediately.
  await known.evaluate(el=>el.append(document.createElement("ha-future-control")));
  await expect(known).toBeVisible();
  await known.evaluate(el=>el.lastElementChild!.remove());
  await expect(known).toBeHidden();
  await page.evaluate(()=> (window as any).card.setConfig({entity:"timer.audit"}));
  await expect(known).toBeVisible();
});

test("Details editor round-trips the initial mode and omits the default",async({page})=>{
  const result=await page.evaluate(()=>{
    const w=window as any;
    const editor:any=document.createElement("native-more-info-card-editor");
    editor.setConfig({entity:"cover.a",grid_options:{columns:6},show_buttons:false});
    editor.hass=w.hassFor();
    document.body.append(editor);
    const form=editor.querySelector(".card-options");
    const configs:any[]=[];
    editor.addEventListener("config-changed",(e:any)=>configs.push(e.detail.config));
    const set=(change:any)=>{
      const target="entity" in change?editor.querySelector(".card-selection"):form;
      target.dispatchEvent(new CustomEvent("value-changed",{detail:{value:{...target.data,...change}}}));
    };
    const start=form.data.details;
    const field=form.schema.find((f:any)=>f.name==="details");
    set({details:"collapsed"});
    set({entity:"cover.b"});
    set({details:"expanded"});
    set({details:"hidden"});
    return {start,options:field.selector.select.options,required:field.required,configs};
  });
  expect(result.start).toBe("hidden");
  expect(result.required).toBe(true);
  expect(result.options.map((o:any)=>o.value)).toEqual(["hidden","collapsed","expanded"]);
  const base={grid_options:{columns:6},show_buttons:false};
  expect(result.configs).toEqual([
    {...base,entity:"cover.a",details:"collapsed"},
    {...base,entity:"cover.b",details:"collapsed"},
    {...base,entity:"cover.b",details:"expanded"},
    {...base,entity:"cover.b"},
  ]);
});

test("cold dashboard Details stays local, follows live state, and clears on reconfiguration",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;
    w.defineNative();
    customElements.define("ha-more-info-details",class extends HTMLElement {});
    w.card=w.cardFor();
    w.card.setConfig({entity:"cover.a",details:"collapsed"});
    const other=w.cardFor();
    other.setConfig({entity:"cover.a",details:"collapsed"});
  });
  const first=page.locator("native-more-info-card").first();
  const header=first.locator(".card-actions ha-button");
  const view=first.locator("ha-more-info-details");
  await expect(header).toHaveAttribute("aria-expanded","false");
  await expect(view).toHaveCount(0);
  await header.evaluate((el:HTMLElement)=>el.click());
  await expect(page.locator("ha-more-info-details")).toHaveCount(1);
  const actions=first.locator(".card-actions");
  const endPadding=()=>actions.evaluate((el:HTMLElement)=>el.style.paddingBlockEnd);
  expect(await endPadding()).toBe("0px");
  await expect(page.locator("native-more-info-card").last().locator(".card-actions")).not.toHaveAttribute("style",/padding/);
  await header.evaluate((el:HTMLElement)=>el.click());
  expect(await endPadding()).toBe("");
  await header.evaluate((el:HTMLElement)=>el.click());
  expect(await endPadding()).toBe("0px");
  const old=await view.elementHandle();
  await page.evaluate(()=>{
    const w=window as any;
    w.card.hass=w.hassFor("closing");
    w.card.setConfig({entity:"cover.a",details:"collapsed",show_name:true});
  });
  expect(await view.evaluate((el:any,node)=>el===node && el.hass.states["cover.a"].state==="closing",old)).toBe(true);
  await page.evaluate(()=> (window as any).card.setConfig({entity:"cover.b",details:"expanded"}));
  await expect.poll(()=>view.evaluate((v:any)=>v.params.entityId)).toBe("cover.b");
  await page.evaluate(()=>{const w=window as any;w.card.hass={...w.hassFor(),connected:false};});
  await expect(view).toHaveCount(1);
  await expect(first.locator("ha-card")).toHaveJSProperty("inert",true);
  await page.evaluate(()=>{const w=window as any;w.card.hass=w.hassFor();});
  await expect(view).toHaveCount(1);
  await page.evaluate(()=>{const w=window as any;w.card.preview=true;});
  await expect(view).toHaveJSProperty("inert",true);
  await expect(first.locator(".card-actions")).toHaveJSProperty("inert",true);
  await page.evaluate(()=> (window as any).card.setConfig({entity:"cover.b"}));
  await expect(first.locator(".card-actions, ha-more-info-details")).toHaveCount(0);
  expect(await page.evaluate(()=> (window as any).fixture.commands)).toEqual([]);
});

test('empty default waits for an explicit choice and the editor accepts every domain',async ({page})=>{
  const result=await page.evaluate(()=>{
    const w=window as any;
    const cls=customElements.get("native-more-info-card") as any;
    const hass=w.hassFor();
    hass.states["cover.a"].attributes={device_class:"shutter",supported_features:4};
    const draft=cls.getStubConfig(hass,[],[]);
    const card=w.cardFor("",true);
    card.hass=hass;
    const editor=cls.getConfigElement();
    editor.setConfig(draft);editor.hass=hass;document.body.append(editor);
    const form=editor.querySelector(".card-selection");
    const fields=form.schema;
    let updated;
    editor.addEventListener("config-changed",(e:any)=>updated=e.detail.config);
    form.dispatchEvent(new CustomEvent("value-changed",{detail:{value:{entity:"custom.future"}}}));
    return {draft,fields,updated,example:cls.getStubConfig(hass,[],["cover.a"]),requests:w.fixture.registry};
  });
  expect(result).toEqual({draft:{entity:""},fields:[{name:"entity",required:true,selector:{entity:{}}}],
    updated:{entity:"custom.future"},example:{entity:"cover.a"},requests:[]});
  await expect(page.getByText("Select an entity in the card editor.")).toBeVisible();
});

test('one camera still per preview, failed and obsolete requests never mount a stream',async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;
    const hass=w.hassFor();
    w.requests=[];
    hass.callApiRaw=(method:string,path:string,_a:unknown,_b:unknown,signal:AbortSignal)=>
      new Promise(resolve=>w.requests.push({method,path,signal,resolve}));
    for(const id of ["camera.a","camera.b","camera.c"])hass.states[id]={entity_id:id,state:"idle",attributes:{}};
    const card:any=w.card=document.createElement("native-more-info-card");
    card.hass=hass;card.preview=true;card.setConfig({entity:"camera.a"});document.body.append(card);
    card.hass={...hass};
    card.setConfig({entity:"camera.b"});
    w.requests[0].resolve(new Response(null,{status:404}));
    w.requests[1].resolve(new Response(null,{status:503}));
  });
  await expect(page.getByText("No camera snapshot available.")).toBeVisible();
  expect(await page.evaluate(()=>{
    const w=window as any;
    w.card.hass={...w.card.hass};
    w.card.setConfig({entity:"camera.c"});
    const png=document.createElement("canvas").toDataURL().split(",")[1];
    w.requests[2].resolve(new Response(Uint8Array.from(atob(png),c=>c.charCodeAt(0)),{headers:{"Content-Type":"image/png"}}));
    return w.requests.map((r:any)=>[r.method,r.path,r.signal.aborted]);
  })).toEqual([["GET","camera_proxy/camera.a",true],["GET","camera_proxy/camera.b",true],["GET","camera_proxy/camera.c",false]]);
  await expect(page.locator("img")).toBeVisible();
  await expect(page.locator("ha-more-info-info, ha-camera-player, ha-camera-stream, video, ha-alert")).toHaveCount(0);
  await page.evaluate(()=>{const w=window as any;w.defineNative();w.card.preview=false;});
  await expect(page.locator("img")).toHaveCount(0);
  await expect(page.locator("ha-more-info-info")).toBeVisible();
});

test("titles follow native padding through theme changes and ignore padding in later rows", async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;
    w.defineNative();
    customElements.define("ha-more-info-details",class extends HTMLElement {
      hass:any=null; params:any=null;
      constructor() {
        super();
        this.attachShadow({mode:"open"}).innerHTML =
          '<div class="content" style="padding-block-start:var(--test-inset)">First row</div>' +
          '<div class="content" style="padding-block-start:2em">Later row</div>';
      }
    });
    const c:any=document.createElement("native-more-info-card");
    c.style.setProperty("--test-inset","1em");
    c.hass=w.hassFor();
    c.setConfig({entity:"cover.a",view:"details",show_name:true});
    document.body.append(c);
  });
  const card=page.locator("native-more-info-card");
  const title=card.locator("h1.card-header");
  const padding=()=>title.evaluate((h:HTMLElement)=>h.style.paddingBlockEnd);
  await expect.poll(padding).toBe("0px");
  for(const inset of ["0px","1.5em"]) {
    await card.evaluate((c:any,value)=>{
      c.style.setProperty("--test-inset",value);
      c.hass={...c.hass,themes:{}};
    },inset);
    await expect.poll(padding).toBe(inset==="0px"?"":"0px");
  }
  await card.evaluate((c:any)=>c.setConfig({entity:"cover.a",view:"details",show_name:false}));
  await expect(title).toHaveCount(0);
  await expect(card.getByText("First row")).toBeVisible();
});

test("only a leading native header supplies the title gap, independent of domain", async({page})=>{
  await page.addStyleTag({content:`
    .card-header { margin: 0; padding-block-end: 1.5em }
    ha-dialog-header { display: block; line-height: 3 }
  `});
  await page.evaluate(()=>{
    const w=window as any;
    w.defineNative();
    w.defineMediaNavigation();
    w.cardFor().setConfig({entity:"cover.a",show_name:true,zoom:80});
  });
  const view=page.locator("ha-more-info-info");
  const title=page.locator("h1.card-header");
  await expect(view).toBeVisible();
  const original=await title.evaluate(el=>getComputedStyle(el).paddingBlockEnd);
  expect(parseFloat(original)).toBeGreaterThan(0);
  await view.evaluate(el=>{
    const header=document.createElement("ha-dialog-header");
    header.textContent="Navigation";
    el.append(header);
  });
  const nested=view.locator("ha-dialog-header");
  await expect(nested).toBeVisible();
  await expect(title).toHaveCSS("padding-block-end",original);
  const nativeHeight=await nested.evaluate(el=>el.getBoundingClientRect().height);
  await view.evaluate(el=>el.before(el.querySelector("ha-dialog-header")!.cloneNode(true)));
  const header=page.locator("ha-dialog-header:has(+ ha-more-info-info)");
  await expect(title).toHaveCSS("padding-block-end","0px");
  expect(await header.evaluate(el=>el.getBoundingClientRect().height)).toBe(nativeHeight);
  await header.evaluate(el=>el.style.display="none");
  await expect(title).toHaveCSS("padding-block-end",original);
  await header.evaluate(el=>el.style.removeProperty("display"));
  await expect(title).toHaveCSS("padding-block-end","0px");
  await header.evaluate(el=>el.remove());
  await expect(title).toHaveCSS("padding-block-end",original);
});

test("View replaces the card body, preserves More Info options and tracks account changes", async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;
    w.defineNative();
    customElements.define("ha-more-info-details",class extends HTMLElement {
      hass:any=null; params:any=null;
    });
    customElements.define("ha-more-info-related",class extends HTMLElement {
      hass:any=null; params:any=null; entry:any=null;
    });
    const h=w.hassFor();
    h.user={id:"a",is_admin:true};
    h.callWS=async()=>({entity_id:"cover.a"});
    h.states["cover.a"].attributes.supported_features=7;
    const cfg={entity:"cover.a",view:"details",details:"expanded",show_buttons:false,name:"Gate",show_name:true};
    const c:any=w.demo=document.createElement("native-more-info-card");
    const e:any=w.ed=document.createElement("native-more-info-card-editor");
    for(const node of [c,e]){node.hass=h;node.setConfig(cfg);document.body.append(node)}
    e.addEventListener("config-changed",(ev:any)=>{w.cfg=ev.detail.config;c.setConfig(w.cfg)});
  });
  const form=page.locator("ha-form.card-selection");
  const select=(view:string)=>form.evaluate((f:any,v)=>f.dispatchEvent(new CustomEvent("value-changed",
    {detail:{value:{...f.data,view:v}}})),view);
  await expect(page.locator("ha-more-info-details")).toHaveCount(1);
  await expect(page.locator(".card-actions,ha-more-info-info")).toHaveCount(0);
  expect(await form.evaluate((f:any)=>f.schema.map((s:any)=>s.name))).toEqual(["entity","view"]);
  const options=page.locator("ha-form.card-options");
  expect(await options.evaluate((f:any)=>f.schema.map((s:any)=>s.name))).toEqual(["show_name","name"]);
  const zoom=page.locator("native-more-info-card-editor ha-input");
  expect(await zoom.evaluate(el=>[el.previousElementSibling?.className,el.nextElementSibling?.className])).toEqual(["card-selection","card-options"]);
  await expect(zoom).toHaveCSS("display","block");
  await zoom.evaluate((el:any)=>{el.value="80";});
  await zoom.dispatchEvent("focusout");
  const shell=page.locator("native-more-info-card ha-card");
  await expect(shell).toHaveCSS("zoom","0.8");
  await select("info");
  await expect(page.locator("ha-more-info-info")).toHaveCount(1);
  await expect(page.locator(".card-actions")).toHaveCount(1);
  await expect(shell).toHaveCSS("zoom","0.8");
  expect(await page.evaluate(()=>(window as any).cfg)).toEqual({entity:"cover.a",details:"expanded",show_buttons:false,name:"Gate",show_name:true,zoom:80});
  await select("related");
  await expect(page.locator("ha-more-info-related")).toHaveJSProperty("params",{entityId:"cover.a"});
  await expect(shell).toHaveCSS("zoom","0.8");
  await expect(page.locator(".card-actions,ha-more-info-details,ha-more-info-info")).toHaveCount(0);
  await page.evaluate(()=>{
    const w=window as any;
    w.demo.hass={...w.demo.hass,user:{id:"a",is_admin:false}};
  });
  await expect(page.locator("ha-more-info-related")).toHaveCount(0);
  await expect(page.locator("ha-alert")).toContainText("unavailable");
});

test("media folders, back, playback, preview and teardown stay local to the selected player",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;
    w.defineNative();
    w.picks=[];
    customElements.define("more-info-media_player",class extends HTMLElement {
      stateObj:any;
      _showBrowseMedia(){
        this.dispatchEvent(new CustomEvent("show-dialog",{detail:{
          dialogTag:"dialog-media-player-browse",
          dialogImport:async()=>{
            w.defineMediaNavigation();
            customElements.define("ha-media-player-browse",class extends HTMLElement {
              action="";navigateIds=[];entityId="";
            });
          },
          dialogParams:{action:"play",entityId:this.stateObj.entity_id,
            mediaPickedCallback:async(d:any)=>w.picks.push([this.stateObj.entity_id,d.item.media_content_id])}
        }}));
      }
    });
    const id="media_player.a";
    const h=w.hassFor();
    h.states[id]={entity_id:id,state:"idle",attributes:{supported_features:131072}};
    const card:any=w.demo=document.createElement("native-more-info-card");
    card.hass=h;card.setConfig({entity:id,view:"media_browser"});document.body.append(card);
    w.pick=(el:any)=>el.dispatchEvent(new CustomEvent("media-picked",{detail:{item:{media_content_id:"track",media_content_type:"music"}}}));
  });
  const browser=page.locator("ha-media-player-browse");
  await expect(browser).toHaveJSProperty("entityId","media_player.a");
  await browser.evaluate((el:any)=>{
    const w=window as any;w.original=el;
    el.dispatchEvent(new CustomEvent("media-browsed",{detail:{ids:[...el.navigateIds,{media_content_id:"albums"}]}}));
    w.demo.hass={...w.demo.hass};
  });
  const arrow=page.locator('ha-dialog-header > ha-icon-button-arrow-prev[slot="navigationIcon"]');
  const title=page.locator('ha-dialog-header > span[slot="title"]');
  await expect(title).toHaveText("Media");
  await browser.evaluate((el:any)=>{
    const send=(ids:any[],title?:string)=>el.dispatchEvent(new CustomEvent("media-browsed",
      {detail:{ids,current:title?{title}:undefined}}));
    send(el.navigateIds,"Albums");
    const child=[...el.navigateIds,{media_content_id:"mix"}];
    send(child);
    send(child,"Mix <live> & more");
    (window as any).late=()=>send(child,"Stale mix");
  });
  await expect(title).toHaveText("Mix <live> & more");
  await expect(title.locator("*")).toHaveCount(0);
  await arrow.click();
  await expect(title).toHaveText("Media");
  await browser.evaluate((el:any)=>{
    el.dispatchEvent(new CustomEvent("media-browsed",{detail:{ids:el.navigateIds,current:{title:"Albums"}}}));
    (window as any).late();
  });
  await expect(title).toHaveText("Albums");
  await expect(page.locator("h1.card-header")).toHaveCount(0);
  for(const language of ["de","fr","en"]){
    await page.evaluate(language=>{
      const w=window as any;w.demo.hass={...w.demo.hass,language};
    },language);
    await expect(arrow).toBeVisible();
    // HA consumes the current locale and direction itself.
    await expect(arrow).not.toHaveAttribute("label",/.*/);
    expect(await browser.evaluate(el=>el===(window as any).original)).toBe(true);
  }
  await arrow.click();
  await expect(page.locator("ha-dialog-header")).toHaveCount(0);
  expect(await browser.evaluate((el:any)=>el.navigateIds.length)).toBe(1);
  await browser.evaluate(el=>(window as any).pick(el));
  await page.evaluate(()=>{const w=window as any;w.demo.preview=true;w.pick(w.original)});
  await expect(browser).toHaveJSProperty("inert",true);
  await browser.evaluate(el=>(window as any).pick(el));
  await page.evaluate(()=>{const w=window as any;w.demo.setConfig({entity:"cover.a"})});
  await expect(browser).toHaveCount(0);
  expect(await page.evaluate(()=>(window as any).picks)).toEqual([["media_player.a","track"]]);
});

test("missing child imports fail visibly, retry and ignore late completions",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any; w.defineNative();
    customElements.define("more-info-vacuum",class extends HTMLElement {
      _handleCleanAreas(){
        if(!w.enabled)return;
        this.dispatchEvent(new CustomEvent("show-child-view",{detail:{
          viewTag:"ha-more-info-view-vacuum-clean-areas",
          viewImport:()=>new Promise<void>(resolve=>{w.finish=()=>{
            customElements.define("ha-more-info-view-vacuum-clean-areas",class extends HTMLElement {params=null;hass=null});
            resolve();
          }})
        }}));
      }
    });
    const h=w.hassFor(),id="vacuum.rooms";
    h.states[id]={entity_id:id,state:"idle",attributes:{supported_features:16384}};
    const c:any=w.demo=document.createElement("native-more-info-card");
    c.hass=h;c.setConfig({entity:id,view:"clean_areas"});document.body.append(c);
  });
  await expect(page.locator("ha-alert")).toContainText("could not be loaded");
  await page.evaluate(()=>{(window as any).enabled=true});
  await page.getByText("Retry",{exact:true}).click();
  await page.waitForFunction(()=>!!(window as any).finish);
  await page.evaluate(()=>{const w=window as any;w.demo.setConfig({entity:"cover.a"});w.finish()});
  await expect(page.locator("ha-more-info-info")).toHaveJSProperty("entityId","cover.a");
  await expect(page.locator("ha-more-info-view-vacuum-clean-areas")).toHaveCount(0);
});

test("the room picker follows its own registry options and releases late listeners",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any; w.defineNative();
    w.mounts=0; w.stops=0; w.listeners=[]; w.confirm=[];
    customElements.define("ha-more-info-view-vacuum-clean-areas",class extends HTMLElement {
      params=null; hass=null;
      connectedCallback(){this.textContent=String(++w.mounts)}
    });
    const h=w.hassFor(),id="vacuum.rooms";
    h.states[id]={entity_id:id,state:"idle",attributes:{supported_features:16384}};
    h.connection={subscribeEvents:(callback:any,event:string)=>{
      if(event!=="entity_registry_updated") throw Error(event);
      w.listeners.push(callback);
      return new Promise(resolve=>w.confirm.push(()=>resolve(()=>{w.stops++})));
    }};
    const c:any=w.demo=document.createElement("native-more-info-card");
    c.hass=h;c.setConfig({entity:id,view:"clean_areas"});document.body.append(c);
    w.notify=(entity_id=id,changes={options:{}})=>w.listeners.forEach((f:any)=>
      f({data:{entity_id,action:"update",changes}}));
    w.tick=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
  });
  const picker=page.locator("ha-more-info-view-vacuum-clean-areas");
  await expect(picker).toHaveText("1");
  await page.evaluate(async()=>{
    const w=window as any;
    w.notify("vacuum.other"); w.notify("vacuum.rooms",{name:"Upstairs"});
    w.demo.hass={...w.demo.hass}; await w.tick();
  });
  await expect(picker).toHaveText("1");
  await page.evaluate(()=>{const w=window as any;w.notify();w.notify()});
  await expect(picker).toHaveText("2");
  await page.evaluate(()=>{const w=window as any;w.demo.preview=true});
  await expect(picker).toHaveJSProperty("inert",true);
  await page.evaluate(async()=>{
    const w=window as any;w.notify();w.demo.remove();w.confirm.forEach((f:any)=>f());
    await w.tick();w.notify();await w.tick();
  });
  expect(await page.evaluate(()=>[(window as any).mounts,(window as any).stops])).toEqual([3,3]);
  await expect(picker).toHaveCount(0);
});

test("restricted views disappear when permissions or Companion capabilities change",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any; w.defineNative();
    customElements.define("ha-more-info-add-to",class extends HTMLElement {entityId=""});
    customElements.define("ha-more-info-view-voice-assistants",class extends HTMLElement {
      hass=null; entry=null; params=null;
    });
    const h=w.hassFor();
    h.entities={"cover.a":{}};h.user={id:"a",is_admin:true};
    h.callWS=async()=>({entity_id:"cover.a"});
    for(const view of ["add_to","voice_assistants"]){
      const c:any=document.createElement("native-more-info-card");
      c.hass=h;c.setConfig({entity:"cover.a",view});document.body.append(c);
    }
  });
  const views=page.locator("ha-more-info-view-voice-assistants,ha-more-info-add-to");
  await expect(views).toHaveCount(2);
  const guest=async(enabled:boolean)=>page.locator("native-more-info-card").evaluateAll((cards,enabled)=>{
    for(const c of cards as any[])c.hass={...c.hass,user:{id:"b",is_admin:false},
      auth:{external:{config:{hasEntityAddTo:enabled}}}};
  },enabled);
  await guest(true);
  await expect(page.locator("ha-more-info-view-voice-assistants")).toHaveCount(0);
  await expect(page.locator("ha-more-info-add-to")).toHaveJSProperty("entityId","cover.a");
  await guest(false);
  await expect(views).toHaveCount(0);
});

test("starting location is per card, never plays on selection and ignores stale picker results",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;
    w.defineNative();
    w.plays=[];
    // Make the fixture's click target visible. Real HA renders the field in its shadow root.
    customElements.define("ha-picker-field",class extends HTMLElement {
      connectedCallback(){this.textContent=this.getAttribute("label")||"Picker";}
    });
    customElements.define("ha-media-player-browse",class extends HTMLElement {
      action=""; navigateIds=[]; entityId="";
    });
    customElements.define("dialog-media-player-browse",class extends HTMLElement {});
    customElements.define("more-info-media_player",class extends HTMLElement {
      stateObj:any;
      _showBrowseMedia(){
        this.dispatchEvent(new CustomEvent("show-dialog",{detail:{
          dialogTag:"dialog-media-player-browse",dialogImport:async()=>{
            if (!customElements.get("ha-dialog-header")) w.defineMediaNavigation();
          },
          dialogParams:{action:"play",entityId:this.stateObj.entity_id,
            mediaPickedCallback:async(d:any)=>w.plays.push(d.item.media_content_id)}
        }}));
      }
    });
    const h=w.hassFor();
    for (const id of ["media_player.a","media_player.b"]) h.states[id]={entity_id:id,state:"idle",attributes:{supported_features:131072}};
    const card:any=w.card=document.createElement("native-more-info-card");
    const other=document.createElement("native-more-info-card");
    const ed:any=w.ed=document.createElement("native-more-info-card-editor");
    w.cfg={entity:"media_player.a",view:"media_browser",zoom:85};
    for (const el of [card,other,ed]) {el.hass=h;el.setConfig(w.cfg);document.body.append(el);}
    ed.addEventListener("show-dialog",(e:any)=>w.dialog=e.detail.dialogParams);
    ed.addEventListener("config-changed",(e:any)=>{w.cfg=e.detail.config;card.setConfig(w.cfg);});
    w.locationPick=()=>w.dialog.mediaPickedCallback({
      item:{can_expand:true,title:"My mix",media_content_id:"temporary",children:[]},
      navigateIds:[{},{media_content_type:"playlist",media_content_id:"",thumbnail:"private"}]});
    w.select=(value:any)=>ed.querySelector(".card-selection").dispatchEvent(new CustomEvent("value-changed",
      {detail:{value:{entity:w.cfg.entity,...value}}}));
  });
  const choose=page.locator("native-more-info-card-editor ha-picker-field");
  await expect(choose).toHaveAttribute("label","Starting location");
  const editor=page.locator("native-more-info-card-editor");
  await editor.evaluate(el=>el.style.setProperty("--ha-space-6","1.5em"));
  expect(await editor.evaluate(el=>{
    const rows=Array.from(el.children,child=>child.getBoundingClientRect());
    const gap=parseFloat(getComputedStyle(el).fontSize)*1.5;
    return rows.slice(1).map((row,i)=>row.top-rows[i].bottom===gap);
  })).toEqual([true,true,true]);
  await expect(choose).toHaveAttribute("value","Media library");
  await expect(choose).toHaveAttribute("hide-clear-icon","");
  await expect(page.locator("native-more-info-card-editor ha-button")).toHaveCount(0);
  await choose.click();
  await expect.poll(()=>page.evaluate(()=>(window as any).dialog?.action)).toBe("pick");
  await page.evaluate(()=> (window as any).locationPick());
  const browsers=page.locator("ha-media-player-browse");
  await expect(browsers).toHaveCount(2);
  const lengths=()=>browsers.evaluateAll(els=>els.map((el:any)=>el.navigateIds.length));
  await expect.poll(lengths).toEqual([2,1]);
  const start={media_content_type:"playlist",media_content_id:"",title:"My mix"};
  expect(await page.evaluate(()=>(window as any).cfg.start_location)).toEqual(start);
  await expect(choose).toHaveAttribute("value","My mix");
  await expect(choose).not.toHaveAttribute("hide-clear-icon","");
  const options=editor.locator(".card-options");
  const navigationSetting=()=>options.evaluate((form:any)=>form.data.show_navigation);
  const setNavigation=(show_navigation:boolean)=>options.evaluate((form:any,enabled)=>{
    form.dispatchEvent(new CustomEvent("value-changed",{detail:{value:{...form.data,show_navigation:enabled}}}));
  },show_navigation);
  const header=page.locator("ha-dialog-header");
  await expect(header).toHaveCount(1);
  expect(await navigationSetting()).toBe(true);
  await browsers.first().evaluate((el:any)=>{
    (window as any).savedBrowser=el;
    el.dispatchEvent(new CustomEvent("media-browsed",{detail:{ids:el.navigateIds,current:{title:"Live title"}}}));
  });
  await setNavigation(false);
  await expect(header).toHaveCount(0);
  expect(await navigationSetting()).toBe(false);
  expect(await lengths()).toEqual([2,1]);
  await setNavigation(true);
  await expect(header.locator('[slot="title"]')).toHaveText("Live title");
  expect(await page.evaluate(()=>(window as any).cfg.show_navigation)).toBeUndefined();
  expect(await browsers.first().evaluate(el=>el===(window as any).savedBrowser)).toBe(true);
  await setNavigation(false);
  await page.evaluate(()=>(window as any).select({view:"info"}));
  expect(await options.evaluate((form:any)=>form.schema.map((s:any)=>s.name))).not.toContain("show_navigation");
  await page.evaluate(()=>(window as any).select({view:"media_browser"}));
  await expect.poll(lengths).toEqual([2,1]);
  expect(await navigationSetting()).toBe(false);
  await expect(header).toHaveCount(0);
  // A child is loading. Even then Back must return to the hidden starting header.
  await browsers.first().evaluate((el:any)=>el.dispatchEvent(new CustomEvent("media-browsed",{
    detail:{ids:[...el.navigateIds,{media_content_id:"child"}]}})));
  await header.locator("ha-icon-button-arrow-prev").click();
  await expect.poll(lengths).toEqual([2,1]);
  await expect(header).toHaveCount(0);
  await setNavigation(true);
  await expect(header).toHaveCount(1);
  await choose.evaluate((field:any)=>{
    const w=window as any;
    w.ed.hass={...w.card.hass,connected:false};
    w.dialog=null;
    field.click();
  });
  await expect(choose).toHaveAttribute("disabled","");
  await page.evaluate(()=>{const w=window as any;w.ed.hass=w.card.hass;});
  await expect(choose).not.toHaveAttribute("disabled","");
  expect(await page.evaluate(()=>(window as any).dialog)).toBeNull();
  await browsers.first().evaluate((el:any)=>{
    const w=window as any;
    w.oldBrowser=el;
    w.play=(b:any)=>b.dispatchEvent(new CustomEvent("media-picked",{detail:{item:{media_content_id:0,media_content_type:"music"}}}));
    w.card.hass={...w.card.hass};
  });
  await page.locator("ha-dialog-header ha-icon-button-arrow-prev").click();
  await expect.poll(lengths).toEqual([1,1]);
  await page.evaluate(()=>{
    const w=window as any;
    w.play(w.oldBrowser);
    w.card.setConfig({...w.cfg,name:"Another label"});
    w.oldBrowser.dispatchEvent(new CustomEvent("media-browsed",{detail:{ids:w.oldBrowser.navigateIds,current:{}}}));
  });
  expect(await lengths()).toEqual([1,1]);
  expect(await page.evaluate(()=>(window as any).plays)).toEqual([]);
  await browsers.first().evaluate(el=>(window as any).play(el));
  expect(await page.evaluate(()=>(window as any).plays)).toEqual(["0"]);
  await page.evaluate(()=>{const w=window as any; w.select({view:"info"});w.select({view:"media_browser"});w.dialog=null;});
  await expect.poll(lengths).toEqual([2,1]);
  await choose.click();
  await expect.poll(()=>page.evaluate(()=>(window as any).dialog?.entityId)).toBe("media_player.a");
  await page.evaluate(()=>{const w=window as any;w.select({entity:"media_player.b"});w.locationPick();});
  expect(await page.evaluate(()=>(window as any).cfg)).toEqual({entity:"media_player.b",view:"media_browser",zoom:85});
  await expect.poll(lengths).toEqual([1,1]);
});

test("embedded spacing follows the theme and a dynamically compensated footer",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;
    const css='<style>.content{padding:var(--ha-space-6);padding-bottom:max(var(--safe-area-inset-bottom),var(--ha-space-6))}[data-domain="edge"] .content{padding:0}</style>';
    customElements.define("more-info-test",class extends HTMLElement {});
    customElements.define("ha-more-info-info",class extends HTMLElement {
      hass:any; set entityId(_id:string){}
      constructor(){
        super();
        const root=this.attachShadow({mode:"open"});
        root.innerHTML=css+'<div class="container" data-domain="test"><div class="content"><more-info-content></more-info-content></div></div>';
        const router=root.querySelector("more-info-content")!.attachShadow({mode:"open"});
        router.innerHTML='<more-info-test></more-info-test>';
        router.firstElementChild!.attachShadow({mode:"open"}).innerHTML='<div>Control</div>';
      }
    });
    for(const tag of ["ha-more-info-details","ha-more-info-related"]){
      customElements.define(tag,class extends HTMLElement {
        hass:any=null; params:any=null; entry:any=null;
        constructor(){super();this.attachShadow({mode:"open"}).innerHTML=css+'<div class="content">Panel</div>';}
      });
    }
    document.body.style.cssText="--safe-area-inset-bottom:34px;--ha-space-6:24px";
    document.body.append(document.createElement("ha-more-info-info"));
    const h=w.hassFor();
    h.states["switch.a"]={entity_id:"switch.a",state:"on",attributes:{}};
    h.user={id:"test",is_admin:true};
    h.callWS=async()=>({entity_id:"switch.a"});
    for(const options of [{details:"expanded"},{view:"details"},{view:"related"}]){
      const card:any=document.createElement("native-more-info-card");
      card.setConfig({entity:"switch.a",...options});
      card.hass=h;
      document.body.append(card);
    }
  });
  const panels=page.locator("native-more-info-card .content");
  await expect(panels).toHaveCount(4);
  const pads=()=>panels.evaluateAll(els=>els.map(el=>getComputedStyle(el).paddingBottom));
  await expect.poll(pads).toEqual(["24px","24px","24px","24px"]);
  await expect(page.locator("body > ha-more-info-info .content")).toHaveCSS("padding-bottom","34px");
  const routed=page.locator("native-more-info-card more-info-test");
  expect(await routed.evaluate(el=>getComputedStyle(el).getPropertyValue("--safe-area-inset-bottom").trim())).toBe("34px");
  await routed.evaluate(el=>{
    const f=document.createElement("div");
    f.className="footer";
    f.style.cssText="position:sticky;bottom:0;margin-bottom:calc(-1 * var(--safe-area-inset-bottom))";
    el.shadowRoot!.append(f);
  });
  await expect.poll(pads).toEqual(["34px","24px","24px","24px"]);
  await page.locator("native-more-info-card .footer").evaluate(f=>f.remove());
  await page.evaluate(()=>document.body.style.setProperty("--ha-space-6","28px"));
  await expect.poll(pads).toEqual(["28px","28px","28px","28px"]);
  await page.locator("native-more-info-card .container").evaluate(el=>el.setAttribute("data-domain","edge"));
  await expect(panels.first()).toHaveCSS("padding-bottom","0px");
});

test("spare height never raises the measured minimum or leaks into auto and Masonry",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any; w.defineNative();
    document.body.style.height="248px";
    w.card=w.cardFor();
    w.card.layout="grid";
    w.card.setConfig({entity:"cover.a",grid_options:{rows:4}});
  });
  const shell=page.locator("ha-card");
  const native=page.locator("ha-more-info-info");
  for(const [height,rows] of [[180,3],[70,2],[350,6],[110,2]]) {
    await native.evaluate((el:HTMLElement,h)=>el.style.height=h+"px",height);
    await expect.poll(()=>page.evaluate(()=>(window as any).card.getGridOptions().min_rows)).toBe(rows);
    await expect(shell).toHaveCSS("height",Math.max(248,height)+"px");
  }
  await page.evaluate(()=> (window as any).card.layout="masonry");
  await expect(shell).toHaveCSS("height","110px");
  await page.evaluate(()=> (window as any).card.layout="grid");
  await expect(shell).toHaveCSS("height","248px");
  await page.evaluate(()=> (window as any).card.setConfig({entity:"cover.a",grid_options:{rows:"auto"}}));
  await expect(shell).toHaveCSS("height","110px");
  expect(await page.evaluate(()=> (window as any).fixture.mounts)).toBe(1);
});

test("offline remount uses HA state, blocks commands and defers the registry",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;
    w.defineNative();
    w.card=document.createElement("native-more-info-card");
    w.card.setConfig({entity:"cover.a",show_state:false,show_buttons:false,show_favorites:false});
    w.card.hass={...w.hassFor("closed"),connected:false};
    document.body.append(w.card);
    document.addEventListener("hass-action",()=>w.fixture.commands.push("action"));
  });
  const shell=page.locator("ha-card");
  const button=shell.locator("ha-more-info-info button");
  await expect(button).toHaveText("closed");
  await expect(shell).toHaveJSProperty("inert",true);
  await page.evaluate(()=>{
    const w=window as any;
    w.card.remove();
    document.body.append(w.card);
  });
  await expect(button).toHaveText("closed");
  await expect(shell.locator("ha-alert")).toHaveCount(0);
  await button.evaluate((el:HTMLElement)=>{
    el.click();
    el.dispatchEvent(new CustomEvent("hass-action",{bubbles:true,composed:true}));
  });
  expect(await page.evaluate(()=> (window as any).fixture.registry)).toEqual([]);
  const retained=await button.elementHandle();
  await page.evaluate(()=>{const w=window as any;w.card.hass={...w.hassFor(),connected:false,states:{}};});
  await expect(button).toHaveText("closed");
  await page.evaluate(()=>{const w=window as any;w.card.hass=w.hassFor("open");});
  await expect(button).toHaveText("open");
  expect(await button.evaluate((el,old)=>el===old,retained)).toBe(true);
  await expect(shell).toHaveJSProperty("inert",false);
  expect(await page.evaluate(()=> (window as any).fixture.registry)).toEqual(["cover.a"]);
  expect(await page.evaluate(()=> (window as any).fixture.commands)).toEqual([]);
});

test("losing the connection during native element loading preserves non-cover states",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;
    w.card=w.cardFor();
    w.card.setConfig({entity:"light.kitchen"});
    w.setLight=(state:string,online:boolean)=>w.card.hass={...w.hassFor(),connection:{connected:online},
      states:{"light.kitchen":{entity_id:"light.kitchen",state,attributes:{}}}};
    w.setLight("on",true);
  });
  await expect(page.getByText("Loading native controls…")).toBeVisible();
  await page.evaluate(()=>{const w=window as any;w.setLight("on",false);w.defineNative();});
  const control=page.locator("ha-more-info-info button");
  await expect(control).toHaveText("on");
  await expect(page.locator("ha-card")).toHaveJSProperty("inert",true);
  for(const state of ["unknown","unavailable","off"]){
    await page.evaluate(s=>(window as any).setLight(s,false),state);
    await expect(control).toHaveText(state);
  }
  await expect(page.locator("ha-alert")).toHaveCount(0);
  expect(await page.evaluate(()=> (window as any).fixture.registry)).toEqual([]);
  await page.evaluate(()=>{(window as any).setLight("on",true);});
  await expect(control).toHaveText("on");
  await expect(page.locator("ha-card")).toHaveJSProperty("inert",false);
  expect(await page.evaluate(()=> (window as any).fixture.mounts)).toBe(1);
});

test("offline Details uses local data while camera and server views defer startup",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;
    w.defineNative();
    customElements.define("ha-more-info-details",class extends HTMLElement {
      set params(value:any){this.textContent=value.entityId;}
      set hass(_value:any){}
    });
    const hass=w.hassFor();
    hass.connected=false;
    hass.states["camera.test"]={entity_id:"camera.test",state:"idle",attributes:{}};
    for(const [entity,view] of [["cover.a","details"],["camera.test","info"],["cover.b","history"]]){
      const card=document.createElement("native-more-info-card") as any;
      card.hass=hass;
      card.setConfig({entity,view});
      document.body.append(card);
    }
  });
  await expect(page.locator("ha-more-info-details")).toHaveText("cover.a");
  await expect(page.locator("ha-card[inert]")).toHaveCount(3);
  await expect(page.locator("ha-alert, ha-more-info-info, ha-more-info-history-and-logbook")).toHaveCount(0);
  expect(await page.evaluate(()=> (window as any).fixture.registry)).toEqual([]);
});

test("missing entity follows Lovelace startup, language and recovery across a reconnect",async({page})=>{
  await page.evaluate(()=>{
    const w=window as any;
    w.defineNative();
    customElements.define("hui-warning",class extends HTMLElement {});
    w.card=w.cardFor();
    w.card.setConfig({entity:"light.kitchen",show_name:true});
    w.setCore=(state:string,connected=true,language="en")=>{
      w.card.hass={...w.hassFor(),connected,config:{state},language,states:{},
        localize:(key:string)=>language==="it"?({
          "ui.panel.lovelace.warning.starting":"Avvio",
          "ui.card.common.entity_not_found":"Non trovata",
        } as Record<string,string>)[key]:key};
    };
    w.setCore("NOT_RUNNING",false);
  });
  const warning=page.locator("native-more-info-card > hui-warning");
  await expect(warning).toHaveCount(0);
  await page.evaluate(()=> (window as any).setCore("NOT_RUNNING"));
  await expect(warning).toHaveText("Home Assistant is starting. Not everything may be available yet.");
  await expect(page.locator("ha-card, ha-alert")).toHaveCount(0);
  await page.evaluate(()=> (window as any).setCore("NOT_RUNNING",true,"it"));
  await expect(warning).toHaveText("Avvio");
  await page.evaluate(()=> (window as any).setCore("STARTING",true,"it"));
  await expect(warning).toHaveText("Non trovata");
  await page.evaluate(()=> (window as any).setCore("RUNNING",true,"de"));
  await expect(warning).toHaveText("Entität nicht gefunden");
  await page.evaluate(()=> (window as any).setCore("RUNNING",false));
  await expect(warning).toHaveCount(0);
  await expect(page.locator("ha-card")).toHaveJSProperty("inert",true);
  await page.evaluate(()=> (window as any).setCore("RUNNING"));
  await expect(warning).toHaveText("Entity not found");
  for (const state of ["unavailable","unknown","on"]) {
    await page.evaluate(s=>{
      const w=window as any;
      w.card.hass={...w.hassFor(),states:{"light.kitchen":{entity_id:"light.kitchen",state:s,attributes:{friendly_name:"Kitchen"}}}};
    },state);
    await expect(warning).toHaveCount(0);
    await expect(page.locator("ha-card > h1")).toHaveText("Kitchen");
    await expect(page.locator("ha-more-info-info button")).toHaveText(state);
  }
  expect(await page.evaluate(()=> (window as any).fixture.commands)).toEqual([]);
});
