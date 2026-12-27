(() => {
  const DEFAULT_SIDEBAR_WIDTH = 264;

  const config = {
    SIDEBAR_ID: "gcn-sidebar",
    PREVIEW_ID: "gcn-preview",
    TAG_MENU_ID: "gcn-tag-menu",
    CHAT_HISTORY_ITEM_SELECTOR: 'a[href*="/app/"]',
    PROMPT_SELECTOR: 'user-query, [data-message-author-role="user"]',
    RESPONSE_SELECTOR: 'model-response, [data-message-author-role="model"]',
    PREVIEW_TEXT_SELECTOR:
      '.markdown, [class*="markdown"], message-content, [class*="response-content"]',
    COLLAPSED_CLASS: "sidebar-collapsed",
    EXPANDED_CLASS: "gcn-sidebar-expanded",
    DEFAULT_SIDEBAR_WIDTH,
    MIN_SIDEBAR_WIDTH: 200,
    MAX_SIDEBAR_WIDTH: 450,
    MIN_CHAT_WIDTH: 600,
    PAGE_LAYOUT_GAP: 32,
  };

  const state = {
    sidebar: null,
    tabList: null,
    tagSection: null,
    tagGroups: null,
    preview: null,
    previewText: null,
    collapseToggle: null,
    resizeHandle: null,
    themeMode: "auto",
    sidebarWidth: DEFAULT_SIDEBAR_WIDTH,
    isResizing: false,
    activeTab: null,
    scheduledRefresh: false,
    positionFrame: 0,
    pointerPosition: null,
    isPointerOverTab: false,
    tabsByPrompt: new Map(),
    responsesByPrompt: new Map(),
    observedTargets: new Map(),
    savedTagsByHref: new Map(),
    colorScheme: window.matchMedia("(prefers-color-scheme: dark)"),
  };

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  window.GCN = { config, state, clamp };
})();
