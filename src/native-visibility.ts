import type { CardConfig, EntityState, NativeInfo } from "./types.ts";
import { VISIBILITY_OPTIONS } from "./visibility.ts";
import { visibilityProfile } from "./visibility-registry.ts";

export class NativeVisibility {
  private config?: CardConfig;
  private entity?: EntityState;
  private observer: MutationObserver;
  private watched = new Set<ShadowRoot>();
  private hidden = new Map<HTMLElement, {display:string;priority:string}>();
  private active = true;
  private queued = false;
  constructor(private view: NativeInfo) {
    this.observer = new MutationObserver(()=>this.schedule());
  }
  update(config: CardConfig, entity: EntityState) {
    this.config = config;
    this.entity = entity;
    this.schedule();
  }
  disconnect() {
    this.active = false;
    this.observer.disconnect();
    this.watched.clear();
    this.restoreAll();
  }
  private restore(el: HTMLElement) {
    const old = this.hidden.get(el);
    if (!old) return;
    if (old.display) el.style.setProperty("display",old.display,old.priority);
    else el.style.removeProperty("display");
    this.hidden.delete(el);
  }
  private restoreAll() { for (const el of [...this.hidden.keys()]) this.restore(el); }
  private schedule() {
    if (!this.active || this.queued) return;
    this.queued = true;
    queueMicrotask(()=>{this.queued=false;if(this.active)this.apply();});
  }
  private watch(roots: (ShadowRoot | null | undefined)[]) {
    const next = new Set(roots.filter((root): root is ShadowRoot=>!!root));
    if (next.size===this.watched.size && [...next].every(root=>this.watched.has(root))) return;
    this.observer.disconnect();
    this.watched=next;
    // Shadow boundaries isolate internal animation churn. Only structural changes
    // of these specific wrapper roots are observed.
    for(const root of next)this.observer.observe(root,{childList:true,subtree:true});
  }
  private apply() {
    if (!this.config || !this.entity) return;
    const entity = this.entity;
    const config = this.config;
    const profile=visibilityProfile(entity);
    if(!profile || !VISIBILITY_OPTIONS.some(key=>key!=="show_name" && config[key]===false)){
      this.watch([]);this.restoreAll();return;
    }
    const {roots,hide}=profile.inspect(this.view,config,entity);
    this.watch(roots);
    for (const el of [...this.hidden.keys()]) if (!hide.has(el)) this.restore(el);
    for (const el of hide) if (!this.hidden.has(el)) {
      this.hidden.set(el,{display:el.style.getPropertyValue("display"),priority:el.style.getPropertyPriority("display")});
      // Scope visibility to our instance only. Preserve native components,
      // bindings and state; no global CSS or state/feature manipulation.
      el.style.setProperty("display","none","important");
    }
  }
}
