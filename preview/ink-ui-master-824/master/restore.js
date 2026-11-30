// Restore only presentation state captured in the anonymous local reference page.
for (const node of document.querySelectorAll("[data-ink-preview-modal]")) {
  node.removeAttribute("open");
  node.showModal();
}
for (const node of document.querySelectorAll("[data-ink-preview-popover]")) node.showPopover();
for (const node of document.querySelectorAll("[data-ink-scroll-x],[data-ink-scroll-y]")) {
  node.scrollLeft = Number(node.dataset.inkScrollX || 0);
  node.scrollTop = Number(node.dataset.inkScrollY || 0);
}
const focus = document.querySelector("[data-ink-preview-focus]");
if (focus) focus.focus({preventScroll:true, focusVisible:focus.dataset.inkPreviewFocus === "visible"});

// Offline design presentation; no Native runtime dependency.
(async () => {
  const script = src => new Promise((resolve,reject) => {
    const node=document.createElement('script');node.src='../'+src;
    node.onload=resolve;node.onerror=reject;document.body.append(node);
  });
  await Promise.all([script('interaction-data.js'),script('legacy-context.js'),script('branding-view.js')]);
  await window.INK_DESIGN_TEMPLATES_READY;
  await script('interaction.js');
})().catch(error=>console.error('INK design preview initialization failed',error));
