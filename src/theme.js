(() => {
  const { config, state } = window.GCN;

  function getGeminiTheme() {
    const themeValues = [
      document.body?.getAttribute("data-theme"),
      document.documentElement.getAttribute("data-theme"),
      document.body?.className,
      document.documentElement.className,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    if (/\bdark\b/.test(themeValues)) return "dark";
    if (/\blight\b/.test(themeValues)) return "light";
    return state.colorScheme.matches ? "dark" : "light";
  }

  function applyTheme(mode) {
    state.themeMode = ["light", "dark", "auto"].includes(mode) ? mode : "auto";
    const resolvedTheme =
      state.themeMode === "auto" ? getGeminiTheme() : state.themeMode;
    const useLightTheme = resolvedTheme === "light";

    for (const element of [state.sidebar, state.preview]) {
      if (element) element.classList.toggle("gcn-theme-light", useLightTheme);
    }
  }

  function loadSavedSettings() {
    chrome.storage.local.get(
      { theme: "auto", sidebarWidth: config.DEFAULT_SIDEBAR_WIDTH },
      (settings) => {
        if (chrome.runtime.lastError) {
          console.error(
            "Gemini Chat Navigator could not load settings:",
            chrome.runtime.lastError.message,
          );
          applyTheme("auto");
          window.GCN.layout.applySidebarWidth(config.DEFAULT_SIDEBAR_WIDTH);
          return;
        }

        applyTheme(settings.theme);
        window.GCN.layout.applySidebarWidth(
          Number(settings.sidebarWidth) || config.DEFAULT_SIDEBAR_WIDTH,
        );
      },
    );
  }

  function listenForThemeChanges() {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message?.type === "gcn-theme-changed") {
        applyTheme(message.theme);
        sendResponse({ ok: true });
      }
    });

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "local") return;
      if (changes.theme) applyTheme(changes.theme.newValue);
      if (changes.sidebarWidth) {
        window.GCN.layout.applySidebarWidth(
          Number(changes.sidebarWidth.newValue) || config.DEFAULT_SIDEBAR_WIDTH,
        );
      }
      if (
        Object.keys(changes).some((key) =>
          window.GCN.tags.isSavedTagRecord(changes[key]?.newValue),
        )
      ) {
        window.GCN.tags.loadSavedTags();
      }
    });

    state.colorScheme.addEventListener("change", () => {
      if (state.themeMode === "auto") applyTheme("auto");
    });

    const themeObserver = new MutationObserver(() => {
      if (state.themeMode === "auto") applyTheme("auto");
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"],
    });
    themeObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ["data-theme", "class"],
    });
  }

  window.GCN.theme = {
    getGeminiTheme,
    applyTheme,
    loadSavedSettings,
    listenForThemeChanges,
  };
})();
