import type { CardConfig, EntityState, NativeInfo } from "./types.ts";
import { visibilityProfile } from "./visibility-registry.ts";

export class NativeVisibility {
  private config?: CardConfig;
  private entity?: EntityState;
  private observer: MutationObserver;
  private watched = new Set<ShadowRoot>();
  private hidden = new Map<HTMLElement, {value:string;priority:string}>();
  private constrained = new Map<HTMLElement, {value:string;priority:string}>();
  private trimmed = new Map<HTMLElement, {value:string;priority:string}>();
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
  private reconcile(
    applied: Map<HTMLElement,{value:string;priority:string}>,
    next: Set<HTMLElement>, property: string, value: string,
  ) {
    for(const [el,old] of applied) if(!next.has(el)) {
      if(old.value) el.style.setProperty(property,old.value,old.priority);
      else el.style.removeProperty(property);
      applied.delete(el);
    }
    for(const el of next) if(!applied.has(el)) {
      applied.set(el,{value:el.style.getPropertyValue(property),priority:el.style.getPropertyPriority(property)});
      el.style.setProperty(property,value,"important");
    }
  }
  private restoreAll() {
    this.reconcile(this.hidden,new Set(),"display","none");
    this.reconcile(this.constrained,new Set(),"max-width","100%");
    this.reconcile(this.trimmed,new Set(),"margin-bottom","0");
  }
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
    if(!profile){
      this.watch([]);this.restoreAll();return;
    }
    const {roots,hide,constrain,trimStacks}=profile.inspect(this.view,config,entity);
    this.watch(roots);
    // Scoped, reversible overrides. Native state, bindings and control
    // geometry remain owned by HA. Layout is applied even with default config.
    this.reconcile(this.hidden,hide,"display","none");
    this.reconcile(this.constrained,constrain??new Set(),"max-width","100%");
    // HA uses :not(:last-child) margins. display:none does not change
    // sibling selectors. Neutralize ONLY the former inter-control margin
    // of a visible item followed exclusively by explicitly hidden items.
    const trim = new Set<HTMLElement>();
    for(const stack of trimStacks??[]) {
      const children = Array.from(stack.children) as HTMLElement[];
      let lastVisible = children.length-1;
      while(lastVisible>=0 && hide.has(children[lastVisible]))lastVisible--;
      if(lastVisible>=0 && lastVisible<children.length-1)trim.add(children[lastVisible]);
    }
    this.reconcile(this.trimmed,trim,"margin-bottom","0");
  }
}
