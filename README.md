# Gemini Chat Navigator

A Chrome Manifest V3 extension that adds a resizable navigation sidebar to
Gemini chats. It helps navigate long conversations and organize chat history
with locally stored tags.

![Gemini Chat Navigator logo](assets/logo.png)

## Features

- Lists prompts from the current conversation and scrolls to a prompt when
  selected.
- Previews Gemini responses when focusing or hovering over a prompt.
- Supports auto, light, and dark themes, plus a resizable, collapsible sidebar.
- Adds a tag button to chat links in Gemini's history sidebar.
- Groups tagged chats in the custom sidebar. Select a tag button again to
  change a tag; submit an empty value to remove it.
- Cleans up prompt and chat titles for the sidebar, with CSS ellipsis when a
  title does not fit.
- Stores tags, theme preferences, and sidebar width in `chrome.storage.local`.

## Install for development

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode**.
4. Choose **Load unpacked** and select this project folder.
5. Open or reload a page at `https://gemini.google.com/`.

After changing extension files, reload the extension from `chrome://extensions`
and refresh the Gemini tab.

## Local data and permissions

- The `storage` permission is used for tags and extension preferences. Tag data
  is stored in this browser and keyed by each chat's URL.
- Chat titles and tags are not sent to an external service by the tagging
  feature.
- The source code includes API-related code and snippets for a Gemini
  summarizing feature, including an API-key field and a summary request
  handler. **This feature currently does not work and is not available in the
  extension UI.** The API-related code is present in the source only; do not
  expect summaries to be generated.
- The manifest currently grants access to the Gemini API host for this
  non-working summary code.

## Project files

- `manifest.json` — extension metadata, permissions, and script registration.
- `content.js` — chat navigation, tagging, and grouped sidebar behavior.
- `styles.css` — injected sidebar and preview styles.
- `popup.html` and `popup.js` — theme and API-key settings popup.
- `background.js` — extension service worker and Gemini summary request
  handler.
- `assets/` — extension icons and the project logo.
