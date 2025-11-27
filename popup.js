const STORAGE_KEY = "shortcircuitEnabled";

const applyUiState = (enabled) => {
  const toggle = document.getElementById("toggle");
  const statusText = document.getElementById("status-text");
  if (!toggle || !statusText) return;

  toggle.checked = enabled;

  if (enabled) {
    statusText.textContent = "shorts are blocked";
  } else {
    statusText.textContent = "shorts are visible";
  }
};

document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.getElementById("toggle");
  if (!toggle || !chrome?.storage) return;

  chrome.storage.sync.get({ [STORAGE_KEY]: true }, (result) => {
    const enabled = Boolean(result[STORAGE_KEY]);
    applyUiState(enabled);
  });

  toggle.addEventListener("change", () => {
    const enabled = toggle.checked;
    applyUiState(enabled);
    chrome.storage.sync.set({ [STORAGE_KEY]: enabled });
  });
});
