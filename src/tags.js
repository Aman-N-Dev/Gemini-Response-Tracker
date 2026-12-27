(() => {
  const { config, state } = window.GCN;
  let activeOutsideClickListener = null;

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

      state.savedTagsByHref.clear();
      for (const [href, value] of Object.entries(items)) {
        if (
          isSavedTagRecord(value) &&
          href.startsWith("https://gemini.google.com/")
        ) {
          state.savedTagsByHref.set(href, value);
        }
      }
      renderTagGroups();
      updateTagButtons();
    });
  }

  function renderTagGroups() {
    if (!state.tagGroups) return;
    state.tagGroups.replaceChildren();

    const groups = new Map();
    for (const [href, savedTag] of state.savedTagsByHref) {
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
        link.textContent = window.GCN.text.formatChatTitle(chat.title) || chat.href;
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
      state.tagGroups.append(group);
    }
  }

  function getChatHistoryLinks() {
    return [...document.querySelectorAll(config.CHAT_HISTORY_ITEM_SELECTOR)].filter(
      (link) => {
        if (state.sidebar.contains(link)) return false;
        try {
          const url = new URL(link.href);
          return (
            url.origin === "https://gemini.google.com" &&
            /^\/app\/[^/]+/.test(url.pathname)
          );
        } catch {
          return false;
        }
      },
    );
  }

  function getChatTitle(link) {
    return (
      window.GCN.text.getVisibleText(link).replace(/\s+/g, " ").trim() ||
      link.getAttribute("aria-label")?.trim() ||
      link.title.trim() ||
      link.href
    );
  }

  function getUniqueTags() {
    return new Promise((resolve) => {
      chrome.storage.local.get(null, (items) => {
        if (chrome.runtime.lastError) {
          console.error(
            "Gemini Chat Navigator could not load tags:",
            chrome.runtime.lastError.message,
          );
          resolve([]);
          return;
        }

        const tags = new Set();
        for (const [key, value] of Object.entries(items)) {
          if (
            isSavedTagRecord(value) &&
            key.startsWith("https://gemini.google.com/")
          ) {
            tags.add(value.tag.trim());
          }
        }
        resolve([...tags].sort((a, b) => a.localeCompare(b)));
      });
    });
  }

  function closeTagMenu() {
    const existingMenu = document.getElementById(config.TAG_MENU_ID);
    if (existingMenu) {
      existingMenu.remove();
    }
    if (activeOutsideClickListener) {
      document.removeEventListener("pointerdown", activeOutsideClickListener);
      document.removeEventListener("click", activeOutsideClickListener);
      activeOutsideClickListener = null;
    }
  }

  async function openTagMenu(link, pageX, pageY) {
    closeTagMenu();

    const href = link.href;
    const items = await new Promise((resolve) => {
      chrome.storage.local.get(href, resolve);
    });
    const currentRecord = isSavedTagRecord(items?.[href])
      ? items[href]
      : state.savedTagsByHref.get(href);
    const currentTag = isSavedTagRecord(currentRecord) ? currentRecord.tag : "";
    const uniqueTags = await getUniqueTags();

    const menu = document.createElement("div");
    menu.id = config.TAG_MENU_ID;
    menu.setAttribute("role", "dialog");
    menu.setAttribute("aria-label", "Tag selection menu");

    Object.assign(menu.style, {
      position: "absolute",
      zIndex: "2147483647",
      width: "220px",
      padding: "10px",
      borderRadius: "8px",
      background: "var(--gemini-surface-color, var(--sidebar-bg, #1e1f20))",
      color: "var(--text-color, #e3e3e3)",
      border: "1px solid var(--border-color, rgba(255, 255, 255, 0.14))",
      boxShadow: "0 8px 24px rgba(0, 0, 0, 0.38)",
      fontFamily: '"Google Sans", Inter, system-ui, sans-serif',
      fontSize: "13px",
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      gap: "8px",
      userSelect: "none",
    });

    const assignTag = (tagToSave) => {
      const cleanTag = tagToSave.trim();
      if (!cleanTag) return;
      const savedTag = { tag: cleanTag, title: getChatTitle(link) };
      chrome.storage.local.set({ [href]: savedTag }, () => {
        if (chrome.runtime.lastError) {
          console.error(
            "Gemini Chat Navigator could not save chat tag:",
            chrome.runtime.lastError.message,
          );
          return;
        }
        state.savedTagsByHref.set(href, savedTag);
        closeTagMenu();
        renderTagGroups();
      });
    };

    const removeTag = () => {
      chrome.storage.local.remove(href, () => {
        if (chrome.runtime.lastError) {
          console.error(
            "Gemini Chat Navigator could not remove chat tag:",
            chrome.runtime.lastError.message,
          );
          return;
        }
        state.savedTagsByHref.delete(href);
        closeTagMenu();
        renderTagGroups();
      });
    };

    // Top: Text input for creating a new tag
    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "Create new tag...";
    input.setAttribute("aria-label", "Create new tag");
    Object.assign(input.style, {
      boxSizing: "border-box",
      width: "100%",
      padding: "7px 10px",
      borderRadius: "6px",
      border: "1px solid var(--border-color, rgba(255, 255, 255, 0.2))",
      background: "var(--tab-bg, #282a2c)",
      color: "var(--text-color, #e3e3e3)",
      font: "inherit",
      fontSize: "13px",
      outline: "none",
    });

    input.addEventListener("focus", () => {
      input.style.borderColor = "var(--gcn-accent, #a8c7fa)";
    });
    input.addEventListener("blur", () => {
      input.style.borderColor = "var(--border-color, rgba(255, 255, 255, 0.2))";
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        assignTag(input.value);
      } else if (e.key === "Escape") {
        closeTagMenu();
      }
    });

    menu.append(input);

    // Middle: Scrollable list of existing tags
    const listContainer = document.createElement("div");
    Object.assign(listContainer.style, {
      maxHeight: "150px",
      overflowY: "auto",
      display: "flex",
      flexDirection: "column",
      gap: "2px",
      margin: "0 -2px",
      padding: "0 2px",
    });

    if (uniqueTags.length > 0) {
      for (const tag of uniqueTags) {
        const item = document.createElement("div");
        item.textContent = tag;
        item.title = `Assign "${tag}"`;
        const isCurrent = tag.toLowerCase() === currentTag.toLowerCase();

        Object.assign(item.style, {
          padding: "6px 8px",
          borderRadius: "6px",
          cursor: "pointer",
          fontSize: "12px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          color: isCurrent
            ? "var(--gcn-accent, #a8c7fa)"
            : "var(--text-color, #e3e3e3)",
          fontWeight: isCurrent ? "600" : "400",
          background: "transparent",
          transition: "background-color 150ms ease",
        });

        if (isCurrent) {
          const check = document.createElement("span");
          check.textContent = "✓";
          check.style.fontSize = "11px";
          check.style.opacity = "0.85";
          item.append(check);
        }

        item.addEventListener("mouseenter", () => {
          item.style.background =
            "var(--tab-hover-bg, rgba(255, 255, 255, 0.08))";
        });
        item.addEventListener("mouseleave", () => {
          item.style.background = "transparent";
        });

        item.addEventListener("click", (e) => {
          e.stopPropagation();
          assignTag(tag);
        });

        listContainer.append(item);
      }
    } else {
      const emptyMsg = document.createElement("div");
      emptyMsg.textContent = "No existing tags";
      Object.assign(emptyMsg.style, {
        padding: "8px 4px",
        fontSize: "11px",
        color: "var(--muted-color, #a7a9ad)",
        fontStyle: "italic",
        textAlign: "center",
      });
      listContainer.append(emptyMsg);
    }

    menu.append(listContainer);

    // Bottom: Remove tag option if current chat has a tag
    if (currentTag) {
      const removeButton = document.createElement("div");
      removeButton.textContent = "🗑️ Remove Tag";
      Object.assign(removeButton.style, {
        padding: "6px 8px",
        borderRadius: "6px",
        cursor: "pointer",
        fontSize: "12px",
        color: "#f87171",
        borderTop: "1px solid var(--border-color, rgba(255, 255, 255, 0.1))",
        marginTop: "2px",
        paddingTop: "8px",
        display: "flex",
        alignItems: "center",
        gap: "6px",
        transition: "background-color 150ms ease",
      });

      removeButton.addEventListener("mouseenter", () => {
        removeButton.style.background = "rgba(248, 113, 113, 0.12)";
      });
      removeButton.addEventListener("mouseleave", () => {
        removeButton.style.background = "transparent";
      });

      removeButton.addEventListener("click", (e) => {
        e.stopPropagation();
        removeTag();
      });

      menu.append(removeButton);
    }

    menu.addEventListener("click", (e) => {
      e.stopPropagation();
    });

    document.body.append(menu);

    // Position menu near cursor with viewport bounds checks
    const menuWidth = 220;
    const menuHeight = menu.offsetHeight || 180;
    let left = pageX + 6;
    let top = pageY + 6;

    if (left + menuWidth > window.innerWidth - 12) {
      left = Math.max(12, pageX - menuWidth - 6);
    }
    if (top + menuHeight > window.innerHeight + window.scrollY - 12) {
      top = Math.max(12, pageY - menuHeight - 6);
    }

    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;

    requestAnimationFrame(() => {
      input.focus();
    });

    // Close on click outside
    activeOutsideClickListener = (e) => {
      if (!menu.contains(e.target)) {
        closeTagMenu();
      }
    };
    setTimeout(() => {
      document.addEventListener("pointerdown", activeOutsideClickListener);
      document.addEventListener("click", activeOutsideClickListener);
    }, 0);
  }

  function updateTagButtons() {
    for (const link of getChatHistoryLinks()) {
      // Check for the actual button (not just a flag) so it is re-added if
      // Gemini re-renders the link's contents.
      if (link.querySelector(":scope > .gcn-tag-button")) continue;

      const button = document.createElement("button");
      button.type = "button";
      button.className = "gcn-tag-button";
      button.innerHTML =
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="opacity: 0.65; cursor: pointer; display: inline-block; vertical-align: middle; transition: opacity 0.2s;" onmouseover="this.style.opacity=\'1\'" onmouseout="this.style.opacity=\'0.65\'"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path><line x1="12" y1="11" x2="12" y2="17"></line><line x1="9" y1="14" x2="15" y2="14"></line></svg>';
      button.setAttribute("aria-label", `Tag chat: ${getChatTitle(link)}`);
      button.title = "Add or change chat tag";
      button.dataset.gcnTagButton = "true";
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        openTagMenu(link, event.pageX, event.pageY);
      });

      link.dataset.gcnTagButton = "true";
      // Place the button inside the link so it sits on the same line as the
      // chat name. The click handler above prevents navigation.
      link.classList.add("gcn-tag-host");
      link.append(button);
    }
  }

  window.GCN.tags = {
    isSavedTagRecord,
    loadSavedTags,
    renderTagGroups,
    updateTagButtons,
  };
})();
