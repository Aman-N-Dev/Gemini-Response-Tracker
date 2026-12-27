(() => {
  const { config, state, clamp } = window.GCN;

  function getAvailableSidebarWidth() {
    return Math.max(
      0,
      Math.min(
        config.MAX_SIDEBAR_WIDTH,
        window.innerWidth * 0.4,
        window.innerWidth - config.PAGE_LAYOUT_GAP,
      ),
    );
  }

  function clampSidebarWidth(width) {
    const maxWidth = Math.min(config.MAX_SIDEBAR_WIDTH, getAvailableSidebarWidth());
    const minWidth = Math.min(config.MIN_SIDEBAR_WIDTH, maxWidth);
    return clamp(width, minWidth, maxWidth);
  }

  function updatePageLayout() {
    const collapsed = state.sidebar.classList.contains(config.COLLAPSED_CLASS);
    const canReserveChatSpace =
      !collapsed &&
      window.innerWidth >=
        config.MIN_CHAT_WIDTH + state.sidebarWidth + config.PAGE_LAYOUT_GAP;

    document.body.classList.toggle(
      "gcn-layout-reserved",
      canReserveChatSpace,
    );
    document.body.classList.toggle(
      "gcn-sidebar-overlay",
      !collapsed && !canReserveChatSpace,
    );
  }

  function applySidebarWidth(width) {
    state.sidebarWidth = clampSidebarWidth(width);
    state.sidebar.style.width = `${state.sidebarWidth}px`;
    document.documentElement.style.setProperty(
      "--gcn-sidebar-width",
      `${state.sidebarWidth}px`,
    );
    updatePageLayout();
  }

  function resizeSidebar(event) {
    if (!state.isResizing) return;
    applySidebarWidth(window.innerWidth - event.clientX - 16);
  }

  function finishResize() {
    if (!state.isResizing) return;
    state.isResizing = false;
    document.documentElement.classList.remove("gcn-resizing");
    window.removeEventListener("mousemove", resizeSidebar);
    window.removeEventListener("mouseup", finishResize);
    chrome.storage.local.set({ sidebarWidth: state.sidebarWidth }, () => {
      if (chrome.runtime.lastError) {
        console.error(
          "Gemini Chat Navigator could not save sidebar width:",
          chrome.runtime.lastError.message,
        );
      }
    });
  }

  function startResize(event) {
    if (
      event.button !== 0 ||
      state.sidebar.classList.contains(config.COLLAPSED_CLASS)
    ) {
      return;
    }

    event.preventDefault();
    state.isResizing = true;
    document.documentElement.classList.add("gcn-resizing");
    window.addEventListener("mousemove", resizeSidebar);
    window.addEventListener("mouseup", finishResize);
  }

  function setCollapsed(collapsed) {
    state.sidebar.classList.toggle(config.COLLAPSED_CLASS, collapsed);
    document.body.classList.toggle(config.COLLAPSED_CLASS, collapsed);
    document.body.classList.toggle(config.EXPANDED_CLASS, !collapsed);
    updatePageLayout();
    state.collapseToggle.setAttribute("aria-expanded", String(!collapsed));
    state.collapseToggle.setAttribute(
      "aria-label",
      collapsed ? "Expand chat navigator" : "Collapse chat navigator",
    );
    state.tabList.inert = collapsed;
    state.tabList.setAttribute("aria-hidden", String(collapsed));
    if (state.tagSection) {
      state.tagSection.inert = collapsed;
      state.tagSection.setAttribute("aria-hidden", String(collapsed));
    }

    if (collapsed) {
      window.GCN.preview.hidePreview();
    }
    state.collapseToggle.focus({ preventScroll: true });
  }

  window.GCN.layout = {
    updatePageLayout,
    applySidebarWidth,
    startResize,
    setCollapsed,
  };
})();
