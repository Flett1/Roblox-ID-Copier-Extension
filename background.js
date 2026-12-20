const MENU_ID = "roblox-copy-id";
const MENU_USERNAME = "roblox-copy-username";
const MENU_DISPLAY = "roblox-copy-display";

const defaults = {
  copyId: true,
  copyUsername: false,
  copyDisplayName: false,
  copyUniverseId: false
};
let rebuildQueue = Promise.resolve();

function getSettings() { return chrome.storage.sync.get(defaults); }

function parseRobloxUrl(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (!/(^|\.)roblox\.com$/i.test(parsed.hostname)) return null;
    const path = parsed.pathname;
    const patterns = [
      /\/users\/(\d+)(?:\/|$)/i,
      /\/games\/(\d+)(?:\/|$)/i,
      /\/bundles\/(\d+)(?:\/|$)/i,
      /\/catalog\/(\d+)(?:\/|$)/i,
      /\/library\/(\d+)(?:\/|$)/i
    ];
    for (const pattern of patterns) {
      const match = path.match(pattern);
      if (match) return { id: match[1], kind: "id" };
    }
    const queryId = parsed.searchParams.get("id") || parsed.searchParams.get("assetId");
    if (queryId && /^\d+$/.test(queryId)) return { id: queryId, kind: "id" };
    return null;
  } catch { return null; }
}

function getUserId(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (!/(^|\.)roblox\.com$/i.test(parsed.hostname)) return null;
    return parsed.pathname.match(/\/users\/(\d+)(?:\/|$)/i)?.[1] || null;
  } catch { return null; }
}

function getGameIds(url) {
  if (!url) return { placeId: null, universeId: null };
  try {
    const parsed = new URL(url);
    if (!/(^|\.)roblox\.com$/i.test(parsed.hostname)) return { placeId: null, universeId: null };
    const placeId = parsed.pathname.match(/\/games\/(\d+)(?:\/|$)/i)?.[1] || parsed.searchParams.get("placeId");
    const universeId = parsed.pathname.match(/\/universes\/(\d+)(?:\/|$)/i)?.[1] || null;
    return {
      placeId: placeId && /^\d+$/.test(placeId) ? placeId : null,
      universeId
    };
  } catch { return { placeId: null, universeId: null }; }
}

function createMenu(properties) {
  return new Promise((resolve, reject) => {
    chrome.contextMenus.create(properties, () => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message)); else resolve();
    });
  });
}
function removeAllMenus() {
  return new Promise((resolve, reject) => {
    chrome.contextMenus.removeAll(() => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message)); else resolve();
    });
  });
}
function rebuildMenus() {
  rebuildQueue = rebuildQueue.catch(() => {}).then(async () => {
    const settings = await getSettings();
    await removeAllMenus();
    const common = {
      contexts: ["link", "page", "image"],
      documentUrlPatterns: ["https://www.roblox.com/*", "https://web.roblox.com/*"]
    };
    const hasProfileActions = settings.copyId || settings.copyUsername || settings.copyDisplayName;
    if (settings.copyId) await createMenu({ ...common, id: MENU_ID, title: "Copy ID" });
    if (settings.copyUsername) await createMenu({ ...common, id: MENU_USERNAME, title: "Copy Username" });
    if (settings.copyDisplayName) await createMenu({ ...common, id: MENU_DISPLAY, title: "Copy Display Name" });
    if (hasProfileActions && settings.copyUniverseId) {
      await createMenu({ ...common, id: "roblox-menu-separator", type: "separator" });
    }
    if (settings.copyUniverseId) {
      await createMenu({ ...common, id: "roblox-copy-universe-id", title: "Copy Universe ID" });
    }
  });
  return rebuildQueue;
}

chrome.runtime.onInstalled.addListener(rebuildMenus);
chrome.runtime.onStartup.addListener(rebuildMenus);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && Object.keys(defaults).some(key => key in changes)) rebuildMenus();
});
async function getProfile(userId) {
  const response = await fetch(`https://users.roblox.com/v1/users/${userId}`);
  if (!response.ok) throw new Error("Не удалось получить данные профиля Roblox.");
  return response.json();
}
async function getUniverseId(placeId) {
  const response = await fetch(`https://games.roblox.com/v1/games/multiget-place-details?placeIds=${encodeURIComponent(placeId)}`);
  if (!response.ok) throw new Error("Не удалось получить Universe ID игры.");
  const data = await response.json();
  const item = Array.isArray(data) ? data[0] : null;
  const id = item?.universeId ?? item?.universeID;
  if (id == null) throw new Error("Universe ID не найден для этой игры.");
  return String(id);
}
async function copyText(value, tabId) {
  if (!tabId) throw new Error("Не найдена активная вкладка.");
  await chrome.scripting.executeScript({
    target: { tabId },
    func: async text => {
      try { await navigator.clipboard.writeText(text); }
      catch {
        const area = document.createElement("textarea");
        area.value = text; area.style.position = "fixed"; area.style.opacity = "0";
        document.body.appendChild(area); area.select(); document.execCommand("copy"); area.remove();
      }
    },
    args: [value]
  });
}
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const targetUrl = info.linkUrl || info.pageUrl || tab?.url;
  const userId = getUserId(info.linkUrl) || getUserId(info.pageUrl || tab?.url);
  const gameIds = getGameIds(targetUrl);
  try {
    if (info.menuItemId === MENU_ID) {
      const target = parseRobloxUrl(targetUrl) || parseRobloxUrl(info.srcUrl);
      if (target?.id) await copyText(target.id, tab?.id);
    } else if (info.menuItemId === "roblox-copy-universe-id") {
      const universeId = gameIds.universeId || (gameIds.placeId ? await getUniverseId(gameIds.placeId) : null);
      if (universeId) await copyText(universeId, tab?.id);
    } else if ((info.menuItemId === MENU_USERNAME || info.menuItemId === MENU_DISPLAY) && userId) {
      const profile = await getProfile(userId);
      const value = info.menuItemId === MENU_USERNAME ? profile.name : profile.displayName;
      if (value) await copyText(value, tab?.id);
    }
  } catch (error) { console.error("Roblox ID Copier:", error); }
});
rebuildMenus();
