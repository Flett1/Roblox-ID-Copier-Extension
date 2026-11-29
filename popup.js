const defaults = { copyId: true, copyUsername: false, copyDisplayName: false };
const ids = ["copyId", "copyUsername", "copyDisplayName"];

chrome.storage.sync.get(defaults, (settings) => {
  for (const id of ids) document.getElementById(id).checked = !!settings[id];
});

for (const id of ids) {
  document.getElementById(id).addEventListener("change", (event) => {
    chrome.storage.sync.set({ [id]: event.target.checked });
  });
}