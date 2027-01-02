<p align="center">
  <img src="assets/card-icon.svg" width="88" alt="">
</p>

<h1 align="center">DSH Workspace Explorer</h1>

<p align="center">Browse files, preview documents and quote passages in DeepSeek Harness.</p>

<p align="center">
  <a href="https://github.com/tm5452/dsh-workspace-explorer/releases/latest"><img src="https://img.shields.io/npm/v/dsh-workspace-explorer/latest?label=stable&amp;color=16845B" alt="Stable"></a>&nbsp;<a href="https://github.com/tm5452/dsh-workspace-explorer/releases"><img src="https://img.shields.io/npm/v/dsh-workspace-explorer/beta?label=beta&amp;color=8854C4" alt="Beta"></a>&emsp;<a href="https://www.npmjs.com/package/dsh-workspace-explorer"><img src="https://img.shields.io/npm/dm/dsh-workspace-explorer?logo=npm&amp;label=npm&amp;color=CB3837" alt="npm downloads"></a>&nbsp;<a href="https://github.com/tm5452/dsh-workspace-explorer/releases"><img src="https://img.shields.io/github/downloads/tm5452/dsh-workspace-explorer/total?logo=github&amp;label=downloads&amp;color=2674C8" alt="GitHub downloads"></a>
  <br>
  <a href="https://github.com/tm5452/dsh-workspace-explorer/actions/workflows/build-check.yml"><img src="https://img.shields.io/github/actions/workflow/status/tm5452/dsh-workspace-explorer/build-check.yml?branch=main&amp;label=build" alt="Build"></a>&nbsp;<a href="LICENSE"><img src="https://img.shields.io/github/license/tm5452/dsh-workspace-explorer?label=license&amp;color=667085" alt="License"></a>&emsp;<a href="#install-200-beta45"><img src="https://img.shields.io/badge/desktop-Windows%20%7C%20macOS%20%7C%20Linux-526982" alt="Windows · macOS · Linux"></a>&nbsp;<a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/languages-8-087F8C" alt="8 languages"></a>
</p>

<p align="center">
  <a href="README.md">简体中文</a> · <strong>English</strong> · <a href="https://github.com/tm5452/dsh-workspace-explorer/releases/download/v2.0.0-beta.50/dsh-workspace-explorer-2.0.0-beta.50.tgz">Download&nbsp;2.0.0-beta.50</a> · <a href="https://github.com/tm5452/dsh-workspace-explorer/releases/tag/v2.0.0-beta.50">Release&nbsp;notes</a>
</p>

<p align="center">
  <img src="docs/screenshots/1.3.0-floating-preview.png" width="880" alt="Video preview in a floating window beside the file browser">
  <br>
  <sub>Floating video preview and file browser · Desktop v1.3.0</sub>
</p>

On desktop, local file links and delivery cards in AI replies follow your opening preference and retain line numbers.

## Install 2.0.0-beta.50

**Pre-release.** Use `dsh-workspace-explorer@beta` to follow the experimental channel. For the stable sidebar, install `dsh-workspace-explorer@latest`.

1. Open **Plugins → Add plugin** in DSH. Enter `dsh-workspace-explorer@2.0.0-beta.50` or select the downloaded `.tgz` file. If you previously linked a development directory, remove that entry first.
2. Fully quit and restart DSH. For a standalone WebUI, restart the web service and follow [Remote access](#remote-access).
3. Open a workspace and click **+** in the right sidebar. Choose **File Explorer** to browse the current workspace, or click the computer icon to browse drives and volumes.
4. Select a file to preview it. Right-click for file actions. Double-click or press Enter to use your configured opening method.

The same package works with compatible DSH hosts on Windows, macOS and Linux. File operations use the permissions of the account running DSH. Some Linux volumes require `gio` for moving files to the trash.

To install into the web profile from a terminal, run

```sh
dsh plugin --profile web add dsh-workspace-explorer@2.0.0-beta.50
```

### Language

Change the language in **Settings → General**. Explorer follows DSH automatically and supports Simplified Chinese, English, Russian, Japanese, German, French, Spanish and Portuguese. Missing translations fall back to English. To improve a translation or adjust the layout for longer labels, see the [contribution guide](CONTRIBUTING.md).

## Browse and manage files

| Task | How to do it |
| --- | --- |
| Jump to a path | Press Ctrl+L or click a blank part of the address bar. Enter an absolute file or directory path. A file is selected and previewed. |
| Search | Press Ctrl+F. Search the workspace or current directory recursively, or filter only the loaded items on the current page. Right-click a result to open its folder. Alt+Left or the mouse Back button returns to the results. |
| Change the view | Open **… → View options** to sort or switch between the list and large icons. Click **…** again to dismiss the menu. |
| Select items | Use the arrow keys, Shift for a range, Ctrl to toggle items and Ctrl+A to select all. Drag from empty space for a selection box. Hold Shift to add or Ctrl to toggle. Esc cancels. |
| Organize files | Ctrl+Shift+N creates a folder. Enter confirms, Esc cancels, F2 renames, Delete asks for confirmation and F5 refreshes. |
| Copy and move | Use Ctrl+C, Ctrl+X and Ctrl+V. The toolbar pastes into the current directory. Right-click a folder to paste into it. Leave search results before pasting. |
| Send a file to chat | Drag it into the conversation to insert a reference. Use the attachment action to add file contents to the draft, or insert a plain-text path from the menu. |
| Find a chat file | Right-click a resolvable link or attachment to locate it, open it in a floating window, maximize it or pin it. Uploaded files use the local copy stored by DSH. |
| Limit browsing | Toggle **Workspace only** from the address bar or **…**. You can still search within the workspace. |

On macOS, use the corresponding Command shortcuts. With the list focused, use Page Up and Page Down to switch result pages. Recursive searches sort each page separately and show the total page count once the search reaches the end. A folder initially loads up to 2,000 entries, expandable to 10,000. Copy, cut and delete support up to 128 items per batch. Explorer reads attachments up to 32 MB each. Check the DSH draft before sending.

Open **Settings → File Explorer** to show navigation buttons, move Favorites and Workspace only to the address bar, or change the list and grid margins. The default margin is 24 px on each side, adjustable from 0 to 48 px. Narrow panes limit the space automatically. On Linux you can also drag folders onto the tab strip. Copying within a folder creates a numbered copy.

## Preview and window controls

Choose **File opening presets** in the plugin settings. **Default** opens a floating window for a double-click or a chat file. **Browse first** sends double-clicks to the default app. **Full screen reading** opens a maximized preview. Customize these actions individually, configure right-button gestures, or turn on **Reduce motion** independently of the preset.

- By default, selecting a file opens the bottom preview and clearing the selection closes it. Right-click selects a file without replacing the current preview. Disable automatic preview to use the lower-right toggle manually.
- Hover over the filename to reveal the pin button. Click the name to locate the file, or choose **Locate in new tab** to keep the current preview open. The preview menu also offers **Open with default app**.
- Switch between the bottom pane, a floating window and a maximized preview from **…**. A reader can move with the file, keeping your place. Closing a file or leaving a reader inactive for 30 minutes can release it.
- Each sidebar column can hold one snapped preview. When you open or restore a preview, it follows the originating tab even after you change folders. If the tab is gone or there is no source tab, the preview spans both columns.
- A new snap minimizes only the previews it overlaps. Snapped previews slide out with the sidebar. Their shortcuts become available immediately. When you reopen the sidebar, each untouched preview slides back into its original column. Files you opened or minimized in the meantime keep their current state. Independent and maximized windows stay open.
- Closing the bottom preview or clearing the selection releases its reader after five seconds. Reopening cancels the timer. Readers shared with shortcuts or windows stay loaded.
- When the sidebar enters full screen, the snapped preview animates to its default size in the center. Snapping resumes when you leave full screen.
- Drag a docked window by its title bar to restore its floating size. The pointer stays the same distance from the right edge as the width changes. Ordinary window dragging is unchanged.
- Pin files to the shortcut rail for quick access. Right-click a shortcut to select it and open the file externally or locate it in a new tab. Use **…** at the end of the rail to create a window, minimize all windows or close all rail previews.
- Music can keep playing when minimized. Hover over its shortcut to play or pause. The progress strip shows playback position. Use the player to seek.

### Experimental split sidebar

The file browser and bottom preview occupy separate panels. Drag their gap to change the height. Use the split button or drag a tab into a highlighted side to create a second column. Each column has its own preview. Drag the center gap to redistribute width, or merge columns to move tabs into the retained column. The default width is 500 px, adjustable from 50 to 1,500 px in 50 px steps within host limits.

Dock a window over either column or drag it to the center seam to cover both. Press Esc to cancel a drag. Drag a conversation file onto a browser or bottom pane to locate and preview it, or into a floating window to open it there. Drag shortcuts along the rail to reorder them or out to either side to open a window.

In automatic mode a click opens the preview immediately. The list starts adjusting after 200 ms to keep the selected row near its original position. Entering full screen collapses the preview once and keeps the selection. Select a file again to reopen it, or use the toggle in manual mode.

### Review changes

Click a file in an edited-files list to read it. Use the round plus/minus button to see the changes for that turn and the back arrow to return. Choose a single view, side-by-side comparison or line wrapping. Deleted files open in the native diff viewer. For unified patches, the same button switches between highlighted changes and plain text.

## Readers and formats

PDF.js and the Office engine are bundled. Desktop previews are processed locally without a CDN, cloud conversion service, Microsoft Office, LibreOffice or additional npm dependencies. Remote sessions read files from the DSH host. Sending an attachment or quoted text to a conversation passes that content to DSH under the conversation settings.

| Format | Controls and behavior |
| --- | --- |
| PDF | Visible pages render on demand. Use − and + to zoom. Click Fit for 100% or click the percentage to fit the width. |
| Word, Excel and PowerPoint | Preview DOC, DOCX, XLS, XLSX, XLSM, PPT and PPTX. Switch worksheets or zoom documents. XLSM previews do not run macros. Hover over a Word preview to reveal the outline in the upper left. Click outside the outline to dismiss it. |
| Markdown | Switch between rendered text and source. Headings, lists, tasks, quotes, tables, code blocks and local images are supported. Raw HTML appears as text. Remote images are not fetched. |
| Images and media | Pan and zoom images, then use the fit button to reset them. Preview common audio and video formats. |
| Text and code | Edit UTF-8 workspace files such as `.txt` and `.ps1` in the native DSH editor, in a floating or maximized preview. Use Save or Ctrl+S (Command+S on macOS). Quote selections in either mode. If the native editor or file access is unavailable, the original read-only preview remains available. |
| Other files | View selected archives and 3D model formats. |

Text and Markdown source follow the DSH terminal font size. The editor toolbar appears when you open a floating or maximized preview. DSH 0.4.1-alpha.2 adds editing. Earlier viewers open read-only, with the plugin text reader as a fallback.

Unsaved edits are kept in memory for the current session when switching files. Save before refreshing or exiting. Explorer will not overwrite a file changed on disk.

Select content in plain text, Markdown, Word, Excel or PowerPoint and choose **Quote in chat** to reference the selection.

## Remote access

Open **Settings → File Explorer → Remote access**. Expand the section to see two independent switches. Settings remain visible even when file access is disabled.

- **Desktop remote control** applies to remote sessions served by the desktop app. Existing desktop permissions carry over.
- **Standalone WebUI** applies to a separately started web service, including local browser sessions. It defaults to off. Installing into the web profile is sufficient.

Change permissions on the host desktop or from a local WebUI bound only to loopback. LAN clients and reverse-proxied pages can inspect the switches. If you only run WebUI and the switch is read-only, open the server path shown in settings. Save `{"enabled":true}` as UTF-8 in `.dsh-workspace-explorer/web-access.json` to enable access, or `{"enabled":false}` to revoke it. Refresh the browser. Persist the configuration directory when using containers.

Desktop permissions use `remote-access.json` in the same directory. The base directory is `DSH_HOME` or the service account’s home if unset. Desktop and web processes must share that directory to share configuration.

**Only enable access for trusted users.** Authorized users can read, modify and delete files with the host account’s permissions. Workspace only is a browsing preference that users can change. Preserve the original Host and origin information through proxies. Use HTTPS where possible. Revoking access blocks new requests but cannot recall downloaded files.

## Screenshots

These examples show an earlier desktop layout. Controls and positioning vary by version.

![Open File Explorer from the right sidebar](docs/screenshots/1.3.0-sidebar-entry.png)

![Browse thumbnails with a preview underneath](docs/screenshots/1.3.0-file-browser.png)

## License and credits

Explorer is released under the [MIT license](LICENSE). The package includes the notices and licenses for bundled components.

- Mozilla [PDF.js 5.6.205](https://github.com/mozilla/pdf.js/releases/tag/v5.6.205), Apache-2.0. [Engine, fonts, CMaps and WebAssembly resources](assets/pdf-engine/)
- p10node [office-engine 0.14.2](https://github.com/p10node/office-engine/tree/v0.14.2), MIT, adapted for quoting selections. [License](assets/office-engine/LICENSE) · [Third-party notices](assets/office-engine/THIRD_PARTY_LICENSES.txt)
- [Motion](https://github.com/motiondivision/motion) spring generator for shortcut dragging. [MIT license](src/vendor/motion-spring/LICENSE.md)
- [dsh-preview-extra](https://github.com/LeiYuXingZhou/dsh-preview-extra) for additional preview formats. [License](LICENSE-preview-extra)
