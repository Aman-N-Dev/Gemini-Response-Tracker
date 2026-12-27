(() => {
  const { state, clamp } = window.GCN;

  function occursAfter(node, reference) {
    return Boolean(
      reference.compareDocumentPosition(node) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    );
  }

  function findResponseForPrompt(prompt, nextPromptOrPrompts, responses) {
    const nextPrompt = Array.isArray(nextPromptOrPrompts)
      ? nextPromptOrPrompts.find((candidate) => occursAfter(candidate, prompt))
      : nextPromptOrPrompts;

    return (
      responses.find((response) => {
        if (!occursAfter(response, prompt)) return false;
        return !nextPrompt || !occursAfter(response, nextPrompt);
      }) ?? null
    );
  }

  function positionPreview() {
    state.positionFrame = 0;
    if (!state.activeTab || state.preview.hidden) return;

    const viewportPadding = 8;
    const previewRect = state.preview.getBoundingClientRect();
    const tabRect = state.activeTab.getBoundingClientRect();
    const x = state.pointerPosition?.x ?? tabRect.left;
    const y = state.pointerPosition?.y ?? tabRect.top;
    const gap = 14;
    let left = x + gap;

    if (left + previewRect.width > window.innerWidth - viewportPadding) {
      left = x - previewRect.width - gap;
    }

    state.preview.style.left = `${clamp(
      left,
      viewportPadding,
      window.innerWidth - previewRect.width - viewportPadding,
    )}px`;
    state.preview.style.top = `${clamp(
      y + 12,
      viewportPadding,
      window.innerHeight - previewRect.height - viewportPadding,
    )}px`;
  }

  function schedulePreviewPosition() {
    if (!state.positionFrame) {
      state.positionFrame = window.requestAnimationFrame(positionPreview);
    }
  }

  function updatePreview(prompt) {
    if (state.activeTab !== state.tabsByPrompt.get(prompt)) return;

    const response = state.responsesByPrompt.get(prompt);
    const text = response ? window.GCN.text.getResponseText(response) : "";
    state.previewText.textContent = text || "Waiting for Gemini’s response…";
    schedulePreviewPosition();
  }

  function showPreview(tab, prompt) {
    state.activeTab = tab;
    state.pointerPosition = null;
    state.preview.hidden = false;
    state.preview.setAttribute("aria-hidden", "false");
    updatePreview(prompt);
  }

  function hidePreview() {
    state.activeTab = null;
    state.pointerPosition = null;
    state.preview.hidden = true;
    state.preview.setAttribute("aria-hidden", "true");
  }

  window.GCN.preview = {
    occursAfter,
    findResponseForPrompt,
    schedulePreviewPosition,
    updatePreview,
    showPreview,
    hidePreview,
  };
})();
