// Prevent selecting or copying text from the extension popup.
for (const eventName of ["selectstart", "copy", "cut", "contextmenu", "dragstart"]) {
  document.addEventListener(eventName, event => event.preventDefault());
}
const defaults = { copyId: true, copyUsername: false, copyDisplayName: false, copyUniverseId: true };
const ids = Object.keys(defaults);
chrome.storage.sync.get(defaults, settings => {
  for (const id of ids) document.getElementById(id).checked = !!settings[id];
});
for (const id of ids) {
  document.getElementById(id).addEventListener("change", event => {
    chrome.storage.sync.set({ [id]: event.target.checked });
  });
}
