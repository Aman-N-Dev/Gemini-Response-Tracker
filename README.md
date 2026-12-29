# Gemini Chat Navigator

[![Install on Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Install-4285F4?logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/nkkilbnoeanihkghnpngfligfpnangad)

A Chrome Manifest V3 extension that adds a resizable navigation sidebar to
Gemini chats. It helps navigate long conversations and organize chat history
with locally stored tags.

👉 **[Install Gemini Chat Navigator from the Chrome Web Store](https://chromewebstore.google.com/detail/nkkilbnoeanihkghnpngfligfpnangad)**

![Gemini Chat Navigator logo](assets/logo.png)

## Screenshots

### Prompt Navigation & Response Preview (Dark Mode)
![Prompt navigation sidebar with hover response preview in dark mode](docs/screenshot-dark-preview.jpg)

### Chat Tagging & Grouped Sidebar (Light Mode)
![Tag picker menu and grouped chats in light mode](docs/screenshot-tagging.jpg)

### Theme Switching (Auto / Light / Dark)
| Dark Sidebar & Theme Popup | Light Sidebar |
| :---: | :---: |
| ![Theme selector popup with dark sidebar](docs/screenshot-theme-popup.jpg) | ![Light mode sidebar with grouped tags](docs/screenshot-light-mode.jpg) |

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

## Install

Install directly from the **[Chrome Web Store](https://chromewebstore.google.com/detail/nkkilbnoeanihkghnpngfligfpnangad)**, then open or refresh `https://gemini.google.com/`.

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
  is stored locally in this browser and keyed by each chat's URL.
- Chat titles and tags are strictly local and never sent to any external service.

## Project files

- `manifest.json` — extension metadata, permissions, and script registration.
- `src/state.js` — shared configuration constants and extension state.
- `src/text.js` — prompt/response text extraction and title formatting.
- `src/theme.js` — theme detection, application, and storage/message listeners.
- `src/layout.js` — sidebar width, drag-to-resize, responsive layout, and collapse toggle.
- `src/preview.js` — prompt-to-response matching and hover preview tooltip.
- `src/tags.js` — chat history tag buttons, tag picker menu, and grouped tag list.
- `src/content.js` — sidebar DOM setup, scroll spy, and DOM mutation observer entry point.
- `styles.css` — injected sidebar, tag button, and preview styles.
- `popup.html` and `popup.js` — theme selection popup.
- `assets/` — extension icons and the project logo.
- `docs/` — screenshots for the README.
