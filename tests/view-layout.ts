import { expect, type Locator } from "@playwright/test";

// Measure the native view inside its card. Internal HA scrollers may be
// wider than their viewport. Only the outer view must fit the card.
export async function measureView(card: Locator, label: string) {
  const sizes = await card.evaluate(async el => {
    const shell = el.querySelector("ha-card")!;
    const host = shell.querySelector("ha-more-info-details, ha-more-info-history-and-logbook, ha-more-info-related, ha-more-info-add-to, ha-more-info-view-voice-assistants, ha-more-info-view-vacuum-clean-areas, ha-media-player-browse")!;
    const previous = el.style.width;
    const results = [];
    try {
      for (const width of [420, 246]) {
        el.style.width = width + "px";
        await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        // HA charts resize asynchronously. Give them time to redraw before
        // recording a persistent overflow after a dashboard resize.
        const deadline = performance.now() + 750;
        while (shell.scrollWidth > shell.clientWidth + 1 && performance.now() < deadline) {
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        const outer = shell.getBoundingClientRect();
        const box = host.getBoundingClientRect();
        results.push({ width, card: Math.round(outer.width), height: Math.round(outer.height),
          overflow: Math.max(0, Math.round(outer.left - box.left), Math.round(box.right - outer.right)),
          scroll: Math.max(0, shell.scrollWidth - shell.clientWidth) });
      }
    } finally { el.style.width = previous; }
    return results;
  });
  for (const size of sizes) {
    expect(size.card, label).toBeCloseTo(size.width, 0);
    expect(size.height, label).toBeGreaterThan(0);
    expect(size.overflow, label).toBeLessThanOrEqual(1);
    if (size.width === 420) expect(size.scroll, label).toBeLessThanOrEqual(1);
    if (size.scroll > 1) console.log("Native content width", label, size);
  }
  return sizes;
}
