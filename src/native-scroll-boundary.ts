// HA's native Assist chat uses scrollIntoView on its message bubble. In a
// dialog this scrolls the message area; in an intrinsically sized dashboard
// card it can also scroll the dashboard. Scope that one operation to the
// existing native message area, without creating an overflow container or
// touching HA's prototype, private chat methods or ordinary dialogs.
export class NativeScrollBoundary {
  private chat?: HTMLElement;
  private observer?: MutationObserver;
  private waiting = new WeakSet<HTMLElement>();
  private patched = new Map<HTMLElement, {original?: PropertyDescriptor; wrapped: HTMLElement["scrollIntoView"]}>();
  private active = true;

  constructor(private refresh: () => void) {}

  update(routed?: HTMLElement) {
    if (!this.active) return;
    const chat = routed?.localName === "more-info-conversation"
      ? routed.shadowRoot?.querySelector<HTMLElement>("ha-assist-chat") ?? undefined
      : undefined;
    if (chat !== this.chat) {
      this.clear();
      this.chat = chat;
    }
    if (!chat) return;
    if (!chat.shadowRoot) {
      if (!customElements.get(chat.localName) && !this.waiting.has(chat)) {
        this.waiting.add(chat);
        const ref = new WeakRef(this);
        void customElements.whenDefined(chat.localName).then(() => ref.deref()?.refresh());
      }
      return;
    }
    if (!this.observer) {
      this.observer = new MutationObserver(() => this.reconcile());
      this.observer.observe(chat.shadowRoot,{childList:true,subtree:true});
    }
    this.reconcile();
  }

  private restore(el: HTMLElement) {
    const patch = this.patched.get(el);
    if (!patch) return;
    if (Object.getOwnPropertyDescriptor(el,"scrollIntoView")?.value === patch.wrapped) {
      if (patch.original) Object.defineProperty(el,"scrollIntoView",patch.original);
      else Reflect.deleteProperty(el,"scrollIntoView");
    }
    this.patched.delete(el);
  }

  private reconcile() {
    // Match only the current native chat structure. Changed markup or other
    // custom elements are left alone. Mutation observers run before the
    // native async bubble scroll resumes (it awaits the message update).
    const messages = this.chat?.shadowRoot?.querySelector<HTMLElement>(".messages");
    const targets = new Set(Array.from(messages?.querySelectorAll<HTMLElement>(":scope > .message-container > .message") ?? []));
    for (const el of this.patched.keys()) if (!targets.has(el)) this.restore(el);
    if (!messages) return;
    for (const el of targets) {
      if (this.patched.has(el)) continue;
      const native = el.scrollIntoView;
      const original = Object.getOwnPropertyDescriptor(el,"scrollIntoView");
      if (typeof native !== "function" || original && !original.configurable) continue;
      const wrapped: HTMLElement["scrollIntoView"] = function(this: HTMLElement, options) {
        // Preserve other calls (e.g. accessibility/focus navigation).
        if (typeof options !== "object" || options === null ||
            options.block !== "start" || options.behavior !== "smooth" ||
            this !== el || !messages.contains(el)) {
          native.call(this,options);
          return;
        }
        // If the card grows naturally there is nothing locally to scroll.
        // Never translate this operation into a dashboard/window scroll.
        if (messages.scrollHeight <= messages.clientHeight) return;
        const top = el.getBoundingClientRect().top - messages.getBoundingClientRect().top
          - messages.clientTop + messages.scrollTop
          - (parseFloat(getComputedStyle(messages).scrollPaddingTop) || 0)
          - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
        messages.scrollTo({top,behavior:options.behavior});
      };
      Object.defineProperty(el,"scrollIntoView",{configurable:true,writable:true,value:wrapped});
      this.patched.set(el,{original,wrapped});
    }
  }

  private clear() {
    this.observer?.disconnect();
    this.observer = undefined;
    for (const el of this.patched.keys()) this.restore(el);
    this.chat = undefined;
  }

  disconnect() {
    this.active = false;
    this.clear();
  }
}
