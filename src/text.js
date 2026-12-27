(() => {
  const { config } = window.GCN;

  const FILLER_PHRASES = [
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

  const FILLER_PATTERN = new RegExp(
    `^(?:${FILLER_PHRASES
      .map((phrase) =>
        phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"),
      )
      .join("|")})(?=\\s|[,:;.!?]|$)\\s*`,
    "i",
  );
  const AND_OR_PATTERN = /^(?:and|or)\b[\s\p{P}\p{S}]*/iu;
  const LEADING_PUNCT_PATTERN = /^[\s\p{P}\p{S}]+/u;

  function getVisibleText(node, options = {}) {
    if (!node) return "";
    if (node.nodeType === Node.TEXT_NODE) {
      return node.nodeValue ?? "";
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return "";

    const { allowRoleButton = false } = options;
    const element = node;
    const className =
      typeof element.className === "string"
        ? element.className
        : (element.getAttribute("class") ?? "");
    const ignoredSelector = allowRoleButton
      ? "script, style, button, svg, mat-icon"
      : "script, style, button, [role='button'], svg, mat-icon";

    if (
      element.hidden ||
      element.hasAttribute("inert") ||
      element.getAttribute("aria-hidden") === "true" ||
      /(?:sr-only|screen-reader|visually-hidden|visuallyhidden)/i.test(className) ||
      element.matches(ignoredSelector)
    ) {
      return "";
    }

    let text = "";
    for (const child of element.childNodes) {
      text += getVisibleText(child, options);
    }
    return text;
  }

  function cleanPromptText(text) {
    return text
      .replace(/^You said\s+/i, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function formatChatTitle(rawText) {
    const originalText = String(rawText ?? "").replace(/\s+/g, " ").trim();
    let title = originalText;

    while (FILLER_PATTERN.test(title)) {
      title = title.replace(FILLER_PATTERN, "");
    }

    title = title.replace(LEADING_PUNCT_PATTERN, "");
    while (AND_OR_PATTERN.test(title)) {
      title = title.replace(AND_OR_PATTERN, "");
    }
    title = title.replace(LEADING_PUNCT_PATTERN, "").trim();

    if (title === "") {
      if (!originalText) return "";
      return originalText[0].toLocaleUpperCase() + originalText.slice(1);
    }

    return title[0].toLocaleUpperCase() + title.slice(1);
  }

  function getPromptText(targetNode) {
    const promptOptions = { allowRoleButton: true };
    const preferredCandidates = [
      ...targetNode.querySelectorAll(
        ".query-text, [class*='query-text'], [class*='user-query-bubble']",
      ),
    ];

    for (const candidate of preferredCandidates) {
      const text = cleanPromptText(getVisibleText(candidate, promptOptions));
      if (text) return text;
    }

    const fallbackCandidates = [
      ...targetNode.querySelectorAll("p, span, [class*='query']"),
      targetNode,
    ];

    for (const candidate of fallbackCandidates) {
      const text = cleanPromptText(getVisibleText(candidate, promptOptions));
      if (text) return text;
    }

    const queryElement = targetNode.querySelector(
      ".query-text, [class*='query-text']",
    );
    if (queryElement) {
      const text = cleanPromptText(queryElement.innerText || "");
      if (text) return text;
    }

    const clone = targetNode.cloneNode(true);
    for (const ignored of clone.querySelectorAll(
      "button, script, style, svg, mat-icon, .sr-only, [class*='visually-hidden'], [class*='visuallyhidden']",
    )) {
      ignored.remove();
    }
    return cleanPromptText(clone.textContent || "");
  }

  function getResponseText(response) {
    const content =
      response.querySelector(config.PREVIEW_TEXT_SELECTOR) ?? response;
    return content.innerText.trim().replace(/\s+/g, " ");
  }

  window.GCN.text = {
    getVisibleText,
    cleanPromptText,
    formatChatTitle,
    getPromptText,
    getResponseText,
  };
})();
