# Privacy Policy — Gemini Chat Navigator

**Last updated:** December 27, 2026

Gemini Chat Navigator is designed with privacy first. The extension operates entirely locally in your browser and **does not collect, transmit, sell, or share any user data with any external servers or third parties**.

## 1. Data Accessed on Gemini
When you visit `https://gemini.google.com/*`, the extension reads elements from the active page's DOM solely to provide its features:
- **Conversation prompts and responses** — read in-memory to build the "In this chat" navigation sidebar and show hover response previews. This content is never stored or transmitted.
- **Chat history links and titles** — read so the extension can attach inline tag buttons and let you organize chats by tag.

## 2. Data Stored Locally
The extension uses Chrome's `chrome.storage.local` API to save the following preferences and user-created data **exclusively on your local device**:
- **Theme preference** (`auto`, `light`, or `dark`)
- **Sidebar width** (in pixels)
- **Chat tags** (the tag name, chat title, and Gemini chat URL for chats you explicitly choose to tag)

None of this data leaves your browser.

## 3. Permissions Used
- **`storage`** — used only to persist your theme preference, sidebar width, and chat tags locally in `chrome.storage.local`.
- **Host access (`https://gemini.google.com/*`)** — used only to inject the sidebar UI and navigation features into Google Gemini. The extension does not access any other websites.

## 4. Third-Party Services & Analytics
Gemini Chat Navigator does **not** use analytics, tracking scripts, telemetry, advertising, or remote code.

## 5. Deleting Your Data
Because all data is stored locally in your browser, you can delete it at any time by:
- Removing individual tags via the tag menu in Gemini's sidebar, or
- Uninstalling the extension from `chrome://extensions` (which clears its `chrome.storage.local` data automatically).

## 6. Contact
If you have questions or privacy concerns, please open an issue on GitHub:
https://github.com/Aman-N-Dev/Gemini-Response-Tracker/issues
