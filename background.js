const MENU_ID = "roblox-copy-id";
const MENU_USERNAME = "roblox-copy-username";
const MENU_DISPLAY = "roblox-copy-display";

const defaults = { copyId: true, copyUsername: false, copyDisplayName: false };
let rebuildQueue = Promise.resolve();

function getSettings() {
  return chrome.storage.sync.get(defaults);
}

function getUserId(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (!/(^|\.)roblox\.com$/i.test(parsed.hostname)) return null;
    const match = parsed.pathname.match(/\/users\/(\d+)(?:\/|$)/i);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

function createMenu(properties) {
  return new Promise((resolve, reject) => {
    chrome.contextMenus.create(properties, () => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve();
    });
  });
}

function removeAllMenus() {
  return new Promise((resolve, reject) => {
    chrome.contextMenus.removeAll(() => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve();
    });
  });
}

// Each enabled action is a top-level item: no "Roblox ID Copier" submenu.
function rebuildMenus() {
  rebuildQueue = rebuildQueue
    .catch(() => {})
    .then(async () => {
      const settings = await getSettings();
      await removeAllMenus();

      const common = {
        contexts: ["link", "page"],
        documentUrlPatterns: [
          "https://www.roblox.com/*",
          "https://web.roblox.com/*"
        ]
      };

      if (settings.copyId) {
        await createMenu({ ...common, id: MENU_ID, title: "Roblox: Copy ID" });
      }
      if (settings.copyUsername) {
        await createMenu({
          ...common, id: MENU_USERNAME, title: "Roblox: Copy Username"
        });
      }
      if (settings.copyDisplayName) {
        await createMenu({
          ...common, id: MENU_DISPLAY, title: "Roblox: Copy Display Name"
        });
      }
    });
  return rebuildQueue;
}

chrome.runtime.onInstalled.addListener(() => { rebuildMenus(); });
chrome.runtime.onStartup.addListener(() => { rebuildMenus(); });
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && Object.keys(defaults).some(key => key in changes)) {
    rebuildMenus();
  }
});

async function getProfile(userId) {
  const response = await fetch(`https://users.roblox.com/v1/users/${userId}`);
  if (!response.ok) throw new Error("Не удалось получить данные профиля Roblox.");
  return await response.json();
}

async function copyText(text, tabId) {
  if (!tabId) throw new Error("Не найдена активная вкладка.");
  await chrome.scripting.executeScript({
    target: { tabId },
    func: async (value) => {
      try {
        await navigator.clipboard.writeText(value);
      } catch {
        const area = document.createElement("textarea");
        area.value = value;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        area.remove();
      }
    },
    args: [text]
  });
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const userId = getUserId(info.linkUrl) || getUserId(info.pageUrl || tab?.url);
  if (!userId) return;

  try {
    if (info.menuItemId === MENU_ID) {
      await copyText(userId, tab?.id);
    } else if (info.menuItemId === MENU_USERNAME || info.menuItemId === MENU_DISPLAY) {
      const profile = await getProfile(userId);
      const value = info.menuItemId === MENU_USERNAME ? profile.name : profile.displayName;
      if (value) await copyText(value, tab?.id);
    }
  } catch (error) {
    console.error("Roblox ID Copier:", error);
  }
});

rebuildMenus();