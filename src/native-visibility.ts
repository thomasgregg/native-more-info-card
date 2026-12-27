import { embeddedSpacing } from "./embedded-spacing.ts";
import type { CardConfig, EntityState, NativeInfo } from "./types.ts";
import { inspectNativeRoles, nativeRouter, routedElement, trailingSummaryRow } from "./native-roles.ts";
import type { VisibilityOption } from "./visibility.ts";
import { NativeMembers } from "./native-members.ts";
import { NativeScrollBoundary } from "./native-scroll-boundary.ts";
import { visibilityProfile } from "./visibility-registry.ts";

export class NativeVisibility {
  private config?: CardConfig;
  private entity?: EntityState;
  private observer: MutationObserver;
  private members = new NativeMembers(()=>this.schedule());
  private scrollBoundary = new NativeScrollBoundary(()=>this.schedule());
  private watched = new Set<ShadowRoot>();
  private hidden = new Map<HTMLElement, {value:string;priority:string}>();
  private constrained = new Map<HTMLElement, {value:string;priority:string}>();
  private trimmed = new Map<HTMLElement, {value:string;priority:string}>();
  private active = true;
  private graphic?: HTMLElement;
  private queued = false;
  private waiting = new WeakSet<HTMLElement>();
  // A grid can become hidden after the router renders, without changing
  // its children. Recheck the margin when HA commits the visibility change.
  private readonly sectionChanged = () => this.schedule();
  constructor(private view: NativeInfo, private discovered?: (roles: Set<VisibilityOption>)=>void,
    private onGraphic?: (graphic?: HTMLElement)=>void) {
    this.observer = new MutationObserver(()=>this.schedule());
    this.view.addEventListener("section-visibility-changed", this.sectionChanged);
  }
  update(config: CardConfig, entity: EntityState) {
    this.config = config;
    this.entity = entity;
    this.schedule();
  }
  disconnect() {
    this.active = false;
    this.view.removeEventListener("section-visibility-changed", this.sectionChanged);
    this.members.disconnect();
    this.scrollBoundary.disconnect();
    this.observer.disconnect();
    this.watched.clear();
    this.restoreAll();
    this.graphic = undefined;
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
    const routed = routedElement(this.view);
    this.scrollBoundary.update(routed);
    embeddedSpacing(this.view, routed);
    // Native HA may insert the domain element before its lazy module is
    // defined. Shadow root creation is not a light-DOM mutation.
    if(routed && !routed.shadowRoot && !customElements.get(routed.localName) && !this.waiting.has(routed)) {
      this.waiting.add(routed);
      const ref = new WeakRef(this);
      void customElements.whenDefined(routed.localName).then(()=>ref.deref()?.schedule());
    }
    const scan=profile ? profile.inspect(this.view,config,entity) : inspectNativeRoles(this.view,config,entity);
    const {roots,hide,constrain,trimStacks,available}=scan;
    // The member grid is a sibling of the domain control, including for
    // profiles such as covers whose other options come from capabilities.
    const hideMembers = config.show_members === false;
    const router = hideMembers || this.discovered ? nativeRouter(this.view) : undefined;
    const hasMembers = this.members.update(router, hideMembers);
    if (this.discovered) {
      const options = available ?? new Set(profile?.options(entity, this.view.entry));
      if (hasMembers) options.add("show_members");
      this.discovered(options);
    }
    this.watch(roots);
    // Scoped, reversible overrides. Native state, bindings and control
    // geometry remain owned by HA. Layout is applied even with default config.
    this.reconcile(this.hidden,hide,"display","none");
    this.reconcile(this.constrained,constrain??new Set(),"max-width","100%");
    // HA uses :not(:last-child) margins. display:none does not change
    // sibling selectors. Neutralize ONLY the former inter-control margin
    // of a visible item followed exclusively by explicitly hidden items.
    const trim = scan.trimMargins ?? new Set<HTMLElement>();
    if ((hideMembers && hasMembers) || config.show_history === false || config.show_logbook === false) {
      const row = trailingSummaryRow(router ?? nativeRouter(this.view), entity, hide, hideMembers && hasMembers);
      if (row) trim.add(row);
    }
    for(const stack of trimStacks??[]) {
      const children = Array.from(stack.children) as HTMLElement[];
      let lastVisible = children.length-1;
      while(lastVisible>=0 && hide.has(children[lastVisible]))lastVisible--;
      if(lastVisible>=0 && lastVisible<children.length-1)trim.add(children[lastVisible]);
    }
    this.reconcile(this.trimmed,trim,"margin-bottom","0");
    const graphic = !config.show_name && (config.details ?? "hidden") === "hidden"
      ? scan.singleGraphic : undefined;
    if (graphic !== this.graphic) {
      this.graphic = graphic;
      this.onGraphic?.(graphic);
    }
  }
}
