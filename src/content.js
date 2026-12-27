(() => {
  const { config, state, text, theme, layout, preview, tags } = window.GCN;

  const currentlyIntersecting = new Set();
  let scrollUpdateFrame = 0;

  function setActiveTab(prompt) {
    for (const [candidate, tab] of state.tabsByPrompt) {
      const isActive = candidate === prompt;
      tab.classList.toggle("active", isActive);
      tab.setAttribute("aria-current", isActive ? "location" : "false");
    }
  }

  function updateActiveTabFromScroll() {
    scrollUpdateFrame = 0;
    if (currentlyIntersecting.size === 0) {
      setActiveTab(null);
      return;
    }

    const viewportCenter = window.innerHeight * 0.3;
    let closestTarget = null;
    let minDistance = Infinity;

    for (const target of currentlyIntersecting) {
      if (!target.isConnected) {
        currentlyIntersecting.delete(target);
        continue;
      }
      const top = target.getBoundingClientRect().top;
      const distance = Math.abs(top - viewportCenter);
      if (distance < minDistance) {
        minDistance = distance;
        closestTarget = target;
      }
    }

    const prompt = closestTarget
      ? state.observedTargets.get(closestTarget)
      : null;
    setActiveTab(prompt ?? null);
  }

  const scrollObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          currentlyIntersecting.add(entry.target);
        } else {
          currentlyIntersecting.delete(entry.target);
        }
      }

      if (!scrollUpdateFrame) {
        scrollUpdateFrame = window.requestAnimationFrame(
          updateActiveTabFromScroll,
        );
      }
    },
    { root: null, rootMargin: "-10% 0px -10% 0px", threshold: 0 },
  );

  function getPrompts() {
    return [...document.querySelectorAll(config.PROMPT_SELECTOR)].filter(
      (prompt) => !state.sidebar.contains(prompt),
    );
  }

  function createTab(prompt, index) {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "gcn-tab gemini-nav-tab";
    tab.setAttribute("aria-controls", config.PREVIEW_ID);
    tab.textContent =
      text.formatChatTitle(text.getPromptText(prompt)) || `Prompt ${index + 1}`;

    tab.addEventListener("click", () => {
      prompt.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    tab.addEventListener("mouseenter", () => {
      state.isPointerOverTab = true;
      preview.showPreview(tab, prompt);
    });

    tab.addEventListener("mouseleave", () => {
      state.isPointerOverTab = false;
      if (document.activeElement !== tab) preview.hidePreview();
    });

    tab.addEventListener("mousemove", (event) => {
      state.pointerPosition = { x: event.clientX, y: event.clientY };
      preview.schedulePreviewPosition();
    });

    tab.addEventListener("focus", () => preview.showPreview(tab, prompt));
    tab.addEventListener("blur", () => {
      if (!state.isPointerOverTab) preview.hidePreview();
    });

    return tab;
  }

  function createSidebar() {
    state.sidebar = document.createElement("aside");
    state.sidebar.id = config.SIDEBAR_ID;
    state.sidebar.className = "gcn-sidebar";
    state.sidebar.setAttribute("aria-label", "Chat prompts");

    state.resizeHandle = document.createElement("div");
    state.resizeHandle.id = "gcn-resizer";
    state.resizeHandle.setAttribute("role", "separator");
    state.resizeHandle.setAttribute("aria-label", "Resize chat navigator");
    state.resizeHandle.setAttribute("aria-orientation", "vertical");
    state.resizeHandle.addEventListener("mousedown", layout.startResize);
    state.sidebar.append(state.resizeHandle);

    const header = document.createElement("div");
    header.className = "gcn-sidebar-header";

    const title = document.createElement("span");
    title.className = "gcn-sidebar-title";
    title.textContent = "In this chat";

    state.collapseToggle = document.createElement("button");
    state.collapseToggle.type = "button";
    state.collapseToggle.className = "gcn-toggle gcn-drawer-toggle";
    state.collapseToggle.setAttribute("aria-label", "Collapse chat navigator");
    state.collapseToggle.setAttribute("aria-expanded", "true");
    const toggleIcon = document.createElement("span");
    toggleIcon.className = "gcn-toggle-icon";
    toggleIcon.setAttribute("aria-hidden", "true");
    toggleIcon.textContent = "›";
    state.collapseToggle.append(toggleIcon);
    state.collapseToggle.addEventListener("click", () => {
      layout.setCollapsed(
        !state.sidebar.classList.contains(config.COLLAPSED_CLASS),
      );
    });

    header.append(title);
    state.tabList = document.createElement("nav");
    state.tabList.className = "gcn-tab-list";
    state.tabList.setAttribute("aria-label", "Prompts in this conversation");

    state.tagSection = document.createElement("section");
    state.tagSection.className = "gcn-tag-section";
    state.tagSection.style.display = "flex";
    state.tagSection.style.minHeight = "100px";
    state.tagSection.style.maxHeight = "38%";
    state.tagSection.style.flexDirection = "column";
    state.tagSection.style.flex = "0 1 38%";
    state.tagSection.style.overflow = "hidden";
    state.tagSection.style.borderTop = "1px solid var(--border-color)";

    const tagHeading = document.createElement("strong");
    tagHeading.textContent = "Grouped by Tag";
    tagHeading.style.flex = "0 0 auto";
    tagHeading.style.padding = "12px 12px 4px";
    tagHeading.style.color = "var(--text-color)";
    tagHeading.style.fontSize = "13px";

    state.tagGroups = document.createElement("div");
    state.tagGroups.className = "gcn-tag-groups";
    state.tagGroups.style.minHeight = "0";
    state.tagGroups.style.overflowY = "auto";
    state.tagSection.append(tagHeading, state.tagGroups);
    state.sidebar.append(
      header,
      state.tabList,
      state.tagSection,
      state.collapseToggle,
    );

    state.preview = document.createElement("div");
    state.preview.id = config.PREVIEW_ID;
    state.preview.className = "gcn-preview";
    state.preview.hidden = true;
    state.preview.setAttribute("role", "tooltip");
    state.preview.setAttribute("aria-hidden", "true");

    const previewHeading = document.createElement("div");
    previewHeading.className = "gcn-preview-heading";
    previewHeading.textContent = "Gemini’s response";
    state.previewText = document.createElement("div");
    state.previewText.className = "gcn-preview-text";
    state.preview.append(previewHeading, state.previewText);

    document.body.append(state.sidebar, state.preview);
    document.body.classList.add(config.EXPANDED_CLASS);
  }

  function refresh() {
    state.scheduledRefresh = false;
    const prompts = getPrompts();
    const responses = [
      ...document.querySelectorAll(config.RESPONSE_SELECTOR),
    ].filter((response) => !state.sidebar.contains(response));
    const promptSet = new Set(prompts);
    const targetsToObserve = new Map();
    let addedTab = false;

    for (const [prompt, tab] of state.tabsByPrompt) {
      if (!promptSet.has(prompt)) {
        tab.remove();
        state.tabsByPrompt.delete(prompt);
        state.responsesByPrompt.delete(prompt);
        if (state.activeTab === tab) preview.hidePreview();
      }
    }

    prompts.forEach((prompt, index) => {
      let tab = state.tabsByPrompt.get(prompt);
      if (!tab) {
        tab = createTab(prompt, index);
        state.tabsByPrompt.set(prompt, tab);
        addedTab = true;
      }

      const promptText = text.getPromptText(prompt);
      const title = text.formatChatTitle(promptText) || `Prompt ${index + 1}`;
      if (tab.textContent !== title) {
        tab.textContent = title;
      }
      state.tabList.append(tab);

      const nextPrompt = prompts[index + 1] ?? null;
      const response = preview.findResponseForPrompt(
        prompt,
        nextPrompt,
        responses,
      );
      state.responsesByPrompt.set(prompt, response);
      targetsToObserve.set(prompt, prompt);
      if (response) targetsToObserve.set(response, prompt);
      preview.updatePreview(prompt);
    });

    for (const target of state.observedTargets.keys()) {
      if (!targetsToObserve.has(target)) {
        scrollObserver.unobserve(target);
        state.observedTargets.delete(target);
        currentlyIntersecting.delete(target);
      }
    }

    for (const [target, prompt] of targetsToObserve) {
      if (!state.observedTargets.has(target)) scrollObserver.observe(target);
      state.observedTargets.set(target, prompt);
    }

    if (addedTab && prompts.length) {
      const lastTab = state.tabsByPrompt.get(prompts[prompts.length - 1]);
      if (lastTab && lastTab.parentElement === state.tabList) {
        state.tabList.scrollTo({
          top: state.tabList.scrollHeight,
          behavior: "smooth",
        });
      }
    }
  }

  function scheduleRefresh() {
    if (state.scheduledRefresh) return;
    state.scheduledRefresh = true;
    window.requestAnimationFrame(refresh);
  }

  function isInsideSidebar(node) {
    const element =
      node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    return Boolean(
      element &&
        (state.sidebar.contains(element) || state.preview.contains(element)),
    );
  }

  function start() {
    if (document.getElementById(config.SIDEBAR_ID)) return;
    createSidebar();
    theme.listenForThemeChanges();
    tags.loadSavedTags();
    tags.updateTagButtons();
    refresh();
    theme.loadSavedSettings();
    window.addEventListener("resize", () =>
      layout.applySidebarWidth(state.sidebarWidth),
    );

    let tagButtonTimeout = null;
    function scheduleTagButtonUpdate() {
      if (tagButtonTimeout) return;
      tagButtonTimeout = setTimeout(() => {
        tagButtonTimeout = null;
        tags.updateTagButtons();
      }, 250);
    }

    let refreshDebounceTimeout = null;
    function triggerRefresh(immediate) {
      if (immediate) {
        if (refreshDebounceTimeout) {
          clearTimeout(refreshDebounceTimeout);
          refreshDebounceTimeout = null;
        }
        scheduleRefresh();
        return;
      }

      if (refreshDebounceTimeout || state.scheduledRefresh) return;
      refreshDebounceTimeout = setTimeout(() => {
        refreshDebounceTimeout = null;
        scheduleRefresh();
      }, 150);
    }

    const mutationObserver = new MutationObserver((mutations) => {
      let hasExternalChildMutation = false;
      let hasExternalOtherMutation = false;

      for (const mutation of mutations) {
        if (isInsideSidebar(mutation.target)) continue;
        if (mutation.type === "childList") {
          hasExternalChildMutation = true;
          break;
        } else {
          hasExternalOtherMutation = true;
        }
      }

      if (hasExternalChildMutation) {
        scheduleTagButtonUpdate();
        triggerRefresh(true);
      } else if (hasExternalOtherMutation) {
        triggerRefresh(false);
      }
    });

    mutationObserver.observe(document.body, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  }

  if (document.body) {
    start();
  } else {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  }
})();
