(() => {
  const themeSelect = document.getElementById("theme-select");
  const saveThemeButton = document.getElementById("save-theme");
  const status = document.getElementById("status");
  const validThemes = new Set(["auto", "dark", "light"]);

  function showStatus(message) { // shows short feedback message at the bottom of the popup
    status.textContent = message;
  }

  async function sendThemeToActiveTab(theme) {
    //Find the tab the user is currently looking at
    let tabs;
    try {
      tabs = await chrome.tabs.query({ active: true, currentWindow: true }); // returns array of tab objects
    } catch (error) {
      showStatus("Theme saved, but tab lookup failed: " + error.message);
      return;
    }

    // Making sure we actually found a tab with an ID
    const activeTab = tabs[0];
    if (!activeTab || !activeTab.id) {
      showStatus("Theme saved. Open Gemini to apply it.");
      return;
    }

    // 3. Send the new theme to content.js on that tab
    const message = {
      type: "gcn-theme-changed",
      theme: theme,
    };

    try {
      await chrome.tabs.sendMessage(activeTab.id, message);
      showStatus("Theme updated.");
    } catch (error) {
      showStatus("Theme saved. Reload Gemini to apply it.");
    }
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
