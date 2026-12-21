import {expect, type Locator, type Page} from "@playwright/test";

// Sizes from HA's 12-column Sections grid with 8px gaps.
export const compact = {show_name:false,show_state:false,show_control:true,show_buttons:false,
  show_favorites:false,show_secondary_controls:false,show_history:false,show_logbook:false};
export async function inspectWidths(card: Locator, widths = [74, 101, 129, 156, 207, 246, 320, 420]) {
  return card.evaluate(async (host, widths) => {
    const original = host.style.width;
    const result = [];
    for (const width of widths) {
      host.style.width = width+"px";
      await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
      const shell = host.querySelector("ha-card")!;
      const box = shell.getBoundingClientRect();
      const out = new Set<string>();
      const controls = new Set<string>();
      let graphic = 0;
      let state = false;
      let mode = false;
      let active = 0;
      function visit(el:Element) {
        const name = el.localName;
        if(["style","script","svg","canvas","ha-tooltip","ha-ripple"].includes(name))return;
        const css = getComputedStyle(el);
        if(css.display==="none" || css.visibility==="hidden" || css.position==="fixed")return;
        const b=el.getBoundingClientRect();
        const isGraphic = el.matches(".control") && (el.getRootNode() as ShadowRoot).host?.localName==="ha-state-control-cover";
        if (isGraphic) graphic=Math.round(b.width);
        if (b.width>2 && b.height>2) {
          if (name==="ha-more-info-state-header") state=true;
          if (name==="ha-icon-button-group")mode=true;
          const control = /^(ha-state-control-|ha-control-|ha-icon-button|ha-button$|ha-switch|ha-duration-input|ha-assist-chat|ha-select|ha-more-info-.*favorite)/.test(name)
            || el.matches('button,input,[role=slider],[role=switch]');
          if (control) active++;
          if (b.left<box.left-1 || b.right>box.right+1 || b.bottom>box.bottom+1 || b.top<box.top-1) {
            if(control)controls.add(name);
            if(name.includes("-") || el.matches("div,button,input"))out.add(name+"."+el.classList[0]);
          }
        }
        for(const child of Array.from(el.children))visit(child);
        if(el.shadowRoot)for(const child of Array.from(el.shadowRoot.children))visit(child);
      }
      visit(shell);
      result.push({width:Math.round(box.width),height:Math.round(box.height),graphic,state,mode,active,out:[...out],controls:[...controls]});
    }
    host.style.width=original;
    return result;
  },widths);
}
export async function probeCovers(page:Page,card:Locator) {
  const cases:[string,string,Record<string,unknown>][]=[
    ["gate","gate",{}],["gate-default-favorites","gate",{show_favorites:true}],
    ["gate-buttons","gate",{show_buttons:true}],["gate-state","gate",{show_state:true}],
    ["gate-heading","gate",{show_name:true,name:"Long front entrance gate name"}],
    ["gate-details","gate",{details:"collapsed"}],["gate-expanded","gate",{details:"expanded"}],
    ["garage","garage",{}],["shutter","shutter",{}],["shutter-buttons","shutter",{show_buttons:true}]];
  for(const [label,id,opts] of cases){
    await card.evaluate((el:any,cfg)=>el.setConfig(cfg),{entity:"cover.lab_"+id,...compact,...opts});
    await expect(card.locator("ha-state-control-cover .control")).toBeVisible();
    await page.waitForTimeout(140);
    const sizes=await inspectWidths(card);
    console.log("COVER",label,JSON.stringify(sizes.map(s=>[s.width,s.height,s.graphic,s.mode,s.out.slice(0,3)])));
    if(label==="gate"||label==="garage"){
      for(const size of sizes){
        expect.soft(size.graphic,label+" "+size.width).toBeGreaterThan(0);
        expect.soft(size.controls,label+" "+size.width).toEqual([]);
      }
    }
  }
}
