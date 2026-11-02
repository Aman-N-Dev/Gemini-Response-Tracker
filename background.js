const GEMINI_API_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "gcn-gemini-summary") return false;

  const { apiKey, text } = message;
  if (typeof apiKey !== "string" || !apiKey.trim()) {
    sendResponse({ error: "No Gemini API key was provided." });
    return false;
  }
  if (typeof text !== "string" || !text.trim()) {
    sendResponse({ error: "There is no text to summarize." });
    return false;
  }

  (async () => {
    try {
      const response = await fetch(GEMINI_API_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey.trim(),
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: "Summarize this in 3 to 4 keywords: " + text }] }],
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data.error?.message || `Gemini API request failed (${response.status}).`,
        );
      }

      const summary = data.candidates[0].content.parts[0].text;
      if (!summary) {
        throw new Error("Gemini returned an empty summary.");
      }
      sendResponse({ summary });
    } catch (error) {
      console.error("Gemini API Error:", error);
      sendResponse({
        error: error instanceof Error ? error.message : "Gemini API request failed.",
      });
    }
  })();

  return true;
});
