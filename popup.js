(() => {
  const themeSelect = document.getElementById("theme-select");
  const saveThemeButton = document.getElementById("save-theme");
  const status = document.getElementById("status");
  const validThemes = new Set(["auto", "dark", "light"]);

  function showStatus(message) {
    status.textContent = message;
  }

  function sendThemeToActiveTab(theme) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (chrome.runtime.lastError) {
        showStatus(`Theme saved, but tab lookup failed: ${chrome.runtime.lastError.message}`);
        return;
      }

      const activeTab = tabs[0];
      if (!activeTab?.id) {
        showStatus("Theme saved. Open Gemini to apply it.");
        return;
      }

      chrome.tabs.sendMessage(
        activeTab.id,
        { type: "gcn-theme-changed", theme },
        () => {
          if (chrome.runtime.lastError) {
            showStatus("Theme saved. Reload Gemini to apply it.");
            return;
          }
          showStatus("Theme updated.");
        },
      );
    });
  }

  chrome.storage.local.get({ theme: "auto" }, (settings) => {
    if (chrome.runtime.lastError) {
      showStatus(`Could not load theme: ${chrome.runtime.lastError.message}`);
      return;
    }

    themeSelect.value = validThemes.has(settings.theme)
      ? settings.theme
      : "auto";
  });

  saveThemeButton.addEventListener("click", () => {
    const theme = themeSelect.value;
    if (!validThemes.has(theme)) {
      showStatus("Choose a valid theme.");
      return;
    }

    chrome.storage.local.set({ theme }, () => {
      if (chrome.runtime.lastError) {
        showStatus(`Could not save theme: ${chrome.runtime.lastError.message}`);
        return;
      }
      sendThemeToActiveTab(theme);
    });
  });
})();
