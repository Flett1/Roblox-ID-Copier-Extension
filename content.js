// Adds a small Copy ID control when hovering a Roblox catalog/bundle item card.
// It copies only after the user clicks the control; hovering alone never changes the clipboard.
(() => {
  const BUTTON_ID = "roblox-id-copier-hover-button";
  let activeAnchor = null;
  let button = null;

  function getItemId(anchor) {
    if (!anchor?.href) return null;
    try {
      const url = new URL(anchor.href, location.href);
      if (url.hostname !== "www.roblox.com" && url.hostname !== "web.roblox.com") return null;
      const match = url.pathname.match(/\/(?:bundles|catalog|library)\/(\d+)(?:\/|$)/i);
      if (match) return match[1];
      const id = url.searchParams.get("id") || url.searchParams.get("assetId");
      return id && /^\d+$/.test(id) ? id : null;
    } catch { return null; }
  }

  function ensureButton() {
    if (button?.isConnected) return button;
    button = document.createElement("button");
    button.id = BUTTON_ID;
    button.type = "button";
    button.textContent = "Copy ID";
    Object.assign(button.style, {
      position: "fixed", zIndex: "2147483647", display: "none",
      padding: "6px 9px", border: "0", borderRadius: "6px",
      background: "#335cff", color: "#fff", font: "600 12px Arial",
      cursor: "pointer", boxShadow: "0 2px 8px #0006"
    });
    button.addEventListener("click", async event => {
      event.preventDefault(); event.stopPropagation();
      const id = getItemId(activeAnchor);
      if (!id) return;
      try {
        await navigator.clipboard.writeText(id);
        button.textContent = "Copied!";
      } catch {
        button.textContent = "Copy blocked";
      }
      setTimeout(() => { if (button) button.textContent = "Copy ID"; }, 1100);
    });
    document.documentElement.appendChild(button);
    return button;
  }

  function hide() {
    if (button) button.style.display = "none";
    activeAnchor = null;
  }
  document.addEventListener("mouseover", event => {
    const target = event.target;
    if (target?.id === BUTTON_ID || target?.closest?.(`#${BUTTON_ID}`)) return;
    const anchor = target?.closest?.("a[href]");
    if (!anchor) return hide();
    const id = getItemId(anchor);
    if (!id) return hide();
    const image = target.closest("img") || anchor.querySelector("img");
    if (!image) return hide();
    activeAnchor = anchor;
    const rect = image.getBoundingClientRect();
    const control = ensureButton();
    control.style.left = `${Math.max(4, Math.min(rect.left + 6, innerWidth - 90))}px`;
    control.style.top = `${Math.max(4, Math.min(rect.top + 6, innerHeight - 36))}px`;
    control.style.display = "block";
  }, true);
  document.addEventListener("mouseout", event => {
    if (button && (event.relatedTarget === button || button.contains(event.relatedTarget))) return;
    if (activeAnchor && !activeAnchor.contains(event.relatedTarget)) hide();
  }, true);
  window.addEventListener("scroll", hide, true);
  window.addEventListener("resize", hide);
})();
