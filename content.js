(() => {
  const SIDEBAR_ID = "gcn-sidebar";
  const PREVIEW_ID = "gcn-preview";
  const CHAT_HISTORY_ITEM_SELECTOR = 'a[href*="/app/"]';
  const PROMPT_SELECTOR = 'user-query, [data-message-author-role="user"]';
  const RESPONSE_SELECTOR = 'model-response, [data-message-author-role="model"]';
  const PREVIEW_TEXT_SELECTOR =
    '.markdown, [class*="markdown"], message-content, [class*="response-content"]';
  const COLLAPSED_CLASS = "sidebar-collapsed";
  const EXPANDED_CLASS = "gcn-sidebar-expanded";
  const DEFAULT_SIDEBAR_WIDTH = 264;
  const MIN_SIDEBAR_WIDTH = 200;
  const MAX_SIDEBAR_WIDTH = 450;
  const MIN_CHAT_WIDTH = 600;
  const PAGE_LAYOUT_GAP = 32;

  let sidebar;
  let tabList;
  let tagGroups;
  let preview;
  let previewText;
  let collapseToggle;
  let resizeHandle;
  let themeMode = "auto";
  let sidebarWidth = DEFAULT_SIDEBAR_WIDTH;
  let isResizing = false;
  let activeTab = null;
  let scheduledRefresh = false;
  let positionFrame = 0;
  let pointerPosition = null;
  let isPointerOverTab = false;

  const tabsByPrompt = new Map();
  const responsesByPrompt = new Map();
  const observedTargets = new Map();
  const savedTagsByHref = new Map();
  const colorScheme = window.matchMedia("(prefers-color-scheme: dark)");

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
    return colorScheme.matches ? "dark" : "light";
  }

  function applyTheme(mode) {
    themeMode = ["light", "dark", "auto"].includes(mode) ? mode : "auto";
    const resolvedTheme =
      themeMode === "auto" ? getGeminiTheme() : themeMode;
    const useLightTheme = resolvedTheme === "light";

    for (const element of [sidebar, preview]) {
      if (element) element.classList.toggle("gcn-theme-light", useLightTheme);
    }
  }

  function getAvailableSidebarWidth() {
    return Math.max(
      0,
      Math.min(
        MAX_SIDEBAR_WIDTH,
        window.innerWidth * 0.4,
        window.innerWidth - PAGE_LAYOUT_GAP,
      ),
    );
  }

  function clampSidebarWidth(width) {
    const maxWidth = Math.min(MAX_SIDEBAR_WIDTH, getAvailableSidebarWidth());
    const minWidth = Math.min(MIN_SIDEBAR_WIDTH, maxWidth);
    return clamp(width, minWidth, maxWidth);
  }

  function updatePageLayout() {
    const collapsed = sidebar.classList.contains(COLLAPSED_CLASS);
    const canReserveChatSpace =
      !collapsed &&
      window.innerWidth >=
        MIN_CHAT_WIDTH + sidebarWidth + PAGE_LAYOUT_GAP;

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
    sidebarWidth = clampSidebarWidth(width);
    sidebar.style.width = `${sidebarWidth}px`;
    document.documentElement.style.setProperty(
      "--gcn-sidebar-width",
      `${sidebarWidth}px`,
    );
    updatePageLayout();
  }

  function startResize(event) {
    if (event.button !== 0 || sidebar.classList.contains(COLLAPSED_CLASS)) {
      return;
    }

    event.preventDefault();
    isResizing = true;
    document.documentElement.classList.add("gcn-resizing");
    window.addEventListener("mousemove", resizeSidebar);
    window.addEventListener("mouseup", finishResize);
  }

  function resizeSidebar(event) {
    if (!isResizing) return;
    applySidebarWidth(window.innerWidth - event.clientX - 16);
  }

  function finishResize() {
    if (!isResizing) return;
    isResizing = false;
    document.documentElement.classList.remove("gcn-resizing");
    window.removeEventListener("mousemove", resizeSidebar);
    window.removeEventListener("mouseup", finishResize);
    chrome.storage.local.set({ sidebarWidth }, () => {
      if (chrome.runtime.lastError) {
        console.error(
          "Gemini Chat Navigator could not save sidebar width:",
          chrome.runtime.lastError.message,
        );
      }
    });
  }

  function loadSavedSettings() {
    chrome.storage.local.get(
      { theme: "auto", sidebarWidth: DEFAULT_SIDEBAR_WIDTH },
      (settings) => {
        if (chrome.runtime.lastError) {
          console.error(
            "Gemini Chat Navigator could not load settings:",
            chrome.runtime.lastError.message,
          );
          applyTheme("auto");
          applySidebarWidth(DEFAULT_SIDEBAR_WIDTH);
          return;
        }

        applyTheme(settings.theme);
        applySidebarWidth(Number(settings.sidebarWidth) || DEFAULT_SIDEBAR_WIDTH);
      },
    );
  }

  function listenForThemeChanges() {
    chrome.runtime.onMessage.addListener((message) => {
      if (message?.type === "gcn-theme-changed") {
        applyTheme(message.theme);
      }
    });

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "local") return;
      if (changes.theme) applyTheme(changes.theme.newValue);
      if (changes.sidebarWidth) {
        applySidebarWidth(
          Number(changes.sidebarWidth.newValue) || DEFAULT_SIDEBAR_WIDTH,
        );
      }
      if (
        Object.keys(changes).some((key) =>
          isSavedTagRecord(changes[key]?.newValue),
        )
      ) {
        loadSavedTags();
      }
    });

    colorScheme.addEventListener("change", () => {
      if (themeMode === "auto") applyTheme("auto");
    });

    const themeObserver = new MutationObserver(() => {
      if (themeMode === "auto") applyTheme("auto");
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

  const scrollObserver = new IntersectionObserver(
    () => {
      const viewportCenter = window.innerHeight * 0.3;
      const visibleTargets = [...observedTargets.entries()]
        .filter(([target]) => {
          const rect = target.getBoundingClientRect();
          return rect.bottom > 0 && rect.top < window.innerHeight;
        })
        .sort(
          ([a], [b]) =>
            Math.abs(a.getBoundingClientRect().top - viewportCenter) -
            Math.abs(b.getBoundingClientRect().top - viewportCenter),
        );

      setActiveTab(
        visibleTargets.length ? visibleTargets[0][1] : null,
      );
    },
    { root: null, rootMargin: "-10% 0px -10% 0px", threshold: 0 },
  );

  function getVisibleText(targetNode) {
    function copyVisibleContent(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        return document.createTextNode(node.nodeValue ?? "");
      }

      if (node.nodeType !== Node.ELEMENT_NODE) return null;

      const element = node;
      const style = window.getComputedStyle(element);
      const accessibilityOnlyClass =
        /(?:sr-only|screen-reader|visually-hidden|visuallyhidden)/i.test(
          element.getAttribute("class") ?? "",
        );
      if (
        element.hidden ||
        element.hasAttribute("inert") ||
        element.getAttribute("aria-hidden") === "true" ||
        accessibilityOnlyClass ||
        style.display === "none" ||
        style.visibility === "hidden" ||
        element.matches("script, style, button, [role='button']")
      ) {
        return null;
      }

      const copy = document.createElement(element.tagName);
      for (const child of element.childNodes) {
        const childCopy = copyVisibleContent(child);
        if (childCopy) copy.append(childCopy);
      }
      return copy;
    }

    const visibleCopy = copyVisibleContent(targetNode);
    return (visibleCopy?.innerText ?? visibleCopy?.textContent ?? "").trim();
  }

  function cleanPromptText(text) {
    return text
      .replace(/^You said\s+/i, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function formatChatTitle(rawText) {
    const fillerPhrases = [
      "is there a way to",
      "can you give me a prompt to",
      "can you give prompt",
      "i decided to not go with",
      "i decided to",
      "i dont think the",
      "i dont think",
      "what does this",
      "how do i",
      "can you",
      "please",
      "i want to",
      "i need to",
      "tell me",
      "the summary feature",
    ];
    const fillerPattern = new RegExp(
      `^(?:${fillerPhrases
        .map((phrase) =>
          phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"),
        )
        .join("|")})(?=\\s|[,:;.!?]|$)\\s*`,
      "i",
    );
    let title = String(rawText ?? "").replace(/\s+/g, " ").trim();

    while (fillerPattern.test(title)) {
      title = title.replace(fillerPattern, "");
    }

    title = title.replace(/^[\s\p{P}\p{S}]+/u, "");
    while (/^(?:and|or)\b/i.test(title)) {
      title = title.replace(/^(?:and|or)\b[\s\p{P}\p{S}]*/iu, "");
    }
    title = title.replace(/^[\s\p{P}\p{S}]+/u, "").trim();

    if (!title) return "";
    return title[0].toLocaleUpperCase() + title.slice(1);
  }

  function getPromptText(targetNode) {
    const candidates = [
      ...targetNode.querySelectorAll(
        ".query-text, [class*='query-text'], p, span, [class*='query']",
      ),
      targetNode,
    ];

    for (const candidate of candidates) {
      const text = cleanPromptText(getVisibleText(candidate));
      if (text) return text;
    }

    return "";
  }

  function isSavedTagRecord(value) {
    return Boolean(
      value &&
        typeof value === "object" &&
        typeof value.tag === "string" &&
        value.tag.trim() &&
        typeof value.title === "string",
    );
  }

  function loadSavedTags() {
    chrome.storage.local.get(null, (items) => {
      if (chrome.runtime.lastError) {
        console.error(
          "Gemini Chat Navigator could not load chat tags:",
          chrome.runtime.lastError.message,
        );
        return;
      }

      savedTagsByHref.clear();
      for (const [href, value] of Object.entries(items)) {
        if (
          isSavedTagRecord(value) &&
          href.startsWith("https://gemini.google.com/")
        ) {
          savedTagsByHref.set(href, value);
        }
      }
      renderTagGroups();
      updateTagButtons();
    });
  }

  function renderTagGroups() {
    if (!tagGroups) return;
    tagGroups.replaceChildren();

    const groups = new Map();
    for (const [href, savedTag] of savedTagsByHref) {
      if (!groups.has(savedTag.tag)) groups.set(savedTag.tag, []);
      groups.get(savedTag.tag).push({ href, title: savedTag.title });
    }

    for (const [tag, chats] of [...groups.entries()].sort(([a], [b]) =>
      a.localeCompare(b),
    )) {
      const group = document.createElement("section");
      group.style.margin = "8px 0";

      const heading = document.createElement("strong");
      heading.textContent = tag;
      heading.style.display = "block";
      heading.style.padding = "4px 12px";
      heading.style.color = "var(--text-color)";
      group.append(heading);

      const list = document.createElement("ul");
      list.style.listStyle = "none";
      list.style.margin = "0";
      list.style.padding = "0";

      for (const chat of chats.sort((a, b) => a.title.localeCompare(b.title))) {
        const item = document.createElement("li");
        item.style.width = "100%";
        const link = document.createElement("a");
        link.href = chat.href;
        link.textContent = formatChatTitle(chat.title) || chat.href;
        link.style.display = "block";
        link.style.overflow = "hidden";
        link.style.width = "100%";
        link.style.boxSizing = "border-box";
        link.style.padding = "6px 8px";
        link.style.borderRadius = "10px";
        link.style.color = "var(--muted-color)";
        link.style.fontSize = "12px";
        link.style.textDecoration = "none";
        link.style.textOverflow = "ellipsis";
        link.style.whiteSpace = "nowrap";
        link.addEventListener("mouseenter", () => {
          link.style.background = "var(--tab-hover-bg)";
          link.style.color = "var(--text-color)";
        });
        link.addEventListener("mouseleave", () => {
          link.style.background = "transparent";
          link.style.color = "var(--muted-color)";
        });
        item.append(link);
        list.append(item);
      }

      group.append(list);
      tagGroups.append(group);
    }
  }

  function getChatHistoryLinks() {
    return [...document.querySelectorAll(CHAT_HISTORY_ITEM_SELECTOR)].filter((link) => {
      if (sidebar.contains(link)) return false;
      try {
        const url = new URL(link.href);
        return (
          url.origin === "https://gemini.google.com" &&
          /^\/app\/[^/]+/.test(url.pathname)
        );
      } catch {
        return false;
      }
    });
  }

  function getChatTitle(link) {
    return (
      getVisibleText(link).replace(/\s+/g, " ").trim() ||
      link.getAttribute("aria-label")?.trim() ||
      link.title.trim() ||
      link.href
    );
  }

  function updateTagButtons() {
    for (const link of getChatHistoryLinks()) {
      if (link.dataset.gcnTagButton === "true") continue;

      const button = document.createElement("button");
      button.type = "button";
      button.innerHTML =
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="opacity: 0.6; cursor: pointer; display: inline-block; vertical-align: middle;"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>';
      button.setAttribute("aria-label", `Tag chat: ${getChatTitle(link)}`);
      button.title = "Add or change chat tag";
      button.dataset.gcnTagButton = "true";
      button.style.marginInlineStart = "4px";
      button.style.padding = "0";
      button.style.border = "0";
      button.style.background = "transparent";
      button.style.cursor = "pointer";
      button.style.appearance = "none";
      button.style.lineHeight = "0";
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();

        const href = link.href;
        chrome.storage.local.get(href, (items) => {
          if (chrome.runtime.lastError) {
            console.error(
              "Gemini Chat Navigator could not load chat tag:",
              chrome.runtime.lastError.message,
            );
            return;
          }

          const existingTag = isSavedTagRecord(items[href])
            ? items[href].tag
            : "";
          const tag = window.prompt("Enter a tag for this chat:", existingTag);
          if (tag === null) return;

          if (!tag.trim()) {
            chrome.storage.local.remove(href, () => {
              if (chrome.runtime.lastError) {
                console.error(
                  "Gemini Chat Navigator could not remove chat tag:",
                  chrome.runtime.lastError.message,
                );
                return;
              }
              savedTagsByHref.delete(href);
              renderTagGroups();
            });
            return;
          }

          const savedTag = { tag: tag.trim(), title: getChatTitle(link) };
          chrome.storage.local.set({ [href]: savedTag }, () => {
            if (chrome.runtime.lastError) {
              console.error(
                "Gemini Chat Navigator could not save chat tag:",
                chrome.runtime.lastError.message,
              );
              return;
            }
            savedTagsByHref.set(href, savedTag);
            renderTagGroups();
          });
        });
      });

      link.dataset.gcnTagButton = "true";
      link.parentElement?.append(button);
    }
  }

  function extractKeywords(text) {
    const stopWords = new Set([
      "about", "after", "again", "also", "and", "are", "because", "been",
      "before", "being", "but", "can", "could", "did", "does", "for", "from",
      "had", "has", "have", "her", "here", "him", "his", "how", "into", "its",
      "just", "like", "more", "most", "not", "our", "out", "please", "should",
      "some", "than", "that", "the", "their", "them", "then", "there", "these",
      "they", "this", "those", "through", "too", "under", "very", "was", "were",
      "what", "when", "where", "which", "while", "who", "will", "with", "would",
      "you", "your",
    ]);
    const frequencies = new Map();
    const words = text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu) ?? [];

    for (const word of words) {
      if (word.length < 3 || stopWords.has(word)) continue;
      frequencies.set(word, (frequencies.get(word) ?? 0) + 1);
    }

    return [...frequencies.entries()]
      .sort(([wordA, countA], [wordB, countB]) =>
        countB - countA || wordB.length - wordA.length || wordA.localeCompare(wordB),
      )
      .slice(0, 3)
      .map(([word]) => word)
      .join(", ") || "No keywords found";
  }

  async function summarizeWithLocalAI(text) {
    const fallback = () => extractKeywords(text);

    try {
      const { geminiApiKey } = await new Promise((resolve, reject) => {
        chrome.storage.local.get({ geminiApiKey: "" }, (settings) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
            return;
          }
          resolve(settings);
        });
      });

      if (typeof geminiApiKey !== "string" || !geminiApiKey.trim()) {
        return fallback();
      }

      const result = await new Promise((resolve, reject) => {
        chrome.runtime.sendMessage(
          {
            type: "gcn-gemini-summary",
            apiKey: geminiApiKey,
            text,
          },
          (response) => {
            if (chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message));
              return;
            }
            resolve(response);
          },
        );
      });

      if (result?.error) {
        console.warn(
          "Gemini Chat Navigator could not summarize with Gemini; using local keywords:",
          result.error,
        );
        return fallback();
      }
      if (typeof result?.summary === "string" && result.summary.trim()) {
        return result.summary.trim();
      }

      console.warn(
        "Gemini Chat Navigator received no summary; using local keywords.",
      );
      return fallback();
    } catch (error) {
      console.error("Gemini API Error:", error);
      console.warn(
        "Gemini Chat Navigator could not summarize with Gemini; using local keywords:",
        error,
      );
      return fallback();
    }
  }

  function getResponseText(response) {
    const content =
      response.querySelector(PREVIEW_TEXT_SELECTOR) ?? response;
    return content.innerText.trim().replace(/\s+/g, " ");
  }

  function occursAfter(node, reference) {
    return Boolean(
      reference.compareDocumentPosition(node) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    );
  }

  function findResponseForPrompt(prompt, prompts, responses) {
    const nextPrompt = prompts.find((candidate) =>
      occursAfter(candidate, prompt),
    );

    return (
      responses.find((response) => {
        if (!occursAfter(response, prompt)) return false;
        return !nextPrompt || !occursAfter(response, nextPrompt);
      }) ?? null
    );
  }

  function getPrompts() {
    return [...document.querySelectorAll(PROMPT_SELECTOR)].filter(
      (prompt) => !sidebar.contains(prompt),
    );
  }

  function setActiveTab(prompt) {
    for (const [candidate, tab] of tabsByPrompt) {
      const isActive = candidate === prompt;
      tab.classList.toggle("active", isActive);
      tab.setAttribute("aria-current", isActive ? "location" : "false");
    }
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function positionPreview() {
    positionFrame = 0;
    if (!activeTab || preview.hidden) return;

    const viewportPadding = 8;
    const previewRect = preview.getBoundingClientRect();
    const tabRect = activeTab.getBoundingClientRect();
    const x = pointerPosition?.x ?? tabRect.left;
    const y = pointerPosition?.y ?? tabRect.top;
    const gap = 14;
    let left = x + gap;

    if (left + previewRect.width > window.innerWidth - viewportPadding) {
      left = x - previewRect.width - gap;
    }

    preview.style.left = `${clamp(
      left,
      viewportPadding,
      window.innerWidth - previewRect.width - viewportPadding,
    )}px`;
    preview.style.top = `${clamp(
      y + 12,
      viewportPadding,
      window.innerHeight - previewRect.height - viewportPadding,
    )}px`;
  }

  function schedulePreviewPosition() {
    if (!positionFrame) {
      positionFrame = window.requestAnimationFrame(positionPreview);
    }
  }

  function updatePreview(prompt) {
    if (activeTab !== tabsByPrompt.get(prompt)) return;

    const response = responsesByPrompt.get(prompt);
    const text = response ? getResponseText(response) : "";
    previewText.textContent = text || "Waiting for Gemini’s response…";
    schedulePreviewPosition();
  }

  function showPreview(tab, prompt) {
    activeTab = tab;
    pointerPosition = null;
    preview.hidden = false;
    preview.setAttribute("aria-hidden", "false");
    updatePreview(prompt);
  }

  function hidePreview() {
    activeTab = null;
    pointerPosition = null;
    preview.hidden = true;
    preview.setAttribute("aria-hidden", "true");
  }

  function createTab(prompt, index) {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "gcn-tab gemini-nav-tab";
    tab.setAttribute("aria-controls", PREVIEW_ID);
    tab.textContent =
      formatChatTitle(getPromptText(prompt)) || `Prompt ${index + 1}`;

    tab.addEventListener("click", () => {
      prompt.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    tab.addEventListener("mouseenter", () => {
      isPointerOverTab = true;
      showPreview(tab, prompt);
    });

    tab.addEventListener("mouseleave", () => {
      isPointerOverTab = false;
      if (document.activeElement !== tab) hidePreview();
    });

    tab.addEventListener("mousemove", (event) => {
      pointerPosition = { x: event.clientX, y: event.clientY };
      schedulePreviewPosition();
    });

    tab.addEventListener("focus", () => showPreview(tab, prompt));
    tab.addEventListener("blur", () => {
      if (!isPointerOverTab) hidePreview();
    });

    return tab;
  }

  function createSidebar() {
    sidebar = document.createElement("aside");
    sidebar.id = SIDEBAR_ID;
    sidebar.className = "gcn-sidebar";
    sidebar.setAttribute("aria-label", "Chat prompts");

    resizeHandle = document.createElement("div");
    resizeHandle.id = "gcn-resizer";
    resizeHandle.setAttribute("role", "separator");
    resizeHandle.setAttribute("aria-label", "Resize chat navigator");
    resizeHandle.setAttribute("aria-orientation", "vertical");
    resizeHandle.addEventListener("mousedown", startResize);
    sidebar.append(resizeHandle);

    const header = document.createElement("div");
    header.className = "gcn-sidebar-header";

    const title = document.createElement("span");
    title.className = "gcn-sidebar-title";
    title.textContent = "In this chat";

    collapseToggle = document.createElement("button");
    collapseToggle.type = "button";
    collapseToggle.className = "gcn-toggle gcn-drawer-toggle";
    collapseToggle.setAttribute("aria-label", "Collapse chat navigator");
    collapseToggle.setAttribute("aria-expanded", "true");
    const toggleIcon = document.createElement("span");
    toggleIcon.className = "gcn-toggle-icon";
    toggleIcon.setAttribute("aria-hidden", "true");
    toggleIcon.textContent = "›";
    collapseToggle.append(toggleIcon);
    collapseToggle.addEventListener("click", () => {
      setCollapsed(!sidebar.classList.contains(COLLAPSED_CLASS));
    });

    header.append(title);
    tabList = document.createElement("nav");
    tabList.className = "gcn-tab-list";
    tabList.setAttribute("aria-label", "Prompts in this conversation");
    const tagSection = document.createElement("section");
    tagSection.className = "gcn-tag-section";
    tagSection.style.display = "flex";
    tagSection.style.minHeight = "100px";
    tagSection.style.maxHeight = "38%";
    tagSection.style.flexDirection = "column";
    tagSection.style.flex = "0 1 38%";
    tagSection.style.overflow = "hidden";
    tagSection.style.borderTop = "1px solid var(--border-color)";

    const tagHeading = document.createElement("strong");
    tagHeading.textContent = "Grouped by Tag";
    tagHeading.style.flex = "0 0 auto";
    tagHeading.style.padding = "12px 12px 4px";
    tagHeading.style.color = "var(--text-color)";
    tagHeading.style.fontSize = "13px";

    tagGroups = document.createElement("div");
    tagGroups.className = "gcn-tag-groups";
    tagGroups.style.minHeight = "0";
    tagGroups.style.overflowY = "auto";
    tagSection.append(tagHeading, tagGroups);
    sidebar.append(header, tabList, tagSection, collapseToggle);

    preview = document.createElement("div");
    preview.id = PREVIEW_ID;
    preview.className = "gcn-preview";
    preview.hidden = true;
    preview.setAttribute("role", "tooltip");
    preview.setAttribute("aria-hidden", "true");

    const previewHeading = document.createElement("div");
    previewHeading.className = "gcn-preview-heading";
    previewHeading.textContent = "Gemini’s response";
    previewText = document.createElement("div");
    previewText.className = "gcn-preview-text";
    preview.append(previewHeading, previewText);

    document.body.append(sidebar, preview);
    document.body.classList.add(EXPANDED_CLASS);
  }

  function setCollapsed(collapsed) {
    sidebar.classList.toggle(COLLAPSED_CLASS, collapsed);
    document.body.classList.toggle(COLLAPSED_CLASS, collapsed);
    document.body.classList.toggle(EXPANDED_CLASS, !collapsed);
    updatePageLayout();
    collapseToggle.setAttribute("aria-expanded", String(!collapsed));
    collapseToggle.setAttribute(
      "aria-label",
      collapsed ? "Expand chat navigator" : "Collapse chat navigator",
    );
    tabList.inert = collapsed;
    tabList.setAttribute("aria-hidden", String(collapsed));

    if (collapsed) {
      hidePreview();
      collapseToggle.focus({ preventScroll: true });
    } else {
      collapseToggle.focus({ preventScroll: true });
    }
  }

  function refresh() {
    scheduledRefresh = false;
    const prompts = getPrompts();
    const responses = [...document.querySelectorAll(RESPONSE_SELECTOR)].filter(
      (response) => !sidebar.contains(response),
    );
    const promptSet = new Set(prompts);
    const targetsToObserve = new Map();
    let addedTab = false;

    for (const [prompt, tab] of tabsByPrompt) {
      if (!promptSet.has(prompt)) {
        tab.remove();
        tabsByPrompt.delete(prompt);
        responsesByPrompt.delete(prompt);
        if (activeTab === tab) hidePreview();
      }
    }

    prompts.forEach((prompt, index) => {
      let tab = tabsByPrompt.get(prompt);
      if (!tab) {
        tab = createTab(prompt, index);
        tabsByPrompt.set(prompt, tab);
        addedTab = true;
      }

      const promptText = getPromptText(prompt);
      tab.textContent = formatChatTitle(promptText) || `Prompt ${index + 1}`;
      tabList.append(tab);

      const response = findResponseForPrompt(prompt, prompts, responses);
      responsesByPrompt.set(prompt, response);
      targetsToObserve.set(prompt, prompt);
      if (response) targetsToObserve.set(response, prompt);
      updatePreview(prompt);
    });

    for (const target of observedTargets.keys()) {
      if (!targetsToObserve.has(target)) {
        scrollObserver.unobserve(target);
        observedTargets.delete(target);
      }
    }

    for (const [target, prompt] of targetsToObserve) {
      if (!observedTargets.has(target)) scrollObserver.observe(target);
      observedTargets.set(target, prompt);
    }

    if (addedTab && prompts.length) {
      const lastTab = tabsByPrompt.get(prompts[prompts.length - 1]);
      if (lastTab && lastTab.parentElement === tabList) {
        tabList.scrollTo({ top: tabList.scrollHeight, behavior: "smooth" });
      }
    }
  }

  function scheduleRefresh() {
    if (scheduledRefresh) return;
    scheduledRefresh = true;
    window.requestAnimationFrame(refresh);
  }

  function isInsideSidebar(node) {
    const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    return Boolean(element && (sidebar.contains(element) || preview.contains(element)));
  }

  function start() {
    if (document.getElementById(SIDEBAR_ID)) return;
    createSidebar();
    listenForThemeChanges();
    loadSavedTags();
    updateTagButtons();
    refresh();
    loadSavedSettings();
    window.addEventListener("resize", () => applySidebarWidth(sidebarWidth));

    const mutationObserver = new MutationObserver((mutations) => {
      updateTagButtons();
      if (mutations.some((mutation) => !isInsideSidebar(mutation.target))) {
        scheduleRefresh();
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
