import { navigationIconScale, menuIconSize } from './interface-icon.js';
import { interfaceIconAssets } from './interface-icon-assets.js';
import { panelStyles } from './panel-styles.js';
// DockKit owns the buttons and their hit targets. Only replace the host glyph
// on Explorer tabs. Floating previews use DockKit’s native close control.
const closeArt = interfaceIconAssets.close;
const closeMask = encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="'
  + closeArt.viewBox + '">' + closeArt.markup + '</svg>');
export const explorerCss = `
body {
  --dwe-panel-inset: 10px;
  --dwe-ui-radius: 8px;
  --dwe-tool-size: 28px;
  --dwe-fullscreen-rail: calc(88 * var(--dwe-u));
  --dwe-tool-background: #fff;
  --dwe-backdrop-rgb: 255 255 255;
  --dwe-tool-hover: #e1e3e8;
  --dwe-tool-active: #f1f3f5;
  --dwe-toolbar-icon: #61666b;
  --dwe-toolbar-icon-disabled: #adb2b8;
  --dwe-file-shortcut-background: #fff;
  --dwe-file-shortcut-active: #e1e3e8;
  --dwe-preview-loading-surface: #fff;
  --dwe-file-shortcut-border: #e0e0e0;
  --dwe-floating-tool-fill: 20%;
  --dwe-floating-tool-blur: 3px;
  --dwe-preview-tool-color: var(--dsw-alias-label-primary, #212529);
  --dwe-file-menu-surface: #f8f9fa;
  --dwe-floating-tool-shadow: 0 1px 2px #0f172a1a, 0 2px 8px #0f172a0f;
  --dwe-file-row-size: 28px;
  --dwe-file-icon-size: 16px;
  --dwe-file-icon-inset: calc((var(--dwe-file-row-size) - var(--dwe-file-icon-size)) / 2);
  --dwe-hover-delay: 50ms;
  --dwe-line: var(--dsw-alias-border-l3, color-mix(in srgb, currentColor 14%, transparent));
  --dwe-hairline: var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.04));
  --dwe-tint: color-mix(in srgb, currentColor 5%, transparent);
  --dwe-path-surface: #f1f3f5;
  --dwe-path-muted: #92959e;
  --dwe-path-hover-muted: #6e7076;
  --dwe-hover: color-mix(in srgb, currentColor 8%, transparent);
  --dwe-accent: var(--dsw-alias-button-info-fill, #4176E6);
  --dwe-accent-hover: var(--dsw-alias-button-info-hover, #5686FE);
  --dwe-icon-ink: currentColor;
  --dwe-media-hue: 260;
  --dwe-media-collapse-delay: 1s;
  --dwe-media-light: oklch(.988 .008 var(--dwe-media-hue));
  --dwe-video-ink: oklch(from #4f3422 l c var(--dwe-media-hue));
  --dwe-video-overlay-ink: oklch(.15 .021 var(--dwe-media-hue));
  --dwe-music-ink-source: #4f3422;
  --dwe-music-control-source: #edebeb;
  --dwe-music-secondary-source: #7e7472;
  --dwe-music-track-source: #e8ddd9;
  --dwe-media-header-ink-source: var(--dsw-alias-label-primary, #212529);
  --dwe-preview-tab-active: #f1f3f5;
  --dwe-media-action-hover-source: #270700;
  --dwe-music-ink: oklch(from var(--dwe-music-ink-source) l c var(--dwe-media-hue));
  --dwe-music-secondary: oklch(from var(--dwe-music-secondary-source) l c var(--dwe-media-hue));
  --dwe-music-control: oklch(from var(--dwe-music-control-source) l c var(--dwe-media-hue));
  --dwe-seek-track: oklch(from var(--dwe-music-track-source) l c var(--dwe-media-hue));
  --dwe-music-control-hover: oklch(from color-mix(in srgb, var(--dwe-music-control-source) 87%, var(--dwe-music-ink-source)) l c var(--dwe-media-hue));
  --dwe-shadow-xs: 0 1px 4px rgb(0 0 0 / 24%);
  --dwe-shadow-sm: 0 2px 8px rgb(0 0 0 / 24%);
  --dwe-shadow-md: 0 4px 16px rgb(0 0 0 / 20%);
  --dwe-shadow-lg: 0 8px 32px rgb(0 0 0 / 26%);
}
body[data-ds-dark-theme] {
  --dwe-tool-background: var(--dsw-alias-bg-base, #151517);
  --dwe-backdrop-rgb: 21 21 23;
  --dwe-tool-hover: #30333a;
  --dwe-tool-active: #26282e;
  --dwe-toolbar-icon: #c0c2c4;
  --dwe-toolbar-icon-disabled: #64696e;
  /* Reflect the light palette's OKLab lightness differences around the dark surface. */
  --dwe-file-shortcut-background: #222225;
  --dwe-file-shortcut-active: #35373e;
  --dwe-preview-loading-surface: #222225;
  --dwe-file-shortcut-border: #39393c;
  --dwe-preview-tool-color: var(--dsw-alias-label-primary, #eee);
  /* Foreground colors for dark surfaces, independent of the host's accent fills. */
  --dwe-action-ink: #9cc5ff;
  --dwe-destructive-ink: #ff9ca5;
  --dwe-muted-ink: #b6bdc9;
  --dwe-file-menu-surface: #303136;
  --dwe-floating-tool-shadow: 0 1px 2px #00000080, 0 2px 10px #00000073;
  --dwe-path-surface: var(--dsw-alias-interactive-bg-active, #30343b);
  --dwe-path-hover-muted: var(--dsw-alias-label-secondary, #b6b8c1);
  --dwe-icon-muted: #aaa4a1;
  --dwe-icon-highlight: #272321;
  --dwe-icon-star-edge: #ffd0a0;
  --dwe-music-ink-source: #efdad0;
  --dwe-music-control-source: #433631;
  --dwe-music-secondary-source: #baaaa3;
  --dwe-music-track-source: #53433d;
  --dwe-media-header-ink-source: var(--dsw-alias-label-primary, #eee);
  --dwe-preview-tab-active: var(--dsw-alias-interactive-bg-active, #30343b);
  --dwe-media-action-hover-source: var(--dsw-alias-label-primary, #eee);
  --dwe-shadow-xs: 0 1px 4px rgb(0 0 0 / 55%);
  --dwe-shadow-sm: 0 2px 8px rgb(0 0 0 / 55%);
  --dwe-shadow-md: 0 4px 16px rgb(0 0 0 / 50%);
  --dwe-shadow-lg: 0 8px 32px rgb(0 0 0 / 58%);
}
body[data-ds-dark-theme] :is(.dwe-path-field, .dwe-file-menu, .dwe-file-dialog) { color-scheme: dark; }
[data-dwe-sidebar-handoff] {
  grid-template-columns: var(--dwe-handoff-columns) !important;
  transition: none !important;
}
[data-dwe-sidebar-track-instant],
[data-dwe-sidebar-handoff] [data-sidebar-right-panel] :is([data-dockkit-host='dock'], [data-dockkit-empty], [data-dockkit-divider]),
:root[data-dwe-motion-off] [data-sidebar-right-panel] :is([data-dockkit-host='dock'], [data-dockkit-empty], [data-dockkit-divider]) {
  transition: none !important;
}
[data-dwe-sidebar-conversation-lock] {
  box-sizing: border-box;
  inline-size: var(--dwe-sidebar-conversation-width) !important;
  min-inline-size: 0 !important;
  max-inline-size: none !important;
}
[data-dwe-sidebar-conversation-fade]::view-transition { pointer-events: none; }
[data-dwe-sidebar-conversation-fade]::view-transition-group(root) { animation: none; }
[data-dwe-sidebar-conversation-fade]::view-transition-old(root),
[data-dwe-sidebar-conversation-fade]::view-transition-new(root) {
  inline-size: auto;
  block-size: auto;
  inset: 0 auto auto 0;
  mix-blend-mode: plus-lighter;
}
[data-dwe-sidebar-conversation-fade]::view-transition-old(root) {
  animation: dwe-conversation-fade-out 220ms ease-in-out both;
}
[data-dwe-sidebar-conversation-fade]::view-transition-new(root) {
  animation: dwe-conversation-fade-in 220ms ease-in-out both;
}
@keyframes dwe-conversation-fade-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes dwe-conversation-fade-in { from { opacity: 0; } to { opacity: 1; } }
.dwe-guide-entry {
  display: flex; box-sizing: border-box; width: 100%; max-width: 380px;
  min-height: 56px; overflow: hidden;
  border: .5px solid var(--dsw-alias-border-l3);
  border-radius: var(--dsl-guide-entry-radius, 20px);
  background: var(--dsw-alias-bg-layer-1);
}
.dwe-guide-entry > button {
  display: flex; align-items: center; border: 0; background: transparent;
  color: var(--dsw-alias-label-primary); font: inherit; cursor: pointer;
}
.dwe-guide-entry > button:hover { background: var(--dsw-alias-interactive-bg-hover); }
.dwe-guide-entry > button:focus-visible { outline: 2px solid currentColor; outline-offset: -3px; }
.dwe-guide-entry .dwe-guide-main {
  flex: 1; min-width: 0; gap: 14px; padding: 14px 20px; text-align: start;
}
.dwe-guide-entry svg { flex: none; }
.dwe-guide-copy { display: grid; gap: 3px; min-width: 0; line-height: 1.4; }
.dwe-guide-title, .dwe-guide-description { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.dwe-guide-title { font-size: 14px; }
.dwe-guide-description { font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.dwe-guide-entry .dwe-guide-computer {
  flex: 0 0 56px; justify-content: center; padding: 0;
  border-inline-start: .5px solid var(--dsw-alias-border-l3);
}
.dwe-guide-compat-computer {
  align-self: stretch; display: grid; place-items: center; flex: 0 0 48px; padding: 0;
  border: 0; border-inline-start: .5px solid var(--dwe-line); border-radius: 0 12px 12px 0;
  color: inherit; background: transparent; cursor: pointer;
}
.dwe-guide-compat-computer:hover { background: var(--dsw-alias-interactive-bg-hover); }
.dwe-guide-compat-computer:focus-visible { outline: 2px solid currentColor; outline-offset: -3px; }
.dwe-conversation-drop {
  position: fixed; inset: 0; z-index: calc(var(--dsh-dockkit-float-layer, 60) - 1);
  display: grid; box-sizing: border-box; padding: 0 6px 6px 3px;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  pointer-events: none; user-select: none;
}
.dwe-preview-page-drop { padding: 3px; }
.dwe-preview-page-drop[data-dwe-floating-drop] { position: absolute; z-index: 5; }
.dwe-parked-preview-surfaces, .dwe-parked-hosts {
  position: fixed; inset: 0 auto auto -10000px; visibility: hidden; pointer-events: none;
}
.dwe-parked-preview-surfaces > .dwe-preview-surface, .dwe-parked-hosts > .dwe-host {
  position: absolute; top: 0; left: 0; overflow: clip;
  width: var(--dwe-parked-width, 1px); height: var(--dwe-parked-height, 1px);
}
/* A parked folder retains its scroll state and DOM without participating
   in layout for other groups. Keep media and standalone readers live. */
.dwe-parked-hosts > .dwe-host > .dwe > .dwe-folder { content-visibility: hidden; }
.dwe-path-drop-frame {
  position: fixed; z-index: calc(var(--dsh-dockkit-float-layer, 60) - 1);
  display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  box-sizing: border-box; margin: 0 4px 4px; pointer-events: none; user-select: none;
}
.dwe-path-drop-frame:is([data-drop-frame="tabs"], [data-drop-frame="shortcut"]) { margin: 0; }
/* Keep each existing frame's padding and margins. Only its contents use the dock hint styling. */
.dwe-drop-area {
  position: relative; min-width: 0; min-height: 0; container-type: size; pointer-events: none;
  --dwe-drop-brand: var(--dsw-alias-brand-primary-new-colorprimary-new-color, var(--dwe-accent, #4176E6));
}
.dwe-drop-area[hidden] { display: none; }
.dwe-drop-area::before {
  content: ''; position: absolute; inset: 0; border-radius: var(--dsw-radius-lg, 12px);
  background: color-mix(in srgb, var(--dsw-alias-bg-base, Canvas) 72%, transparent);
  backdrop-filter: blur(6px);
}
.dwe-drop-card {
  position: absolute; inset: 0; box-sizing: border-box; display: flex; flex-direction: column;
  gap: 8px; align-items: center; justify-content: center; padding: 12px; overflow: hidden;
  color: var(--dsw-alias-label-tertiary, #7a7a7a);
  border: 1.5px dashed var(--dsw-alias-border-l2, var(--dwe-line, #c5c8cd));
  border-radius: var(--dsw-radius-lg, 12px);
}
.dwe-drop-area[data-dwe-drop-active] .dwe-drop-card {
  color: var(--dsw-alias-label-secondary, #51555b); border-color: var(--dwe-drop-brand);
  background-color: color-mix(in srgb, var(--dwe-drop-brand) 8%, transparent);
}
.dwe-drop-card > svg { width: 20px; height: 20px; flex: none; }
.dwe-drop-card > span {
  max-width: 100%; min-width: 0; overflow: hidden; font-size: var(--dsh-content-font-size-secondary, 13px);
  font-weight: 500; line-height: 1.4; white-space: nowrap; text-overflow: ellipsis;
}
@container (height < 76px) {
  .dwe-drop-card { flex-direction: row; padding-block: 0; }
}
@container (width < 100px) {
  .dwe-drop-card { padding: 0; }
  .dwe-drop-card > span { display: none; }
}
@media (prefers-reduced-motion: no-preference) {
  .dwe-drop-area::before { animation: dwe-drop-scrim-in 140ms ease-out; }
  .dwe-drop-card {
    animation: dwe-drop-card-in 140ms ease-out;
    transition: color 120ms ease-out, background-color 120ms ease-out, border-color 120ms ease-out;
  }
}
@keyframes dwe-drop-scrim-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes dwe-drop-card-in {
  from { opacity: 0; transform: scale(.98); }
  to { opacity: 1; transform: none; }
}
.dwe-conversation-drag-icon {
  position: fixed; top: 0; left: 0; width: 40px; height: 40px;
  z-index: 2147483647; pointer-events: none;
  display: grid; place-items: center; border-radius: 8px;
  background: var(--dsw-alias-bg-base, Canvas); box-shadow: var(--dwe-shadow-sm);
  transform: translate3d(clamp(0px, var(--dwe-drag-x), 100vw - 44px), clamp(0px, var(--dwe-drag-y), 100vh - 44px), 0);
}
.dwe-conversation-drag-icon[hidden] { display: none; }
.dwe-sidebar-tab-drag {
  position: fixed; top: 0; left: 0; z-index: 2147483647;
  display: grid; place-items: center; width: 36px; height: 36px;
  border-radius: 9px; pointer-events: none; user-select: none;
  color: var(--dsw-alias-label-primary, CanvasText);
  background: var(--dsw-alias-bg-base, Canvas);
  box-shadow: var(--dwe-shadow-sm);
  transform: translate3d(clamp(0px, var(--dwe-drag-x), 100vw - 40px), clamp(0px, var(--dwe-drag-y), 100vh - 40px), 0);
}
.dwe-sidebar-tab-drag > :is(svg, img) { width: 22px; height: 22px; object-fit: contain; }
.dwe-float-dock-drag {
  width: var(--dwe-tool-size); height: var(--dwe-tool-size);
  background: none; box-shadow: none;
  will-change: transform;
}
.dwe-float-dock-drag-face {
  display: grid; place-items: center; box-sizing: border-box; width: 100%; height: 100%;
  border: 1px solid var(--dwe-file-shortcut-border); border-radius: var(--dwe-ui-radius);
  background: var(--dwe-file-shortcut-background); box-shadow: var(--dwe-shadow-sm);
  scale: 1;
}
.dwe-float-dock-drag-face > svg { width: var(--dwe-file-icon-size); height: var(--dwe-file-icon-size); }
.dwe-float-dock-drag[data-dwe-shortcut-open-zone] > .dwe-float-dock-drag-face { scale: 2; }
@media (prefers-reduced-motion: no-preference) {
  .dwe-float-dock-drag-face { transition: scale 180ms ease-out; }
  @starting-style {
    .dwe-float-dock-drag[data-dwe-shortcut-open-zone] > .dwe-float-dock-drag-face { scale: 1; }
  }
}
.dwe-shortcut-drop-label {
  position: absolute; right: calc(100% + 19px); top: 50%; translate: 0 -50%;
  padding: 4px 8px; border: 1px solid var(--dwe-line); border-radius: 6px;
  background: var(--dwe-file-shortcut-background); box-shadow: var(--dwe-floating-tool-shadow);
  font-size: 12px; line-height: 18px; white-space: nowrap;
}
.dwe-shortcut-drop-label:empty { display: none; }
[data-dwe-shortcut-label-right] > .dwe-shortcut-drop-label { left: calc(100% + 19px); right: auto; }
.dwe-shortcut-release-stage {
  position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;
}
.dwe-host[data-dwe-opening-slot] { position: relative; isolation: isolate; }
.dwe-host[data-dwe-opening-slot] > .dwe-host[inert] {
  position: absolute; inset: 0; z-index: -1; overflow: clip; pointer-events: none;
}
[data-dwe-click-motion], [data-dwe-click-motion] * { pointer-events: none !important; }
[data-dwe-click-motion]:not([data-dwe-retracting]) > .dwe-preview-bar
  :is([data-dwe-float-action="float-minimize"], [data-dwe-float-action="close"]) { pointer-events: auto !important; }
.dwe-preview-collection[data-dwe-docked-preview] {
  background-color: var(--dsw-alias-bg-base, var(--dwe-preview-loading-surface));
}
.dwe-preview-collection[data-dwe-retracting]:is([data-dwe-exit-empty], :not([data-dwe-reader-ready])) {
  background-color: transparent;
}
.dwe-preview-collection[data-dwe-retracting]:is([data-dwe-exit-empty], :not([data-dwe-reader-ready])) > .dwe-preview-body {
  visibility: hidden;
}
.dwe-shortcut-release-panel, .dwe-shortcut-release-icon {
  position: absolute; top: 0; left: 0; transform-origin: center;
  will-change: transform, opacity;
}
.dwe-shortcut-release-panel { background: var(--dwe-preview-loading-surface); transform-origin: 0 0; }
.dwe-shortcut-release-panel[data-dwe-window] { border-radius: 15px; }
.dwe-shortcut-release-icon { width: 40px; height: 40px; object-fit: contain; }
.dwe-float-dock-drag[data-opened] > .dwe-float-dock-drag-face { background-color: var(--dwe-file-shortcut-active); }
[data-dwe-shortcut-flight-target] { visibility: hidden; }
.dwe-preview-shortcut-flight {
  position: fixed; top: 0; left: 0; z-index: 2147483647; overflow: hidden;
  box-sizing: border-box; outline: 1px solid transparent; outline-offset: -1px; pointer-events: none;
}
.dwe-preview-shortcut-flight > * { position: absolute; top: 0; left: 0; }
.dwe-preview-shortcut-flight > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dwe-host.dwe-sidebar-window-flight {
  position: fixed; z-index: 2147483646; box-sizing: border-box; overflow: clip;
  pointer-events: none; user-select: none; transform-origin: 0 0;
  isolation: isolate; will-change: transform, opacity;
}
.dwe-sidebar-window-flight * { pointer-events: none !important; }
.dwe-preview-file-shortcut-flight { overflow: visible; outline: 0; }
.dwe-preview-file-shortcut-flight > * { transform-origin: 0 0; }
.dwe-preview-file-shortcut-flight > div {
  box-sizing: border-box; outline: 1px solid transparent; outline-offset: -1px;
}
:is([data-dwe-mouse-gesture-tracking], [data-dwe-preview-dragging],
  [data-dwe-explorer-file-drag], [data-dwe-desktop-preview-drag], [data-dwe-conversation-file-drag])
  :is(iframe, webview, object, embed) { pointer-events: none !important; }
.dwe-mouse-gesture {
  position: fixed; inset: 0; z-index: 2147483647;
  display: grid; place-items: center; pointer-events: none; user-select: none;
}
.dwe-mouse-gesture-trail {
  position: absolute; inset: 0; width: 100%; height: 100%;
  fill: none; stroke: var(--dwe-accent, #3262E9); stroke-width: 6px; stroke-linecap: round; stroke-linejoin: round;
}
.dwe-mouse-gesture[data-stable-click] .dwe-mouse-gesture-trail { visibility: hidden; }
.dwe-mouse-gesture[data-finished] .dwe-mouse-gesture-trail {
  animation: dwe-mouse-gesture-trail-fade 220ms ease-out forwards;
}
@keyframes dwe-mouse-gesture-trail-fade { to { opacity: 0; } }
.dwe-mouse-gesture-badge {
  position: absolute; left: var(--dwe-gesture-badge-x); top: var(--dwe-gesture-badge-y);
  transform: translate(-50%, -50%);
  display: none; flex-direction: column; align-items: center; justify-content: center;
  width: 112px; height: 112px; gap: 8px; border-radius: 20px;
  background: rgb(0 0 0 / 74%); color: white; font-size: 14px; font-weight: 600; line-height: 1.25;
}
.dwe-mouse-gesture[data-action] .dwe-mouse-gesture-badge { display: flex; }
:root[data-dwe-motion-off] .dwe-mouse-gesture-trail { visibility: hidden; animation: none; }
@media (prefers-reduced-motion: no-preference) {
  :root[data-dwe-motion-off] .dwe-mouse-gesture[data-action] .dwe-mouse-gesture-badge {
    animation: dwe-mouse-gesture-badge-fade 400ms ease-out both;
  }
}
@keyframes dwe-mouse-gesture-badge-fade {
  0%, 100% { opacity: 0; }
  20%, 75% { opacity: 1; }
}
.dwe-mouse-gesture-badge svg {
  --dwe-icon-ink: #fff;
  width: 46px; height: 46px;
}
.dwe-host { height: 100%; min-height: 0; min-width: 0; }
/* DockKit normally display:none's the entire cell. Retain the folder's
   layout tree while hidden and keep its descendants out of hit testing. */
[data-dockkit-host="dock"][hidden][data-dwe-folder-cell] {
  display: block !important; content-visibility: hidden;
  visibility: hidden !important; pointer-events: none !important;
  overflow: clip; min-width: 0; min-height: 0; transition: none !important;
}
/* Keep the native pane and tab record while giving the preview its own fixed slot. */
[data-dockkit-strip-tabs] > [data-dockkit-tab]:has([data-dwe-preview-window-title]),
[data-dockkit-strip-tabs] > :not([data-dockkit-tab], [data-dockkit-caret]):has(+ [data-dockkit-tab]:has([data-dwe-preview-window-title])),
[data-dockkit-strip-tabs] > [data-dockkit-tab]:has([data-dwe-preview-window-title]):first-child + :not([data-dockkit-tab], [data-dockkit-caret]) {
  display: none !important;
}
.dwe [data-dwe-tool="delete"]:not(:disabled) { color: var(--dwe-destructive-ink, var(--dsw-alias-state-error-primary, #b83540)); }
[data-dockkit-strip]:has([data-dockkit-tab][aria-selected="true"] [data-dwe-tab-title]) {
  --dsh-dockkit-strip-inline-start: var(--dwe-panel-inset);
}
[data-dockkit-strip]:has([data-dockkit-tab][aria-selected="true"] [data-dwe-tab-title])
  :is([data-dockkit-add-tab], [data-dockkit-split-button], [data-dockkit-strip-chrome] button),
[data-dockkit-tab]:has([data-dwe-tab-title]) [data-dockkit-tab-close] { border-radius: var(--dwe-ui-radius); }
[data-dockkit-tab]:has([data-dwe-tab-title], [data-dwe-preview-window-title]) [data-dockkit-tab-close] svg {
  background-color: currentColor;
  mask: url("data:image/svg+xml,${closeMask}") center / contain no-repeat;
}
[data-dockkit-tab]:has([data-dwe-tab-title]) {
  flex-shrink: 0; min-inline-size: calc(5em + 59px); max-inline-size: max(170px, calc(5em + 59px));
  box-sizing: border-box; block-size: var(--dwe-file-row-size);
  padding-inline: var(--dwe-file-icon-inset) 11px; border-radius: var(--dwe-ui-radius);
}
[data-dockkit-tab][aria-selected]:has([data-dwe-workspace-fold]) {
  transition: min-inline-size var(--dwe-workspace-tab-duration, 0s) ease,
    max-inline-size var(--dwe-workspace-tab-duration, 0s) ease,
    padding-inline-end var(--dwe-workspace-tab-duration, 0s) ease;
}
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-dwe-motion-off]) [data-dockkit-tab]:has([data-dwe-workspace-fold]) { --dwe-workspace-tab-duration: 140ms; }
}
[data-dockkit-tab][aria-selected="false"]:has([data-dwe-workspace-fold]) {
  min-inline-size: var(--dwe-file-row-size); max-inline-size: var(--dwe-file-row-size);
  padding-inline-end: var(--dwe-file-icon-inset);
}
[data-dockkit-tab][aria-selected="false"]:has([data-dwe-workspace-fold]):is(:hover:not([data-dwe-tab-wait]), :focus-visible, :has(:focus-visible)) {
  min-inline-size: min(calc(5em + 59px), var(--dwe-tab-fit-width, 100vw));
  max-inline-size: min(max(170px, calc(5em + 59px)), var(--dwe-tab-fit-width, 100vw));
  padding-inline-end: 27px;
}
[data-dockkit-tab][aria-selected="false"]:has([data-dwe-workspace-fold]) [data-dockkit-tab-close] {
  visibility: hidden; transition: visibility 0s;
}
[data-dockkit-tab][aria-selected="false"]:has([data-dwe-workspace-fold]):is(:hover:not([data-dwe-tab-wait]), :focus-visible, :has(:focus-visible)) [data-dockkit-tab-close] {
  visibility: visible; transition-delay: var(--dwe-workspace-tab-duration, 0s);
}
[data-dockkit-tab][aria-selected="false"]:has([data-dwe-workspace-fold]):hover:not(:focus-visible, :has(:focus-visible)) {
  transition-delay: var(--dwe-hover-delay);
}
[data-dockkit-tab][aria-selected="false"]:has([data-dwe-workspace-fold]):hover:not(:focus-visible, :has(:focus-visible)) [data-dockkit-tab-close] {
  transition-delay: calc(var(--dwe-hover-delay) + var(--dwe-workspace-tab-duration, 0s));
}
[data-dockkit-strip-tabs]:has(> [aria-selected="false"][data-dwe-tab-snap]) {
  scroll-snap-type: x mandatory;
  scroll-padding-inline-end: var(--dwe-left-expansion-inset, 0px);
}
[data-dwe-tab-snap] { scroll-snap-align: end; }
html[data-platform="darwin"] [data-sidebar-right-panel] [data-dockkit-strip-tabs] {
  overflow-x: auto !important; overscroll-behavior-x: contain; scrollbar-width: none;
  -webkit-app-region: no-drag !important;
}
html[data-platform="darwin"] [data-sidebar-right-panel] [data-dockkit-strip-tabs] [data-dockkit-tab],
html[data-platform="darwin"] [data-sidebar-right-panel] [data-dockkit-strip-tabs] [data-dockkit-tab] * {
  -webkit-app-region: no-drag !important;
}
/* Keep DockKit's drag caret and folded workspace behavior. The close button
   overlays the title so hovering a tab never moves its neighbors. */
[data-sidebar-right-panel] [data-dockkit-strip-tabs] > [data-dockkit-tab]
  + :not([data-dockkit-tab], [data-dockkit-caret]):has(+ [data-dockkit-tab]) {
  width: 1px; flex: 0 0 1px;
}
[data-sidebar-right-panel] [data-dockkit-strip-tabs] [data-dockkit-tab] > [data-dockkit-tab-title] {
  mask-image: none;
}
@media (hover: hover) {
  [data-sidebar-right-panel] [data-dockkit-strip-tabs] [data-dockkit-tab]:not(:hover)
    [data-dockkit-tab-close]:not(:focus-visible) {
    opacity: 0; pointer-events: none !important;
  }
}
[data-sidebar-right-panel] [data-dockkit-strip-tabs] [data-dockkit-tab]:is(:hover, :has([data-dockkit-tab-close]:focus-visible))
  [data-dockkit-tab-close] {
  opacity: 1; pointer-events: auto !important; z-index: 2;
}
[data-sidebar-right-panel] [data-dockkit-strip-tabs] [data-dockkit-tab]:has([data-dockkit-tab-close]):not([aria-selected="false"]:has([data-dwe-workspace-fold]))
  > [data-dockkit-tab-title] { --dwe-close-mask: linear-gradient(to right, black calc(100% - 26px), transparent calc(100% - 18px)); }
[data-sidebar-right-panel] [data-dockkit-strip-tabs] [data-dockkit-tab]:is(:hover, :has([data-dockkit-tab-close]:focus-visible))
  > [data-dockkit-tab-title] { mask-image: var(--dwe-close-mask, none); }
@media (hover: none) {
  [data-sidebar-right-panel] [data-dockkit-strip-tabs] [data-dockkit-tab][aria-selected="true"] > [data-dockkit-tab-title] {
    mask-image: var(--dwe-close-mask, none);
  }
}
[data-dockkit-strip-tabs][data-dockkit-strip-scroll]:has(> [data-dwe-tab-expand-left]) { mask-image: none; }
[data-dockkit-strip-tabs][data-dockkit-strip-scroll~="start"]:has(> [data-dwe-tab-expand-left]) {
  mask-image: linear-gradient(to right, transparent, black 24px);
}
[data-dockkit-tab]:has([data-dwe-tab-title]) > [data-dockkit-tab-title] { mask-image: none; }
[data-dockkit-tab][aria-selected]:has([data-dwe-workspace-fold]):is(:hover, :focus-within, [aria-selected="true"]) > [data-dockkit-tab-title] {
  mask-image: none;
}
[data-dwe-tab-title] {
  display: flex; align-items: center; gap: 5px; min-inline-size: 0; max-inline-size: 100%;
}
[data-dwe-workspace-tab] { min-inline-size: var(--dwe-file-icon-size); }
[data-dwe-tab-title] svg { flex: none; }
[data-dwe-tab-title] > span { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dwe {
  --dwe-rule-inset: var(--dwe-panel-inset);
  --dwe-blue: var(--dwe-accent, #4176E6);
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  height: 100%;
  overflow: hidden;
  font-size: 13px;
  container-type: inline-size;
}
.dwe-folder { position: relative; display: flex; flex-direction: column; flex: 1 1 0; min-height: 0; }
.dwe[data-preview-open] {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(min(var(--dwe-folder-min, 123px), 48%), var(--dwe-upper)) 0 minmax(min(72px, 44%), var(--dwe-lower));
}
/* Leave at least one complete row below the toolbar and sticky headings. */
.dwe[data-dwe-auto-row="list"] { --dwe-folder-min: 174px; }
.dwe[data-dwe-auto-row="grid"] { --dwe-folder-min: 218px; }
.dwe[data-search-open] { --dwe-folder-min: 190px; }
.dwe-divider {
  position: relative; z-index: 2; align-self: center; height: 8px; box-sizing: border-box;
  cursor: default; user-select: none; touch-action: none;
  background: linear-gradient(var(--dwe-line), var(--dwe-line)) center / 100% 1px no-repeat;
}
.dwe-divider:is([data-dwe-resize-ready], :active) { cursor: row-resize; }
.dwe-divider:focus-visible {
  outline: none; background-image: linear-gradient(var(--dsw-alias-label-tertiary, #7A7A7A), var(--dsw-alias-label-tertiary, #7A7A7A));
}
.dwe-toolbar, .dwe-preview-bar {
  display: flex; flex: none; align-items: center; gap: 6px;
  padding: 3px var(--dwe-panel-inset); min-width: 0; border-bottom: 1px solid transparent;
}
.dwe-toolbar, .dwe-status-bar {
  background-image: linear-gradient(var(--dwe-hairline), var(--dwe-hairline));
  background-repeat: no-repeat; background-origin: border-box;
  background-size: calc(100% - 2 * var(--dwe-rule-inset)) 1px; background-position: center bottom;
}
.dwe-address-bar { display: flex; min-width: 0; flex: none; align-items: center; gap: 3px; padding: 5px var(--dwe-panel-inset) 0; }
.dwe-toolbar { justify-content: space-between; gap: 4px; overflow-x: auto; scrollbar-width: none; }
.dwe-toolbar-navigation > .dwe-tool > .dwe-interface-icon { scale: ${navigationIconScale}; }
.dwe :is(.dwe-toolbar .dwe-tool:not([data-dwe-tool="delete"]), .dwe-favorites-tool, .dwe-scope-tool) .dwe-interface-icon {
  color: var(--dwe-toolbar-icon); --dwe-icon-ink: currentColor;
}
.dwe .dwe-toolbar .dwe-tool:not([data-dwe-tool="delete"]):disabled { opacity: 1; }
.dwe .dwe-toolbar .dwe-tool:not([data-dwe-tool="delete"]):disabled .dwe-interface-icon { color: var(--dwe-toolbar-icon-disabled); }
.dwe .dwe-toolbar .dwe-tool:disabled .dwe-expanding-label { opacity: .4; }
.dwe-nav { display: flex; align-items: center; gap: 2px; flex: none; }
.dwe-v-divider { flex: 0 0 1px; height: 15px; margin-inline: 3px; background: var(--dwe-line); }
.dwe button {
  font: inherit; color: inherit; border: 0; background: transparent; cursor: default;
}
.dwe :where(button) { border-radius: var(--dwe-ui-radius); }
.dwe button:focus-visible { outline: 2px solid var(--dwe-blue); outline-offset: -2px; }
.dwe-tool {
  box-sizing: border-box; width: var(--dwe-tool-size); height: var(--dwe-tool-size); flex: 0 0 var(--dwe-tool-size);
  display: grid; place-items: center; padding: 0; border-radius: var(--dwe-ui-radius);
}
.dwe-interface-icon { display: block; flex: none; }
body[data-ds-dark-theme] [data-dwe-interface-icon="file-folder-workspace"] > path { fill: #c4c4c4; }
body[data-ds-dark-theme] [data-dwe-interface-icon="file-folder-workspace"] > rect { fill: #646464; }
body:has(.dwe-sidebar-header-controls:not([hidden]) > [data-dwe-sidebar-toggle-proxy]:not([hidden]))
  :is([data-dwe-header-proxied], [data-dockkit-split-control]:has([data-dwe-header-proxied])) {
  visibility: hidden !important;
  pointer-events: none;
}
body:has(.dwe-sidebar-header-controls:not([hidden]) > [data-dwe-sidebar-toggle-proxy]:not([hidden]))
  [data-sidebar-right-expand][data-dwe-header-proxied] { display: none !important; }
[data-dwe-wide-tabs] { position: relative; }
[data-dwe-wide-tabs] > [data-dockkit-split-control]:has([data-dwe-header-proxied]),
[data-dwe-wide-tabs] > [data-dockkit-split-button][data-dwe-header-proxied],
[data-dwe-wide-tabs] > [data-dockkit-strip-chrome]:has([data-dwe-header-proxied]):not(:has(button:not([data-dwe-header-proxied]))) {
  position: absolute; inset-inline-end: 0; inline-size: max-content;
  visibility: hidden; pointer-events: none;
}
[data-conversation-header-corner][data-dwe-shortcut-offset] {
  position: relative; align-self: stretch;
  padding-inline-end: var(--dwe-tool-size);
  margin-inline-end: -20px;
}
/* Let the title use its intrinsic width so the native utilities follow it.
   Long breadcrumbs still shrink before the buttons do. */
header div:has(> nav):has(+ div + [data-conversation-header-corner]) {
  flex: 0 1 auto;
  --title-cluster-fade: 10px;
}
header div:has(> nav) + div:has(+ [data-conversation-header-corner]) {
  margin-inline-start: 10px;
}
header div:has(> [data-conversation-header-corner][data-dwe-shortcut-offset]) {
  padding-inline-end: calc(1.5 * var(--dwe-rail-size));
}
/* Keep DockKit's panel as the containing box. A transform, filter or
   stacking context here would trap the independent fixed preview windows. */
[data-rightbar-col] {
  --dwe-panel-top: 0px;
  background: var(--dsw-alias-bg-base, Canvas);
}
html[data-platform="darwin"]:not([data-fullscreen]) [data-rightbar-col] {
  --dwe-panel-top: var(--dsh-frame-top-clearance, 48px);
}
[data-rightbar-col] [data-sidebar-right-panel] [data-dockkit-host="dock"][data-dockkit-column="0"] > [data-dockkit-pane] {
  border-left: none;
}
[data-rightbar-col] [data-sidebar-right-panel="push"] [data-dockkit-strip] {
  --dsh-dockkit-strip-inline-start: 15px;
  padding-inline-end: 12px;
}
[data-rightbar-col] [data-sidebar-right-panel="fullscreen"]:not([data-dwe-overlay]) {
  max-width: calc(100vw - var(--dsh-windows-sidebar-width, var(--dwe-left-column, 0px))) !important;
  top: var(--dwe-panel-top);
}
html[data-platform="darwin"] [data-sidebar-right-panel="fullscreen"] [data-dockkit-column="0"] [data-dockkit-strip] {
  --dsh-dockkit-strip-inline-start: 10px;
}
/* Extend only the scrollport. Its content width, composer and turn
   navigator stay in the conversation column. */
[data-dwe-scroll-extension] {
  overflow: visible !important; position: relative; isolation: isolate;
}
/* Paint the gutter behind the native scrollport. Keep the panel shadow
   in front of it without creating a stacking context around DockKit. */
[data-dwe-scroll-extension]::after {
  content: ''; position: absolute; z-index: -1; pointer-events: none;
  inset: 0 auto 0 100%; width: var(--dwe-scroll-extension);
  background: var(--dsw-alias-bg-base, Canvas);
}
[data-dwe-scroll-extension] + [data-rightbar-col] {
  pointer-events: none; background: transparent !important;
}
[data-dwe-scroll-extension] > :has(> [data-phase]),
[data-dwe-scroll-extension] [data-phase="active"]:has([data-conversation-content]) {
  overflow: visible; border-top-left-radius: inherit;
}
[data-dwe-scroll-extension] [data-phase] [data-conversation-content] [data-conversation-scroll] {
  margin-right: calc(2px - var(--dwe-scroll-extension));
  padding-right: var(--dwe-scroll-extension);
}
[data-dwe-scroll-extension] [data-phase] [data-conversation-scroll]:has([data-conversation-composer-overlay]) > [data-composer-seat] {
  right: calc(var(--dsh-scrollbar-width, 5px) + var(--dwe-scroll-extension));
}
.dwe-sidebar-header-controls {
  position: fixed; z-index: calc(var(--dsh-dockkit-float-layer, 60) - 1);
  top: var(--dwe-shortcut-top, calc(var(--dwe-window-content-top, 0px) + 48 * var(--dwe-u))); right: var(--dwe-shortcut-right, calc(40 * var(--dwe-u))); width: var(--dwe-tool-size);
  display: flex; flex-direction: column; align-items: center; gap: 3px;
}
.dwe-sidebar-header-controls[data-dwe-shortcut-backdrop]::before {
  content: ''; position: fixed; z-index: -1; pointer-events: none;
  left: var(--dwe-shortcut-backdrop-left, auto); right: var(--dwe-shortcut-backdrop-edge, var(--dwe-shortcut-backdrop-right));
  top: var(--dwe-shortcut-backdrop-top);
  height: var(--dwe-shortcut-backdrop-height);
  width: var(--dwe-shortcut-backdrop-available); backdrop-filter: blur(6px);
  opacity: var(--dwe-shortcut-backdrop-opacity, 0); visibility: var(--dwe-shortcut-backdrop-visibility, hidden);
}
.dwe-preview-float-backdrop {
  --dwe-shortcut-tint: #fff;
  --dwe-shortcut-tint-near: var(--dsw-specific-sidebar-fill, var(--dwe-shortcut-tint));
  --dwe-shortcut-tint-strength: .4;
}
body[data-ds-dark-theme] .dwe-preview-float-backdrop {
  --dwe-shortcut-tint: var(--dwe-conversation-backdrop-color, var(--dsw-alias-bg-base, #151517));
}
.dwe-sidebar-header-controls[data-dwe-shortcut-backdrop]:is(
  :has(> .dwe-preview-float-dock[data-dwe-shortcut-labels-open]), :has(> .dwe-preview-float-dock > [data-dwe-shortcut-keyboard-focus])
):not(:has(> .dwe-preview-float-dock > [data-dwe-float-dragging])):has(
  > .dwe-preview-float-dock > .dwe-float-dock-slot > .dwe-float-dock-button:not([data-dwe-shortcut-flight-target])
) {
  --dwe-shortcut-backdrop-opacity: 1;
  --dwe-shortcut-backdrop-visibility: visible;
  --dwe-shortcut-backdrop-hide-delay: 0s;
}
@media (prefers-reduced-motion: no-preference) {
  .dwe-sidebar-header-controls[data-dwe-shortcut-backdrop]::before {
    transition: opacity 220ms ease-out, visibility 0s var(--dwe-shortcut-backdrop-hide-delay, 220ms);
  }
}

[data-sidebar-right-panel="fullscreen"]:not([data-dwe-overlay])[data-sidebar-right-open] {
  box-sizing: border-box; padding-left: var(--dwe-fullscreen-rail);
}
[data-sidebar-right-panel="fullscreen"][data-sidebar-right-open] [data-dockkit-column="0"][data-dockkit-pane] {
  border-top-left-radius: 0 !important;
}
[data-sidebar-right-panel="fullscreen"]:not([data-dwe-overlay])[data-sidebar-right-open]::before {
  content: ''; position: absolute; inset: 0 auto 0 0; width: var(--dwe-fullscreen-rail);
  border-right: .5px solid var(--dsw-alias-border-l4, var(--dwe-line));
  box-sizing: border-box; background: var(--dsw-alias-bg-base, Canvas);
  pointer-events: auto; z-index: calc(var(--dsh-dockkit-dock-layer, 40) - 1);
}
.dwe-sidebar-header-controls[data-dwe-shortcuts-fullscreen] {
  --dwe-rail-top: calc(var(--dwe-window-content-top, 0px) + 48 * var(--dwe-u));
  --dwe-shortcut-backdrop-left: var(--dwe-shortcut-panel-left, 0px);
  --dwe-shortcut-backdrop-edge: auto;
  left: calc(var(--dwe-shortcut-panel-left, 0px) + 32 * var(--dwe-u));
  right: auto; top: var(--dwe-rail-top);
  max-height: calc(100dvh - var(--dwe-rail-top) - 8px);
}
html[data-platform="darwin"]:not([data-fullscreen]) .dwe-sidebar-header-controls[data-dwe-shortcuts-fullscreen] {
  --dwe-rail-top: calc(var(--dsh-frame-top-clearance, 48px) + 48 * var(--dwe-u));
}
@property --dwe-fullscreen-rail-offset { syntax: "<length>"; inherits: false; initial-value: 0px; }
[data-dwe-sidebar-fullscreen-enter]::before,
[data-dwe-sidebar-fullscreen-enter]::after { --dwe-fullscreen-rail-offset: inherit; }
[data-dwe-sidebar-fullscreen-enter]::before,
[data-dwe-sidebar-fullscreen-enter]::after {
  animation: dwe-fullscreen-edge-enter 330ms cubic-bezier(.16, 1, .3, 1) backwards;
}
body:has([data-dwe-sidebar-fullscreen-enter]) .dwe-sidebar-header-controls[data-dwe-shortcuts-fullscreen] {
  animation: dwe-fullscreen-rail-enter 330ms cubic-bezier(.16, 1, .3, 1) backwards;
}
[data-dwe-sidebar-fullscreen-exit] :is([data-dockkit-host="dock"], [data-dockkit-empty], [data-dockkit-divider]):not([hidden]) {
  visibility: visible !important; transform: none;
}
[data-dwe-sidebar-fullscreen-exit] :is([data-dockkit-host="dock"], [data-dockkit-empty], [data-dockkit-divider]) * {
  pointer-events: none !important;
}
@keyframes dwe-fullscreen-edge-enter {
  from { translate: var(--dwe-fullscreen-rail-offset) 0; }
  to { translate: 0 0; }
}
@keyframes dwe-fullscreen-rail-enter {
  from { left: calc(var(--dwe-shortcut-panel-left, 0px) + 32 * var(--dwe-u) + var(--dwe-fullscreen-rail-offset)); }
  to { left: calc(var(--dwe-shortcut-panel-left, 0px) + 32 * var(--dwe-u)); }
}
.dwe-sidebar-header-controls[hidden] { display: none; }
.dwe-sidebar-header-controls[data-dwe-shortcuts-detached]:not([data-dwe-shortcuts-fullscreen]) .dwe-shortcut-extensions { display: none; }
/* Position the host Turn Navigator itself, including its markers and preview. */
nav[class$="_frame"]:has(> div > div[class$="_marks"]) { left: 12px !important; right: auto !important; }
nav[class$="_frame"]:has(> div > div[class$="_marks"]) button[data-index]::before {
  left: 0; right: auto; transform-origin: left center;
}
nav[class$="_frame"]:has(> div > div[class$="_marks"]) button[data-index]:focus-visible::after { inset: 0 auto 0 0; }
nav[class$="_frame"]:has(> div > div[class$="_marks"]) > [role="tooltip"] {
  left: calc(100% + 10px); right: auto;
}
[data-conversation-header-corner]:not(:first-child):has([data-sidebar-right-expand]:not(:disabled, [data-dwe-header-proxied]))::before {
  content: ''; flex: 0 0 1px; height: 15px; margin-inline-end: 6px;
  background: #D6D6D6;
}
.dwe-sidebar-header-controls > button, .dwe-sidebar-header-controls .dwe-extension-button,
.dwe-float-dock-button, .dwe-float-dock-more, .dwe-pane-control {
  --dwe-floating-tool-background: color-mix(in srgb, var(--dwe-tool-state-background, var(--dwe-tool-background)) var(--dwe-floating-tool-fill), transparent);
  display: grid; place-items: center; flex: none; box-sizing: border-box; padding: 0;
  inline-size: var(--dwe-tool-size); block-size: var(--dwe-tool-size);
  border: 1px solid var(--dwe-line); border-radius: var(--dwe-ui-radius);
  background: var(--dwe-floating-tool-background);
  backdrop-filter: blur(var(--dwe-floating-tool-blur));
  color: #64696E; cursor: pointer;
}
.dwe-sidebar-header-controls:has(> .dwe-preview-float-dock[data-dwe-shortcut-labels-open],
  > .dwe-preview-float-dock > [data-dwe-shortcut-keyboard-focus]):not(:has(> .dwe-preview-float-dock > [data-dwe-float-dragging])) {
  --dwe-expanded-rail-shadow: var(--dwe-floating-tool-shadow);
}
.dwe-sidebar-header-controls :is(.dwe-float-dock-button, .dwe-float-dock-more, .dwe-extension-button),
.dwe-sidebar-header-controls > button { box-shadow: var(--dwe-expanded-rail-shadow, none); }
:is(.dwe-sidebar-header-controls > button, .dwe-sidebar-header-controls .dwe-extension-button,
  .dwe-sidebar-header-controls .dwe-float-dock-more):is(:hover, :focus-visible) {
  box-shadow: var(--dwe-floating-tool-shadow);
}
.dwe-sidebar-header-controls > button[hidden] { display: none; }
[data-dwe-split-pane-strip] > :is([data-dockkit-split-control], [data-dockkit-split-button]) { display: none; }
.dwe-pane-control { -webkit-app-region: no-drag; box-shadow: var(--dwe-floating-tool-shadow); }
.dwe-pane-control[hidden] { display: none; }
@media (prefers-reduced-motion: no-preference) {
  .dwe-pane-control { transition: opacity 150ms ease-out; }
  @starting-style { .dwe-pane-control { opacity: 0; } }
}
.dwe-sidebar-header-controls button:disabled, .dwe-pane-control:disabled { color: #C0C2C4; }
body[data-ds-dark-theme] :is(.dwe-sidebar-header-controls button, .dwe-pane-control) { color: #C0C2C4; }
body[data-ds-dark-theme] .dwe-sidebar-header-controls button:disabled { color: #64696E; }
:is(.dwe-sidebar-header-controls > button, .dwe-shortcut-extensions .dwe-extension-button, .dwe-float-dock-more, .dwe-pane-control) > svg {
  display: block; width: var(--dwe-shortcut-icon-size, 16px); height: var(--dwe-shortcut-icon-size, 16px);
}
.dwe-shortcut-extensions { display: contents; }
.dwe-extension-group { display: flex; flex: none; align-items: center; gap: 2px; }
.dwe-sidebar-header-controls .dwe-extension-group {
  flex-direction: column; gap: 3px; max-height: 45vh; overflow-y: auto; scrollbar-width: none;
  padding: 8px; margin: -8px;
}
.dwe-extension-button { --dwe-icon-ink: currentColor; }
:is(.dwe-sidebar-header-controls button, .dwe-pane-control):focus-visible { outline: 2px solid var(--dwe-accent); outline-offset: -2px; }
[data-dwe-float-backdrop-host] { isolation: isolate; }
/* The fullscreen rail is panel padding, outside the dock's clip. Its
   backdrop follows the moving rail edge, below the live shortcut buttons. */
[data-sidebar-right-panel="fullscreen"][data-sidebar-right-open]::after,
[data-sidebar-right-panel] :is([data-dockkit-host="dock"], [data-dockkit-empty])::after {
  content: ''; position: absolute; inset: 0; z-index: 50; pointer-events: none;
  background-color: transparent; backdrop-filter: blur(0); visibility: hidden;
}
[data-sidebar-right-panel="fullscreen"][data-sidebar-right-open]::after {
  right: auto; width: var(--dwe-fullscreen-rail);
}
/* Keep the same backdrop root after the fullscreen reveal finishes.
   Dropping from inset(0) to none changes which pixels the blur samples
   beyond the left rail and the top edge of the tab strip. */
[data-sidebar-right-panel="fullscreen"][data-dwe-float-sidebar-backdrop]
  :is([data-dockkit-host="dock"], [data-dockkit-empty]) { clip-path: inset(0); }
[data-sidebar-right-panel="fullscreen"][data-sidebar-right-open][data-dwe-float-sidebar-backdrop]::after,
[data-dwe-float-sidebar-backdrop] :is([data-dockkit-host="dock"], [data-dockkit-empty])::after {
  background-color: rgb(var(--dwe-backdrop-rgb) / 20%); backdrop-filter: blur(6px);
  visibility: visible;
}
[data-dwe-float-sidebar-backdrop] :is([data-dockkit-host="dock"], [data-dockkit-empty])::after { pointer-events: auto; }
.dwe-preview-float-backdrop {
  position: fixed; inset: var(--dwe-window-content-top, 0px) 0 0;
  z-index: calc(var(--dsh-dockkit-float-layer, 60) - 2);
  clip-path: inset(0 var(--dwe-float-backdrop-right-gap, 0px) 0 0);
  pointer-events: none; visibility: hidden;
  background-color: transparent; backdrop-filter: blur(0); touch-action: none; outline: none;
}
html[data-platform="darwin"]:not([data-fullscreen]) .dwe-preview-float-backdrop {
  --dwe-window-content-top: var(--dsh-frame-top-clearance, 48px);
}
.dwe-preview-float-backdrop[data-dwe-float-backdrop-visible]:not([data-dwe-float-sidebar-only]) {
  background-color: rgb(from var(--dwe-shortcut-tint-near) r g b / var(--dwe-shortcut-tint-strength));
  backdrop-filter: blur(6px); visibility: visible; pointer-events: auto;
}
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-dwe-motion-off]) .dwe-preview-float-backdrop:not([data-dwe-float-sidebar-only]),
  :root:not([data-dwe-motion-off]) [data-sidebar-right-panel="fullscreen"][data-sidebar-right-open]::after,
  :root:not([data-dwe-motion-off]) [data-sidebar-right-panel] :is([data-dockkit-host="dock"], [data-dockkit-empty])::after {
    transition: backdrop-filter 220ms ease-out, background-color 220ms ease-out, visibility 0s 220ms;
  }
  :root:not([data-dwe-motion-off]) .dwe-preview-float-backdrop[data-dwe-float-backdrop-visible]:not([data-dwe-float-sidebar-only]),
  :root:not([data-dwe-motion-off]) [data-sidebar-right-panel="fullscreen"][data-sidebar-right-open][data-dwe-float-sidebar-backdrop]::after,
  :root:not([data-dwe-motion-off]) [data-sidebar-right-panel][data-dwe-float-sidebar-backdrop]
    :is([data-dockkit-host="dock"], [data-dockkit-empty])::after {
    transition-delay: 0s;
  }
  @starting-style {
    :root:not([data-dwe-motion-off]) .dwe-preview-float-backdrop[data-dwe-float-backdrop-visible]:not([data-dwe-float-sidebar-only]),
    :root:not([data-dwe-motion-off]) [data-sidebar-right-panel="fullscreen"][data-sidebar-right-open][data-dwe-float-sidebar-backdrop]::after,
    :root:not([data-dwe-motion-off]) [data-dwe-float-sidebar-backdrop] :is([data-dockkit-host="dock"], [data-dockkit-empty])::after {
      background-color: transparent; backdrop-filter: blur(0);
    }
  }
}
html[data-windows-titlebar]:not([data-fullscreen]) :is([data-dwe-file-preview-float], .dwe-sidebar-header-controls, .dwe-preview-float-backdrop) {
  --dwe-window-content-top: var(--dsh-windows-titlebar-height, 36px);
}
.dwe-preview-float-dock { display: grid; width: 100%; gap: 3px; }
.dwe-preview-float-dock:empty { display: none; }
.dwe-float-dock-more { opacity: 0; pointer-events: none; -webkit-app-region: no-drag; }
:is(.dwe-sidebar-header-controls, .dwe-preview-float-dock):hover .dwe-float-dock-more,
.dwe-float-dock-more:is(:focus-visible, [aria-expanded="true"]) {
  opacity: 1; pointer-events: auto;
}
.dwe-float-dock-more:focus-visible { outline: 2px solid var(--dwe-accent); outline-offset: -2px; }
.dwe-float-dock-slot {
  --dwe-float-label-gap: 6px;
  --dwe-float-label-close-width: 26px;
  --dwe-float-slot-hover-scale: 1.1;
  --dwe-shortcut-zoom-duration: 160ms;
  --dwe-float-shortcut-surface: var(--dwe-file-shortcut-background);
  width: var(--dwe-tool-size); height: var(--dwe-tool-size); position: relative;
}
.dwe-float-dock-slot:is([data-dwe-float-collapsing], :has(> .dwe-float-dock-button:is([aria-pressed="true"], [data-dwe-shortcut-retracting]))) {
  --dwe-float-shortcut-surface: var(--dwe-file-shortcut-active);
}
.dwe-float-dock-slot:has(> [data-dwe-context-selected]) {
  --dwe-float-shortcut-surface: var(--dwe-file-shortcut-active);
}
.dwe-float-dock-button {
  position: absolute; z-index: 1; right: 0; top: 0; display: grid; place-items: center;
  width: var(--dwe-tool-size); overflow: hidden;
  background-color: var(--dwe-float-shortcut-surface); border-color: var(--dwe-file-shortcut-border);
  backdrop-filter: none;
  touch-action: none; -webkit-app-region: no-drag;
}
.dwe-preview-float-dock:not([data-dwe-shortcut-hover-handoff]) > .dwe-float-dock-slot:not([data-dwe-float-dragging], [data-dwe-shortcut-row-ghost]):hover,
.dwe-float-dock-slot:not([data-dwe-float-dragging]):is([data-dwe-shortcut-keyboard-focus], [data-dwe-shortcut-motion-hover]) {
  --dwe-float-label-scale: var(--dwe-float-slot-hover-scale);
  --dwe-tile-opacity: 1;
  --dwe-tile-delay: 50ms;
  --dwe-tile-scale: 1;
  --dwe-float-label-actions-size: var(--dwe-float-label-close-width);
  --dwe-float-label-close-visibility: visible;
  z-index: 1;
}
.dwe-float-dock-slot[data-dwe-shortcut-row-ghost] { pointer-events: none; z-index: 2; }
.dwe-float-dock-close-hit { position: fixed; z-index: 3; cursor: pointer; -webkit-app-region: no-drag; }
.dwe-float-dock-file-icon {
  position: absolute; inset-block: 0; right: 0; width: calc(var(--dwe-tool-size) - 2px);
  display: grid; place-items: center; pointer-events: none;
}
.dwe-float-dock-label {
  --dwe-float-label-available: calc(var(--dwe-shortcut-available-width, 100vw - 16px) - var(--dwe-tool-size) - var(--dwe-float-label-gap));
  position: absolute; right: calc(100% + var(--dwe-float-label-gap)); top: 0;
  box-sizing: border-box; width: max-content; height: var(--dwe-tool-size);
  display: flex; align-items: center;
  border: 1px solid var(--dwe-file-shortcut-border); border-radius: var(--dwe-ui-radius);
  background: var(--dwe-float-shortcut-surface); box-shadow: var(--dwe-floating-tool-shadow);
  font: var(--dsh-content-font-size-secondary, 13px)/calc(var(--dwe-tool-size) - 2px) system-ui, sans-serif;
  color: var(--dwe-preview-tool-color); opacity: 0; visibility: hidden; pointer-events: none;
  transform: translateX(4px); scale: var(--dwe-float-label-scale, 1); transform-origin: right center;
}
.dwe-float-dock-label::after {
  content: ''; position: absolute; top: 0; bottom: 0; left: 100%;
  width: calc(var(--dwe-float-label-gap) + 2px);
}
.dwe-sidebar-header-controls[data-dwe-shortcuts-fullscreen] .dwe-float-dock-label {
  --dwe-float-label-available: calc(100vw - var(--dwe-shortcut-panel-left, 0px) - var(--dwe-fullscreen-rail));
  right: auto; left: calc(100% + var(--dwe-float-label-gap));
  transform: translateX(-4px); transform-origin: left center;
}
.dwe-sidebar-header-controls[data-dwe-shortcuts-fullscreen] .dwe-float-dock-label::after { left: auto; right: 100%; }
.dwe-float-dock-slot[data-dwe-music] .dwe-float-dock-label {
  --dwe-play-space: 19px; isolation: isolate; user-select: none;
}
.dwe-shortcut-progress {
  position: absolute; inset: 2px; z-index: -1; pointer-events: none;
  overflow: hidden; border-radius: calc(var(--dwe-ui-radius) - 2px);
}
.dwe-shortcut-progress > span { display: block; height: 100%; background: #ffdeea; border-radius: inherit; }
body[data-ds-dark-theme] .dwe-shortcut-progress > span { background: rgb(255 75 139 / 24%); }
.dwe-float-dock-label .dwe-shortcut-play {
  flex: none; display: grid; place-items: center; width: 22px; height: 22px;
  margin-inline: 2px -5px; padding: 0; border: 0; border-radius: 5px; background: none;
  color: var(--dwe-music-ink-source); cursor: pointer; -webkit-app-region: no-drag;
}
.dwe-float-dock-label .dwe-shortcut-play:is(:hover, :active) { background: color-mix(in srgb, currentColor 9%, transparent); }
.dwe-shortcut-play:focus-visible { outline: 2px solid var(--dwe-accent); outline-offset: -2px; }
.dwe-shortcut-play > svg { pointer-events: none; }
.dwe-float-dock-label-content {
  display: flex; align-items: center; gap: 6px; padding-inline: 8px; overflow: hidden; min-width: 0;
  box-sizing: border-box;
  max-width: max(0px, calc(var(--dwe-float-label-available) / var(--dwe-float-slot-hover-scale) - var(--dwe-float-label-close-width) - var(--dwe-play-space, 0px) - 2px));
}
.dwe-float-dock-label-content > svg { flex: none; }
.dwe-float-dock-label-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dwe-float-dock-label-actions {
  flex: none; inline-size: var(--dwe-float-label-actions-size, 0px); overflow: hidden;
  visibility: var(--dwe-float-label-interactive, hidden);
}
.dwe-float-dock-label-close {
  --dwe-icon-ink: currentColor;
  display: grid; place-items: center; width: calc(var(--dwe-float-label-close-width) - 4px); height: 22px;
  padding: 0; margin-inline-end: 4px; border: 0; border-radius: 5px; background: none;
  color: inherit; cursor: pointer; -webkit-app-region: no-drag;
}
.dwe-sidebar-header-controls[data-dwe-shortcuts-fullscreen] .dwe-shortcut-play { order: 1; margin-inline: -5px 2px; }
.dwe-sidebar-header-controls[data-dwe-shortcuts-fullscreen] .dwe-float-dock-label-actions { order: -1; }
.dwe-sidebar-header-controls[data-dwe-shortcuts-fullscreen] .dwe-float-dock-label-close { margin-inline: 4px 0; }
.dwe-float-dock-label-close:is(:hover, :active) { background: var(--dwe-tool-hover); }
.dwe-float-dock-label-close > svg { pointer-events: none; }
.dwe-preview-float-dock:is([data-dwe-shortcut-labels-open], :has(> [data-dwe-shortcut-keyboard-focus])):not(:has(> [data-dwe-float-dragging]))
  > .dwe-float-dock-slot > .dwe-float-dock-button:not([data-dwe-shortcut-flight-target]) + .dwe-float-dock-label {
  --dwe-float-label-interactive: var(--dwe-float-label-close-visibility, hidden);
  opacity: 1; visibility: visible; pointer-events: auto; transform: translateX(0); transition-delay: 0s;
}
.dwe-shortcut-thumbnail {
  position: absolute; display: grid; align-items: center; justify-items: start;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  left: calc(100% + 9px); top: 0; width: var(--dwe-tile-width, 160px); height: var(--dwe-tile-height, 108px);
  pointer-events: none; user-select: none; opacity: 0; scale: .92; transform-origin: left center;
}
[data-dwe-hide-thumbnails] .dwe-shortcut-thumbnail { display: none; }
[data-dwe-shortcuts-fullscreen] .dwe-shortcut-thumbnail {
  left: auto; right: calc(100% + 9px); justify-items: end; transform-origin: right center;
}
.dwe-shortcut-tile {
  display: block; position: relative; overflow: hidden; border-radius: var(--dwe-ui-radius);
  background: var(--dwe-file-shortcut-background); box-shadow: var(--dwe-floating-tool-shadow);
}
.dwe-shortcut-tile::after {
  content: ''; position: absolute; inset: 0; border: 1px solid var(--dwe-file-shortcut-border);
  border-radius: inherit;
}
.dwe-shortcut-tile img { display: block; max-width: var(--dwe-tile-width, 160px); max-height: var(--dwe-tile-height, 108px); }
.dwe-shortcut-video-mark {
  display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%;
  position: absolute; left: 6px; bottom: 6px; background: rgb(0 0 0 / 48%); color: white;
}
.dwe-preview-float-dock:is([data-dwe-shortcut-labels-open], :has(> [data-dwe-shortcut-keyboard-focus])):not(:has(> [data-dwe-float-dragging]))
  > .dwe-float-dock-slot:not([data-dwe-shortcut-row-ghost]) > .dwe-float-dock-button:not([data-dwe-shortcut-flight-target])
  ~ .dwe-shortcut-thumbnail[data-placed]:has(img[data-ready]) {
  opacity: var(--dwe-tile-opacity, 0); scale: var(--dwe-tile-scale, .92);
  transition-delay: var(--dwe-tile-delay, 0s);
}
.dwe-float-dock-button:focus-visible:not([data-dwe-context-selected]) { outline: 2px solid var(--dwe-accent); outline-offset: -2px; }
.dwe-float-dock-button { transform: scale(var(--dwe-float-label-scale, 1)); }
.dwe-float-dock-more:is(:hover, :focus-visible, :active, [aria-expanded="true"]) {
  --dwe-tool-state-background: var(--dwe-tool-hover);
}
.dwe-float-dock-slot[data-dwe-float-dragging] > button { opacity: 0; }
.dwe-float-dock-slot[data-dwe-float-insert]::after {
  content: ''; position: absolute; left: 0; right: 0; height: 2px; border-radius: 2px;
  background: var(--dwe-accent); pointer-events: none; z-index: 2;
}
.dwe-float-dock-slot[data-dwe-float-insert="before"]::after { top: -2px; }
.dwe-float-dock-slot[data-dwe-float-insert="after"]::after { bottom: -2px; }
@media (prefers-reduced-motion: no-preference) {
  .dwe-float-dock-button { transition: background-color 100ms ease-out, transform 160ms ease-out, box-shadow 160ms ease-out; }
  :root:not([data-dwe-motion-off]) :is(.dwe-sidebar-header-controls > button, .dwe-sidebar-header-controls .dwe-extension-button) {
    transition: opacity 150ms ease-out, box-shadow 160ms ease-out;
  }

  .dwe-shortcut-thumbnail {
    transition: opacity var(--dwe-shortcut-zoom-duration) ease-out, scale var(--dwe-shortcut-zoom-duration) ease-out;
  }
  .dwe-float-dock-label {
    transition: transform 360ms cubic-bezier(.25, .7, .35, 1), scale var(--dwe-shortcut-zoom-duration) ease-out, background-color 100ms ease-out,
      opacity 280ms ease-out, visibility 0s 280ms;
  }
  .dwe-float-dock-label-actions { transition: inline-size 180ms ease-in-out; }
  .dwe-float-dock-more { transition: opacity 150ms ease-out, box-shadow 160ms ease-out; }
}
:root[data-dwe-motion-off] .dwe-float-dock-slot { --dwe-float-slot-hover-scale: 1; }
:root[data-dwe-motion-off] :is(.dwe-float-dock-button, .dwe-float-dock-label,
  .dwe-float-dock-label-actions, .dwe-float-dock-more, .dwe-shortcut-thumbnail),
:root[data-dwe-motion-off] .dwe-sidebar-header-controls[data-dwe-shortcut-backdrop]::before {
  transition: none;
}
:root[data-dwe-motion-off] .dwe-sidebar-header-controls[data-dwe-shortcut-backdrop]::before { backdrop-filter: none; }
.dwe-file-dialog { overflow-wrap: anywhere; }
.dwe-file-mark > :not([data-file-type-mark]),
.dwe-file-language:not(:has(> svg[viewBox="0 0 20 20"])),
.dwe-file-language:has(> svg[viewBox="0 0 20 20"]) + .dwe-file-mark { display: none; }
.dwe-file-mark > [data-file-type-mark] { color: var(--dsw-static-neutral-00, white); }
.dwe button:where(:not(.dwe-tool), .dwe-preview-name > .dwe-tool):hover:not(:disabled) { background: var(--dwe-hover); }
.dwe button:disabled { opacity: .4; }
.dwe :is(.dwe-address-bar, .dwe-toolbar, .dwe-status-bar) { --dwe-resting-tool-background: transparent; }
.dwe button.dwe-tool:where(:not(.dwe-preview-name > .dwe-tool)) {
  background: var(--dwe-tool-state-background, var(--dwe-resting-tool-background, var(--dwe-tool-background))); cursor: pointer;
}
:is(.dwe button.dwe-tool:where(:not(.dwe-preview-name > .dwe-tool)), .dwe-sidebar-header-controls button):is([aria-pressed="true"], [aria-expanded="true"]):not(:disabled) {
  --dwe-tool-state-background: var(--dwe-tool-active);
}
:is(.dwe button.dwe-tool:where(:not(.dwe-preview-name > .dwe-tool)), .dwe-sidebar-header-controls button, .dwe-pane-control):is(:hover, :active):not(:disabled) {
  --dwe-tool-state-background: var(--dwe-tool-hover);
}
:is(.dwe button.dwe-tool, .dwe-sidebar-header-controls button):disabled { cursor: default; }
.dwe-favorites {
  --dwe-blue: var(--dwe-accent, #4176E6);
  position: absolute; z-index: 4; display: flex; flex-direction: column; box-sizing: border-box;
  width: min(256px, 100% - 8px); max-height: min(250px, 50vh); overflow: hidden;
  color: var(--dsw-alias-label-primary, CanvasText); font-size: 13px;
}
.dwe-file-menu > [data-dwe-favorites-column] {
  position: fixed; z-index: 1; display: flex; width: min(256px, 100vw - 8px);
  max-height: min(320px, 100dvh - 8px); outline: none;
}
[data-dwe-favorites-column] > .dwe-favorites {
  position: relative; width: 100%; max-height: inherit; min-height: 0;
}
.dwe-favorites header {
  display: flex; align-items: center; justify-content: space-between; gap: 6px; flex: none;
  padding: 2px 4px 5px 8px; margin-bottom: 3px; min-height: 28px;
  border-bottom: .5px solid var(--dsw-alias-border-l2, var(--dwe-line));
}
.dwe-favorites header strong { font-size: 13px; font-weight: 600; white-space: nowrap; }
.dwe-favorites[data-editing] header { justify-content: flex-start; gap: 2px; }
.dwe-favorites ul { list-style: none; margin: 0; padding: 0; overflow: auto; }
.dwe-favorites li { position: relative; display: flex; align-items: center; gap: 4px; }
.dwe-favorites li[data-dwe-favorite-drop]::after {
  content: ''; position: absolute; inset-inline: 4px; height: 2px; background: var(--dwe-blue); pointer-events: none;
}
.dwe-favorites li[data-dwe-favorite-drop='before']::after { top: 0; }
.dwe-favorites li[data-dwe-favorite-drop='after']::after { bottom: 0; }
.dwe-favorite-location {
  display: flex; flex: 1; min-width: 0; align-items: center; gap: 7px; text-align: start;
  min-height: var(--dwe-file-row-size); padding: 0 var(--dwe-file-icon-inset); border-radius: var(--dwe-ui-radius);
}
.dwe-favorite-location svg { flex: none; }
.dwe-favorites[data-editing] li, .dwe-favorites[data-editing] .dwe-favorite-location { cursor: grab; }
.dwe-favorites[data-editing] .dwe-favorite-location:active { cursor: grabbing; }
.dwe-favorites[data-editing] .dwe-favorite-location::before {
  content: ''; flex: 0 0 2px; height: 8px; border-radius: 1px; pointer-events: none;
  background: var(--dsw-alias-label-tertiary, #777); opacity: .5;
}
.dwe-favorite-text { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.dwe-favorites p { opacity: .72; }
.dwe-favorites p { margin: 3px 6px 6px; font-size: 12px; }
.dwe-favorites-exit { margin-inline-start: auto; }
.dwe-clear-favorites, .dwe-favorites-exit { padding: 3px 6px; }
.dwe-tool.dwe-expanding-tool {
  display: flex; align-items: center; justify-content: flex-start;
  width: max-content; min-width: var(--dwe-tool-size); height: var(--dwe-tool-size);
  flex: none; white-space: nowrap; border: 1px solid var(--dwe-path-surface);
}
.dwe-expanding-icon {
  display: grid; place-items: center; flex: none; width: calc(var(--dwe-tool-size) - 2px); height: 100%;
}
.dwe-expanding-label {
  display: grid; grid-template-columns: 0fr; padding-inline-end: 0;
  transition: grid-template-columns var(--dwe-expand-duration, 0s) ease,
    padding-inline-end var(--dwe-expand-duration, 0s) ease;
}
.dwe-expanding-label > span { min-width: 0; overflow: hidden; }
.dwe-expanding-tool:is([data-dwe-label-display="expanded"], [data-dwe-label-display="auto"]:is(:hover, :focus-visible):not(:disabled))
  .dwe-expanding-label {
  grid-template-columns: 1fr; padding-inline-end: 8px;
}
.dwe-expanding-tool[data-dwe-label-display="auto"]:hover:not(:focus-visible, :disabled) .dwe-expanding-label {
  transition-delay: var(--dwe-hover-delay);
}
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-dwe-motion-off]) .dwe-expanding-label { --dwe-expand-duration: 130ms; }
}
.dwe-search-bar {
  display: flex; flex: none; align-items: center; gap: 4px; min-width: 0;
  margin: 4px var(--dwe-panel-inset);
  --dwe-resting-tool-background: transparent;
  --dwe-search-hover: color-mix(in srgb, currentColor 8%, transparent);
}
.dwe-search {
  display: flex; flex: 1; align-items: center; gap: 3px; min-width: 0; height: 30px;
  padding-inline: 7px 3px; border-radius: var(--dwe-ui-radius);
  background: var(--dwe-tint);
}
.dwe-search > svg { flex: none; opacity: .7; }
.dwe-search input, .dwe-search input:focus {
  flex: 1; min-width: 0; appearance: none; border: 0; padding: 0 3px;
  outline: none; box-shadow: none; font: inherit; color: inherit; background: transparent;
}
.dwe .dwe-search-bar button {
  display: inline-flex; align-items: center; justify-content: center; gap: 2px; height: 24px;
  border: none; border-radius: 6px; padding: 0 5px; white-space: nowrap; font-size: 12px;
  cursor: pointer; background: transparent; box-shadow: none;
}
.dwe .dwe-search-scope { flex: 0 1 auto; min-width: 0; width: max-content; max-width: max(36px, min(64%, calc(100% - 94px))); }
.dwe-search-scope > span { overflow: hidden; text-overflow: ellipsis; }
.dwe-search-scope > svg { transform: rotate(90deg); }
.dwe-search-scope[aria-expanded="true"] > svg { transform: rotate(-90deg); }
.dwe .dwe-search-bar .dwe-exit-search { flex: none; height: 28px; }
.dwe .dwe-search-bar button.dwe-tool { flex: 0 0 24px; width: 24px; padding: 0; }
.dwe .dwe-search-bar button:is(:hover,:active,[aria-expanded="true"]):not(:disabled) {
  background: var(--dwe-search-hover);
}
.dwe .dwe-search-bar button:focus-visible {
  outline: 1px solid currentColor; outline-offset: -1px; background: var(--dwe-search-hover);
}
.dwe-file-menu[data-dwe-menu="search-scope"] { min-width: 0; width: max-content; max-width: min(340px, 100vw - 8px); }
.dwe-file-menu[data-dwe-menu="search-scope"] button { min-height: 30px; padding-block: 4px; font-size: 12px; }
.dwe-file-menu[data-dwe-menu="search-scope"] button > span { white-space: nowrap; }
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-dwe-motion-off]) :is(.dwe-search, .dwe-search-bar button) { transition: background-color 120ms ease-out; }
  :root:not([data-dwe-motion-off]) .dwe-search-scope > svg { transition: transform 120ms ease-out; }
}
.dwe-row.dwe-search-hit {
  display: flex; align-items: center; gap: 7px;
  box-sizing: border-box; padding: 4px 8px 4px var(--dwe-file-icon-inset);
  height: var(--dwe-hit-height); line-height: 17px;
}
.dwe-search-hit > svg { flex: none; }
.dwe-search-hit > span { display: grid; min-width: 0; }
.dwe-search-hit > span > * { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.dwe-search-hit small { opacity: .68; }
.dwe-address {
  display: flex; align-items: center; flex: 1; min-width: 0;
}
.dwe-address input {
  flex: 1; min-width: 0; border: 0; padding: 3px 7px; outline: none;
  background: transparent; color: inherit; font: inherit;
}
.dwe-path-field {
  display: flex; align-items: center; flex: 1; min-width: 0; height: 28px;
  gap: 1px; border: 1px solid var(--dwe-path-surface); border-radius: var(--dwe-ui-radius);
  color: var(--dwe-path-muted); background: transparent;
}
.dwe-path-field:not([data-editing]):is(:hover, :has(:focus-visible)) {
  color: var(--dwe-path-hover-muted); background: var(--dwe-path-surface);
}
.dwe-path-field[data-editing] {
  border-color: var(--dwe-blue); background: var(--dwe-tint);
  color: var(--dsw-alias-label-primary, CanvasText);
}
@media (hover: hover) {
  .dwe-path-field { position: relative; }
  .dwe-path-field:not(:hover) > [data-dwe-tool="star"]:not(:focus-visible) {
    position: absolute; inset-inline-end: 0; opacity: 0; pointer-events: none;
  }
}
.dwe-path {
  display: flex; align-items: center; align-self: stretch; flex: 1; min-width: 0;
  gap: 1px; white-space: nowrap; overflow: auto; scrollbar-width: none;
}
.dwe-path button, .dwe-crumb { display: flex; align-items: center; gap: 4px; flex: none; }
.dwe-path button { padding: 3px 6px; }
.dwe .dwe-path button:hover:not(:disabled) { background: transparent; }
.dwe .dwe-path-field:is(:hover, :has(:focus-visible)) .dwe-path button:is([aria-current], :hover, :focus-visible):not(:disabled) {
  color: var(--dsw-alias-label-primary, CanvasText);
}
.dwe-path button[aria-current] { font-weight: 600; }
.dwe-crumb > svg { width: 12px; --dwe-icon-muted: currentColor; }
.dwe-folder-content {
  position: relative; display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; overflow: hidden;
}
.dwe-file-menu[data-dwe-menu="more"][data-dwe-closing] { opacity: 0; pointer-events: none; }
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-dwe-motion-off]) .dwe-file-menu[data-dwe-menu="more"] {
    transition: opacity 140ms ease-out;
  }
  @starting-style {
    :root:not([data-dwe-motion-off]) .dwe-file-menu[data-dwe-menu="more"] { opacity: 0; }
  }
}
/* Keep the scrollbar and glass at the edge. Search retains the wider inset. */
.dwe-list {
  --dwe-hit-height: 42px;
  --dwe-file-gutter: 24px;
  /* The delayed preview locks min-height to clientHeight, including the dock's bottom inset. */
  box-sizing: border-box;
  flex: 1 1 auto; min-height: 0; overflow: auto;
}
.dwe-list > :is(.dwe-head, .dwe-entries, .dwe-new-folder) { padding-inline: min(var(--dwe-file-gutter), 20%); }
.dwe-list > .dwe-entries[data-dwe-search-results] { padding-inline: min(calc(2 * var(--dwe-tool-size)), 20%); }
.dwe-entries > li, .dwe-batch > ul > li { min-width: 0; overflow: clip; }
.dwe-batch > ul { list-style: none; margin: 0; padding: 0; }
/* A parked folder is moved as a single connected tree. Defer offscreen
   descendants while retaining every list item for selection and focus. */
.dwe-entries[data-dwe-long-list] > li {
  content-visibility: auto; contain-intrinsic-block-size: auto calc(var(--dwe-file-row-size) * var(--dwe-batch-size, 1));
}
.dwe-grid[data-dwe-long-list] > li {
  contain-intrinsic-block-size: auto max(99px, calc(77px + 2lh));
}
.dwe-list[data-dwe-selecting] { user-select: none; cursor: default; }
.dwe-marquee {
  position: absolute; pointer-events: none; z-index: 3; box-sizing: border-box;
  border: 1px solid var(--dwe-blue); border-radius: 3px;
  background: color-mix(in srgb, var(--dwe-blue) 13%, transparent);
}
.dwe-columns { display: grid; grid-template-columns: minmax(0, 1fr) 94px 70px; align-items: center; }
.dwe-columns > span { padding-inline: 8px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dwe-head {
  position: sticky; top: 0; z-index: 1; padding: 5px var(--dwe-panel-inset); font-size: 12px;
  padding-block-end: 6px;
}
.dwe-head > span { color: color-mix(in srgb, currentColor 80%, transparent); }
.dwe-head > span:first-of-type { padding-inline-start: 0; }
.dwe-head span + span { border-inline-start: 1px solid var(--dwe-line); }
.dwe-columns > span:last-child { text-align: end; }
.dwe-entries { list-style: none; margin: 0; padding: 3px var(--dwe-panel-inset); }
.dwe-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 106px), 1fr));
  gap: 4px; padding-block: 8px;
}
.dwe-row { width: 100%; text-align: start; padding: 0; min-height: var(--dwe-file-row-size); user-select: none; }
.dwe-row.dwe-columns > .dwe-name { padding-inline-start: var(--dwe-file-icon-inset); }
.dwe .dwe-tile { border-radius: var(--dwe-ui-radius); min-height: 99px; height: 100%; padding: 6px 5px; text-align: center; }
.dwe-tile .dwe-name { flex-direction: column; gap: 5px; }
.dwe-thumbnail {
  position: relative; display: grid; place-items: center; inline-size: 100%; max-inline-size: 110px;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr); block-size: 60px; pointer-events: none;
}
.dwe-thumbnail-frame {
  position: relative; inline-size: min(100%, 97px); aspect-ratio: 154 / 95;
  overflow: hidden; border-radius: 13% / 21%; corner-shape: round;
}
.dwe-thumbnail-frame img {
  display: block; inline-size: 100%; block-size: 100%; object-fit: contain;
}
.dwe-thumbnail-frame:not([data-video]) {
  display: grid; place-items: center; grid-template: minmax(0, 1fr) / minmax(0, 1fr);
}
.dwe-thumbnail-frame:not([data-video]) img {
  inline-size: auto; block-size: auto; max-inline-size: 100%; max-block-size: 100%;
  border-radius: 13px; corner-shape: round;
}
.dwe-thumbnail-frame[data-video] img { object-fit: cover; }
.dwe-thumbnail-frame[data-video]::after {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(transparent 50%, oklch(from var(--dwe-video-overlay-ink) l c h / 46.667%));
}
.dwe-video-mark {
  position: absolute; display: flex; z-index: 1; inset-inline-start: 8.44%; inset-block-end: 15.48%; color: var(--dwe-media-light);
}
.dwe-video-mark svg { width: 7.5cqw; max-width: 8px; height: auto; }
.dwe-tile .dwe-name > span:last-child {
  flex: none; block-size: 2lh;
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
  white-space: normal; overflow-wrap: anywhere;
}
.dwe-row[aria-pressed="true"]:not([data-dwe-box-hit="false"]),
.dwe .dwe-row[data-dwe-box-hit="true"], .dwe .dwe-row[data-dwe-box-hit="true"]:hover:not(:disabled),
.dwe-row[aria-pressed="true"]:not([data-dwe-box-hit="false"]):hover:not(:disabled) {
  background: color-mix(in srgb, var(--dwe-blue) 20%, transparent);
}
.dwe-name, .dwe-preview-name, .dwe-preview-drag { display: flex; align-items: center; gap: 7px; }
.dwe-name svg, .dwe-preview-name svg { flex: none; }
.dwe-name > span:last-child, .dwe-preview-filename {
  min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.dwe-meta { opacity: .72; font-size: 12px; }
.dwe-status { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
.dwe-status, .dwe-status-bar .dwe-tool { color: var(--dwe-muted-ink, var(--dsw-alias-label-tertiary, #7A7A7A)); }
.dwe-status-bar {
  flex: none; display: flex; align-items: center; gap: 4px;
  padding: 2px var(--dwe-panel-inset); border-top: 1px solid transparent; background-position: center top;
}
.dwe-status { margin-inline-end: auto; }
.dwe .dwe-status-bar button.dwe-tool[data-dwe-tool="preview"] {
  flex: 0 0 calc(5 * var(--dwe-tool-size)); width: calc(5 * var(--dwe-tool-size));
  display: flex; align-items: center; justify-content: flex-end; background: transparent;
  padding-inline-end: calc((var(--dwe-tool-size) - 22px) / 2);
  position: relative; isolation: isolate;
}
.dwe-status-bar .dwe-tool[data-dwe-tool="preview"]::before {
  content: ''; position: absolute; inset: 0; z-index: -1; border-radius: inherit; pointer-events: none;
  background: linear-gradient(to right, transparent 20%, var(--dwe-preview-tint, var(--dwe-tool-active)) 80%);
  opacity: 0; transition: opacity 0s;
}
.dwe-status-bar .dwe-tool[data-dwe-tool="preview"]:hover::before {
  opacity: 1; transition-delay: 50ms;
}
.dwe-status-bar .dwe-tool[data-dwe-tool="preview"]:active::before {
  --dwe-preview-tint: color-mix(in srgb, var(--dwe-tool-active) 84%, black);
  opacity: 1; transition-delay: 0s;
}
.dwe-status-bar > .dwe-extension-group { flex: 0 1 auto; min-width: min(28px, 100%); max-width: min(45%, calc(100% - 5 * var(--dwe-tool-size) - 8px)); overflow-x: auto; scrollbar-width: none; }
.dwe-preview {
  min-height: 0; display: flex; flex-direction: column;
  --dwe-preview-bar-height: calc(var(--dwe-file-row-size) + 7px);
}
.dwe-preview-mount, .dwe-preview-pane-host {
  display: flex; flex-direction: column; min-height: 0; min-width: 0; height: 100%;
}
.dwe-preview-mount[hidden] { display: none; }
.dwe-preview-pane-host > .dwe-preview { flex: 1; }
.dwe-preview-empty {
  flex: 1; display: grid; place-items: center; background: #fff; color: #73777e;
  font-size: 14px; user-select: none;
}
.dwe-preview-pane-host .dwe-preview-body[hidden] { display: none; }
[data-dockkit-float-grip]:has([data-dwe-preview-window-title]) {
  box-sizing: border-box; height: 44px; padding-block: 0; cursor: default;
}
/* The filename yields space before the window controls. Keep native hit
   targets above the player, even when the video fills the entire window. */
[data-dwe-file-preview-float] [data-dockkit-float-grip] {
  display: flex; align-items: center; min-width: 0; container: dwe-window-bar / inline-size;
}
[data-dwe-file-preview-float] [data-dockkit-float-title] {
  flex: 1 1 0% !important; min-width: 0 !important; overflow: hidden;
}
[data-dwe-file-preview-float] [data-dockkit-float-close] { flex: none !important; margin-inline-start: 0; }
[data-dwe-file-preview-float] [data-dockkit-float-resize] { z-index: 5 !important; }
[data-dwe-file-preview-float] > [data-dwe-float-resize] {
  position: absolute; z-index: 4; touch-action: none; user-select: none; -webkit-app-region: no-drag;
}
[data-dwe-float-resize="left"], [data-dwe-float-resize="right"] {
  top: 0; bottom: 20px; width: 5px; cursor: ew-resize;
}
[data-dwe-float-resize="left"] { left: 0; }
[data-dwe-float-resize="right"] { right: 0; }
[data-dwe-float-resize="bottom"] { bottom: 0; left: 20px; right: 20px; height: 5px; cursor: ns-resize; }
[data-dwe-float-resize="bottom-left"] { left: 0; bottom: 0; width: 20px; height: 20px; cursor: nesw-resize; }
:is([data-dwe-float-maximized], [data-dwe-float-minimized]) > [data-dwe-float-resize] { display: none; }
/* The live rectangle belongs to the shell. Do not invalidate inherited
   styles in every document descendant for each pointer sample. */
@property --dwe-edge-left { syntax: "<length>"; inherits: false; initial-value: 0px; }
@property --dwe-edge-width { syntax: "<length>"; inherits: false; initial-value: 0px; }
@property --dwe-edge-height { syntax: "<length>"; inherits: false; initial-value: 0px; }
@property --dwe-live-float-height { syntax: "*"; inherits: false; }
@property --dwe-native-height { syntax: "*"; inherits: false; }

@property --dwe-reader-height { syntax: "*"; inherits: false; }
[data-dwe-file-preview-float][data-dwe-edge-sizing]:not([data-dwe-float-maximized]) {
  left: var(--dwe-edge-left) !important; width: var(--dwe-edge-width) !important;
  height: var(--dwe-edge-height) !important; max-height: var(--dwe-edge-height) !important;
  transition: none !important; user-select: none;
}
[data-dwe-edge-sizing] iframe, [data-dwe-snap-moving] iframe { pointer-events: none; }
@property --dwe-snap-x { syntax: "<length>"; inherits: false; initial-value: 0px; }
@property --dwe-snap-y { syntax: "<length>"; inherits: false; initial-value: 0px; }
@property --dwe-snap-width { syntax: "<length>"; inherits: false; initial-value: 0px; }
@property --dwe-snap-height { syntax: "<length>"; inherits: false; initial-value: 0px; }
[data-dwe-file-preview-float]:is([data-dwe-snapped], [data-dwe-snap-moving]):not([data-dwe-float-maximized]) {
  left: var(--dwe-snap-x) !important; top: var(--dwe-snap-y) !important;
  width: var(--dwe-snap-width) !important; height: var(--dwe-snap-height) !important;
  min-width: 0 !important; max-width: none !important; min-height: 0 !important; max-height: none !important;
  box-sizing: border-box; transition: none !important;
}
[data-dwe-snap-moving] { user-select: none; }
[data-dwe-snapped]:not([data-dwe-float-maximized]) { border-radius: var(--dwe-window-radius); }
@container dwe-window-bar (max-width: 180px) {
  .dwe-preview-float-controls { gap: 1px; }
  .dwe-preview-float-controls > button, [data-dockkit-float-close] {
    --dwe-tool-size: min(26px, 20cqw);
  }
}
[data-dwe-file-preview-float] [data-dockkit-float-grip]:has([data-dwe-audio-title]) {
  position: absolute !important; inset: 0 0 auto; z-index: 3; height: 44px;
  background: transparent !important; border-color: transparent !important;
  box-shadow: none !important; backdrop-filter: none !important;
}
[data-dwe-file-preview-float] [data-dockkit-float-title]:has([data-dwe-audio-title]),
[data-dwe-file-preview-float] [data-dwe-audio-title] { visibility: hidden; pointer-events: none; }
[data-dockkit-float-grip]:has([data-dwe-audio-title]) .dwe-preview-float-controls { margin-inline-start: auto; }
[data-dwe-preview-window-title] { display: flex; align-items: center; gap: 6px; min-width: 0; }
[data-dwe-file-preview-float] [data-dockkit-float-title]:has([data-dwe-preview-window-title]):hover,
[data-dwe-file-preview-float] [data-dwe-preview-window-title]:hover { background: transparent; box-shadow: none; }
[data-dwe-preview-window-title] > svg { flex: none; }
[data-dwe-preview-window-title] > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
[data-dwe-file-preview-float] [data-dockkit-float-dock] { display: none !important; }
/* Only ordinary previews mirror DockKit's titlebar clearance at the bottom. */
[data-dwe-file-preview-float]:not([data-dwe-float-maximized]) {
  --dwe-float-gap: var(--dsh-dockkit-float-top, 0px);
  --dwe-native-height: var(--dwe-live-float-height, var(--dsh-dockkit-float-height, 100dvh));
  max-height: max(1px, min(var(--dwe-native-height) - var(--dwe-float-gap), 100dvh - 2 * var(--dwe-float-gap)));
}
[data-dwe-file-preview-float][data-dwe-float-maximized] {
  position: fixed !important; inset: var(--dwe-window-content-top, 0px) 0 0 !important;
  width: auto !important; height: auto !important; max-width: none; max-height: none;
  border-radius: 0; margin: 0;
}
[data-dwe-float-maximized] [data-dockkit-float-resize] { display: none; }
[data-dwe-float-maximized] [data-dockkit-float-grip] { cursor: default; }
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-dwe-motion-off]) [data-dwe-file-preview-float][data-dwe-float-sidebar-moving] {
    transition-property: left, top, transform, translate;
    transition-duration: 330ms;
    transition-timing-function: cubic-bezier(.16, 1, .3, 1);
  }
}
[data-dwe-file-preview-float][data-dwe-float-minimized]:not([data-dwe-float-motion]) { visibility: hidden; }
[data-dwe-file-preview-float][data-dwe-float-minimized] { pointer-events: none; }
[data-dockkit-host="float"]:has(> [data-dwe-file-preview-float][data-dwe-float-motion]),
[data-dwe-file-preview-float][data-dwe-float-motion] {
  z-index: calc(var(--dsh-dockkit-float-layer, 60) + 1) !important;
}
.dwe-preview-float-controls { display: flex; flex: none; align-items: center; gap: 3px; }
@media (hover: hover) {
  .dwe-preview-bar:has(> .dwe-preview-float-controls) { pointer-events: auto; }
  :is(.dwe-preview-bar, [data-dockkit-float-grip]):not(:hover, :has(:focus-visible))
    > .dwe-preview-float-controls > [data-dwe-preview-secondary] {
    opacity: 0; pointer-events: none;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .dwe-preview-float-controls > [data-dwe-preview-secondary] { transition: opacity 160ms ease-out; }
}
.dwe-preview-float-controls > button,
[data-dwe-file-preview-float] [data-dockkit-float-grip] > button[data-dockkit-float-close] {
  --dwe-icon-ink: currentColor;
  display: grid; place-items: center; flex: none; width: var(--dwe-tool-size); height: var(--dwe-tool-size);
  padding: 0; border: none; border-radius: var(--dwe-ui-radius); background: transparent;
  color: var(--dwe-preview-tool-color); cursor: pointer;
}
:is(.dwe-preview-float-controls > button, [data-dwe-file-preview-float] [data-dockkit-float-grip] > button[data-dockkit-float-close]):is(:hover, :active):not(:disabled) {
  background: var(--dwe-preview-header-hover, var(--dwe-tool-hover));
}
:is(.dwe-preview-float-controls > button, [data-dwe-file-preview-float] [data-dockkit-float-grip] > button[data-dockkit-float-close]):focus-visible {
  outline: 2px solid var(--dwe-accent); outline-offset: -2px;
}
.dwe-preview-float-controls > button > svg { pointer-events: none; }
.dwe-preview-bar > .dwe-preview-float-controls { margin-inline-start: auto; pointer-events: auto; }
.dwe-preview-bar {
  --dwe-preview-header-hover: color-mix(in srgb, var(--dwe-tool-hover) 40%, transparent);
  position: relative; z-index: 1; box-sizing: border-box;
  flex: 0 0 var(--dwe-preview-bar-height); height: var(--dwe-preview-bar-height);
  border-bottom: 0; pointer-events: none;
}
:is(.dwe-head, .dwe-preview-bar) {
  background-color: var(--dwe-tool-background, #fff);
  --dwe-header-rule-top: rgb(255 255 255 / 60%);
  --dwe-header-rule-bottom: rgb(128 128 128 / 10%);
  --dwe-header-rule-inset: var(--dwe-rule-inset);
}
body[data-ds-dark-theme] :is(.dwe-head, .dwe-preview-bar) {
  background-color: var(--dwe-tool-background, #151517);
  --dwe-header-rule-top: rgb(255 255 255 / 10%);
  --dwe-header-rule-bottom: rgb(35 35 37 / 30%);
  --dwe-header-rule-inset: 0px;
}
:is(.dwe-head, .dwe-preview-bar) .dwe-header-tint {
  position: absolute; z-index: -1; inset: 0; pointer-events: none;
  background:
    linear-gradient(var(--dwe-header-rule-top), var(--dwe-header-rule-top))
      center calc(100% - 1px) / 100% 1px no-repeat,
    linear-gradient(var(--dwe-header-rule-bottom), var(--dwe-header-rule-bottom))
      center bottom / calc(100% - 2 * var(--dwe-header-rule-inset)) 1px no-repeat;
}
.dwe-preview > .dwe-preview-bar[data-dwe-sheet-header] {
  background-color: var(--dwe-tool-background);
}
.dwe-preview-bar > .dwe-preview-tabs { pointer-events: auto; }
/* Label and pin share a single hover surface but have independent hit areas. */
.dwe-preview-bar:has(> .dwe-inline-file) {
  --dwe-label-inset: calc((var(--dwe-preview-bar-height) - var(--dwe-file-row-size)) / 2);
  padding-inline-start: var(--dwe-label-inset);
}
.dwe-inline-file {
  display: flex; align-items: center; flex: 0 1 auto; min-width: 0; gap: 0; pointer-events: auto;
  height: var(--dwe-file-row-size); border-radius: var(--dwe-ui-radius);
}
.dwe-inline-file > .dwe-preview-tabs { flex: 0 1 auto; padding-inline: 0; height: 100%; }
.dwe-inline-file .dwe-preview-name { min-width: 0; flex-shrink: 1; gap: 0; }
.dwe .dwe-inline-file button.dwe-preview-drag,
.dwe .dwe-inline-file button.dwe-preview-drag:hover:not(:disabled) {
  display: flex; align-items: center; padding-inline: calc(var(--dwe-panel-inset) + var(--dwe-file-icon-inset) - var(--dwe-label-inset)) 6px;
  background: transparent;
}
.dwe-inline-file .dwe-preview-icon {
  width: var(--dwe-file-icon-size); height: var(--dwe-file-icon-size); line-height: 0;
}
.dwe-inline-file .dwe-preview-filename {
  display: block; line-height: var(--dwe-file-icon-size); align-self: center; padding: 0; margin: 0;
}
.dwe-inline-file > .dwe-preview-float-controls {
  flex: none; width: 0; opacity: 0; pointer-events: none;
}
.dwe-inline-file > .dwe-preview-float-controls button { flex: none; cursor: pointer; }
.dwe-inline-file:is(:hover, :has(:focus-visible)) > .dwe-preview-float-controls {
  width: var(--dwe-tool-size); opacity: 1; pointer-events: auto;
}
.dwe-inline-file > .dwe-preview-tabs { min-width: 0; }
@media (hover: none) {
  .dwe-inline-file > .dwe-preview-float-controls { width: var(--dwe-tool-size); opacity: 1; pointer-events: auto; }
}
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-dwe-motion-off]) .dwe-inline-file > .dwe-preview-tabs,
  :root:not([data-dwe-motion-off]) .dwe-inline-file .dwe-preview-filename,
  :root:not([data-dwe-motion-off]) .dwe-inline-file > .dwe-preview-float-controls {
    transition: width 150ms ease-out, opacity 150ms ease-out;
  }
}
[data-dwe-docked-preview] > .dwe-preview-bar > .dwe-header-tint::before {
  content: ''; position: absolute; inset: 0 0 auto;
  border-block-start: .5px solid var(--dsw-alias-border-l4, var(--dwe-line));
  background: var(--dsw-alias-bg-base, var(--dwe-tool-background));
}
html[data-dwe-dock-preview-drag] [data-sidebar-right-panel] [data-dockkit-caret] { visibility: hidden; }
/* Only the active pane tints its folder strip. Leave the native hit areas intact. */
:where([data-sidebar-right-panel] [data-dockkit-pane] [data-dockkit-strip]) { position: relative; }
[data-sidebar-right-panel] [data-dockkit-pane] [data-dockkit-strip]::after {
  content: ''; position: absolute; inset: 0; z-index: 20; pointer-events: none;
  background-color: rgb(255 255 255 / 55%); opacity: 0;
}
body[data-ds-dark-theme] [data-sidebar-right-panel] [data-dockkit-pane] [data-dockkit-strip]::after {
  background-color: rgb(21 21 23 / 55%);
}
[data-sidebar-right-panel] [data-dockkit-pane]:has([data-dwe-docked-preview]:not([data-dwe-retracting]))
  [data-dockkit-strip]::after { opacity: 1; }
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-dwe-motion-off]) [data-sidebar-right-panel]
    [data-dockkit-pane] [data-dockkit-strip]:not([data-dwe-tint-motion])::after {
    transition: opacity 160ms linear;
  }
}
/* Standalone dock readers still use the old overlap. Inline readers
   reserve a stable full-height surface in panel-styles. */
.dwe-preview-collection > .dwe-preview-bar + .dwe-preview-body:has(
  > .dwe-preview-anchor > .dwe-preview-surface > :is(.dwe-image-scroll, .dwe-pdf-scroll),
  > .dwe-preview-anchor > .dwe-preview-surface > .dwe-text-file > .dwe-text,
  > .dwe-preview-anchor > .dwe-preview-surface > .dwe-markdown-file > .dwe-markdown-scroll,
  > .dwe-preview-anchor > .dwe-preview-surface > .dwe-markdown-file > .dwe-text-file > .dwe-text
) {
  --dwe-preview-top-inset: var(--dwe-preview-bar-height);
  margin-block-start: calc(-1 * var(--dwe-preview-top-inset));
}
.dwe-preview-bar[data-dwe-media-header] {
  color: oklch(from var(--dwe-media-header-ink-source) l max(c, .014) var(--dwe-media-hue));
}
.dwe-preview-tabs {
  display: flex; flex: 1 1 auto; min-width: 0; align-items: center;
  padding-inline: 3px;
}
.dwe-preview-name {
  flex: 0 0 auto; max-width: 100%; height: var(--dwe-file-row-size);
  box-sizing: border-box;
}
.dwe button.dwe-preview-drag, .dwe button.dwe-preview-drag:hover:not(:disabled) {
  min-width: 0; height: 100%; width: 100%; box-sizing: border-box;
  padding-inline: var(--dwe-file-icon-inset);
  text-align: start; background: transparent; user-select: none; cursor: var(--dwe-preview-label-cursor, default);
}
.dwe-preview-drag[data-dwe-locate] { --dwe-preview-label-cursor: pointer; }
.dwe-preview-icon { display: grid; place-items: center; flex: 0 0 var(--dwe-file-icon-size); pointer-events: none; }
.dwe-preview-drag[data-draggable] { touch-action: none; }
html[data-dwe-preview-dragging], html[data-dwe-preview-dragging] * { cursor: grabbing !important; }
html[data-dwe-preview-dragging] iframe { pointer-events: none !important; }
.dwe-preview-body {
  --dwe-preview-action-inset: 10px;
  --dwe-preview-action-gap: 6px;
  --dwe-preview-action-step: calc(var(--dwe-tool-size) + var(--dwe-preview-action-gap));
  --dwe-preview-action-start: calc(var(--dwe-preview-top-inset, 0px) + var(--dwe-preview-action-inset));
  position: relative; flex: 1 1 auto; min-height: 0; overflow: auto;
}
.dwe-preview-anchor, .dwe-preview-surface { height: 100%; min-height: 0; }
.dwe-preview-anchor { display: contents; }
.dwe-preview-anchor:empty { display: none; }
.dwe-preview-placeholder { position: absolute; inset: 0; }
.dwe-preview-collection { position: relative; }
.dwe-preview-loading-cover {
  position: absolute; inset: 0; z-index: 2; pointer-events: none;
  display: grid; place-items: center; background: var(--dwe-preview-loading-surface);
}
[data-dwe-file-preview-float] > [data-dwe-snap-frozen] {
  flex: none !important; align-self: flex-start; isolation: isolate;
  width: var(--dwe-frozen-width) !important; height: var(--dwe-frozen-height) !important;
  max-width: none !important; max-height: none !important; pointer-events: none;
}
.dwe-preview-loading-cover.dwe-snap-cover {
  z-index: 2; transition: opacity 85ms ease-out;
}
@starting-style {
  .dwe-preview-loading-cover.dwe-snap-cover { opacity: 0; }
}
.dwe-preview-loading-cover.dwe-sidebar-loading-cover { top: var(--dwe-preview-bar-height); }
.dwe-preview-loading-cover[data-ready] { opacity: 0; visibility: hidden; pointer-events: none; }
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-dwe-motion-off]) .dwe-preview-loading-cover[data-ready] { transition: opacity 180ms ease-out, visibility 0s 180ms; }
  :root:not([data-dwe-motion-off]) .dwe-preview-pane-host .dwe-preview-loading-cover[data-ready] {
    transition: opacity 100ms ease-out, visibility 0s 100ms;
  }
}
.dwe-preview-body:has(.dwe-preview-media-action) { --dwe-extra-slot: var(--dwe-preview-action-step); }
.dwe button.dwe-preview-media-action {
  position: absolute; z-index: 2;
  top: var(--dwe-preview-action-start); right: 20px;
}
.dwe-preview-body > [data-dwe-extension-area="preview-actions"] {
  --dwe-extension-top: calc(var(--dwe-preview-action-start) + var(--dwe-extra-slot, 0px));
  position: absolute; z-index: 2; top: var(--dwe-extension-top); right: 12px;
  flex-direction: column; gap: var(--dwe-preview-action-gap); padding: 8px; margin-top: -8px;
  max-height: max(var(--dwe-tool-size), calc(100% - var(--dwe-extension-top))); overflow-y: auto; scrollbar-width: none;
}
.dwe-preview-body :is(button.dwe-preview-media-action, button.dwe-extension-button) {
  --dwe-icon-ink: currentColor;
  color: var(--dwe-preview-tool-color); border: 1px solid var(--dwe-line);
  background: color-mix(in srgb, var(--dwe-tool-state-background, var(--dwe-tool-background)) var(--dwe-preview-tool-fill, 50%), transparent);
  backdrop-filter: blur(6px);
  box-shadow: none;
}
[data-dwe-click-motion] .dwe-preview-body :is(button.dwe-preview-media-action, button.dwe-extension-button) {
  --dwe-preview-tool-fill: 90%; backdrop-filter: none; box-shadow: none;
}
.dwe-preview-body :is(button.dwe-preview-media-action, button.dwe-extension-button):hover:not(:disabled) {
  --dwe-preview-tool-fill: 80%;
}
.dwe-preview-body :is(button.dwe-preview-media-action, button.dwe-extension-button):disabled {
  color: color-mix(in srgb, var(--dwe-preview-tool-color) 40%, var(--dwe-tool-background)); opacity: 1;
}
.dwe-preview-body :is(button.dwe-preview-media-action, button.dwe-extension-button) > svg {
  width: 18px; height: 18px;
}
.dwe-preview-action-error { position: absolute; z-index: 2; top: var(--dwe-preview-action-start); margin: 0 54px 0 10px; }
.dwe [data-dshpx-body="archive"] [data-dwe-archive-collapsed] > .dshpx-list { flex: 1 1 auto; min-height: 0; }
.dwe [data-dshpx-body="archive"] [data-dwe-archive-collapsed] > .dshpx-detail { flex: none; }
.dwe-archive-detail-bar {
  display: flex; align-items: center; flex: none; min-width: 0;
  min-height: var(--dwe-file-row-size); padding-inline-end: var(--dwe-panel-inset);
  border-bottom: 1px solid var(--dwe-hairline);
}
.dwe .dwe-archive-detail-bar > .dshpx-detail-head {
  flex: 1 1 auto; min-width: 0; border: 0; background: transparent;
}
.dwe-archive-detail-content:not([hidden]) { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
.dwe .dwe-archive-toggle { margin-inline-start: auto; }
.dwe-html-preview { display: block; width: 100%; height: 100%; border: 0; }
.dwe-preview-cover {
  position: relative; display: grid; place-items: center; isolation: isolate;
  height: 100%; min-height: 112px; box-sizing: border-box; padding: 6px 12px;
  overflow: hidden; background: var(--dwe-tint);
}
.dwe-cover-content { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 8px; width: 100%; }
.dwe-cover-action { display: flex; align-items: center; gap: 10px; }
.dwe .dwe-cover-open {
  padding: 7px 12px; border: 1px solid var(--dwe-line); border-radius: var(--dwe-ui-radius);
  background: var(--dsw-alias-bg-base, Canvas); white-space: nowrap; cursor: pointer;
}
.dwe-cover-details {
  display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 3px;
  max-width: 100%; min-width: 0; box-sizing: border-box; padding: 2px 8px; border-radius: 5px;
}
.dwe-cover-file { max-width: 100%; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dwe-cover-size { font-size: 12px; opacity: .72; }
.dwe-zoom-controls {
  --dwe-zoom-inset: calc(var(--dwe-window-radius) - var(--dwe-round-size) / 2);
  position: absolute; right: var(--dwe-zoom-inset); bottom: var(--dwe-zoom-inset); z-index: 1;
  display: flex; align-items: center; gap: calc(5 * var(--dwe-u)); pointer-events: none;
}
.dwe .dwe-zoom-controls > button {
  display: grid; place-items: center; position: relative; box-sizing: border-box; pointer-events: auto;
  width: var(--dwe-round-size); height: var(--dwe-round-size); padding: 0; border: 0;
  background: var(--dwe-tool-background); color: var(--dwe-ink); cursor: pointer;
}
.dwe .dwe-zoom-controls > button:disabled { cursor: default; color: var(--dwe-toolbar-icon-disabled); opacity: .55; }
.dwe .dwe-zoom-controls > button:hover:enabled { background: var(--dwe-tool-hover); }
.dwe .dwe-zoom-controls > button:active:enabled { background: var(--dwe-tool-active); }
.dwe .dwe-zoom-controls > button.dwe-zoom-value {
  font: 500 calc(22 * var(--dwe-u))/1 Inter, system-ui, sans-serif; font-variant-numeric: tabular-nums;
  min-width: calc(94.875 * var(--dwe-u)); width: auto; padding-inline: 4px;
}
.dwe-zoom-step::before, .dwe-zoom-step:last-child::after {
  content: ""; position: absolute; width: calc(22 * var(--dwe-u)); height: calc(2.0625 * var(--dwe-u));
  border-radius: 1px; background: currentColor;
}
.dwe-zoom-step:last-child::after { transform: rotate(90deg); }
.dwe-pdf-scroll {
  position: relative; overflow-anchor: none; box-sizing: border-box; height: 100%; padding-block-start: var(--dwe-preview-top-inset, 0px);
  overflow: auto; background: var(--dwe-tint);
}
.dwe-pdf-scroll[data-dwe-pan-ready] { cursor: grab; }
.dwe-pdf-scroll:focus-visible, .dwe-image-scroll:focus-visible { outline: 2px solid var(--dwe-blue); outline-offset: -2px; }
.dwe [data-dwe-zoom-surface] { width: calc(var(--dwe-fit-width, 0px) * var(--dwe-preview-zoom, 1)); }
.dwe-pdf-page {
  height: calc(var(--dwe-fit-height) * var(--dwe-preview-zoom, 1));
  margin: 8px auto; background: white; color: #202124; box-shadow: 0 1px 3px #0002;
}
.dwe .dwe-pdf-scroll:not([data-dwe-manual-zoom]) > .dwe-pdf-page {
  width: min(100% - 16px, 2 * var(--dwe-fit-width)); height: auto;
  contain: size layout;
}
.dwe-pdf-bitmap:not([hidden]), .dwe-pdf-bitmap canvas { display: block; width: 100%; height: 100%; }
.dwe-pdf-more { height: 1px; }
.dwe-office-preview { position: relative; height: 100%; background: var(--dsw-alias-bg-base, Canvas); }
.dwe-office-frame { display: block; box-sizing: border-box; width: 100%; height: 100%; border: 0; }
.dwe-office-frame:focus { outline: none; }
.dwe-office-frame[data-loading] { position: absolute; inset: 0; visibility: hidden; pointer-events: none; }
.dwe-office-preview > .dwe-preview-hint { padding-block-start: calc(12px + var(--dwe-preview-top-inset, 0px)); }
.dwe-preview-hint {
  display: grid; place-items: center; min-height: 100%; margin: 0; padding: 12px; box-sizing: border-box;
  color: color-mix(in srgb, currentColor 62%, transparent); text-align: center; font-weight: 400;
}
.dwe-image-scroll {
  position: relative; height: 100%; overflow: hidden; touch-action: none; user-select: none;
}
.dwe-pdf-scroll[data-dwe-panning], .dwe-image-scroll[data-dwe-panning] { cursor: grabbing; }
.dwe-image {
  position: absolute; top: calc(50% + var(--dwe-preview-top-inset, 0px) / 2); left: 50%; display: block; height: auto;
  transform: translate(calc(-50% + var(--dwe-image-x, 0px)), calc(-50% + var(--dwe-image-y, 0px)));
}
.dwe-video-viewport {
  isolation: isolate;
  height: 100%; min-height: 0; display: grid; place-items: center; overflow: hidden;
  container-type: size; background: var(--dsw-alias-bg-base, var(--dwe-tool-background)); user-select: none;
}
.dwe-video-stage {
  position: relative; container-type: size; overflow: hidden;
  width: min(100cqw, calc(100cqh * var(--dwe-video-aspect)));
  height: min(100cqh, calc(100cqw / var(--dwe-video-aspect)));
  background: #1d1b1a; color: white;
}
.dwe-video-frame { display: block; position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; pointer-events: none; }
video.dwe-video-frame:not([data-ready]) { visibility: hidden; }
.dwe-video-stage { cursor: pointer; font: 500 clamp(10.5px, 3.5cqw, 14px)/1.2 system-ui; font-variant-numeric: tabular-nums; }
.dwe :is(.dwe-video-start, .dwe-video-toggle, .dwe-music-play) {
  display: grid; place-items: center; flex: none; padding: 0; cursor: pointer; border: 0;
}
.dwe button.dwe-video-start {
  position: absolute; top: 47%; left: 50%; transform: translate(-50%, -50%);
  width: clamp(28px, 24cqh, 56px); aspect-ratio: 1; border-radius: 50%; corner-shape: round;
  background: rgb(15 23 42 / 52%); color: white; backdrop-filter: blur(8px);
  box-shadow: inset 0 0 0 .5px rgb(255 255 255 / 28%), 0 6px 16px rgb(0 0 0 / 35%);
}
.dwe button.dwe-video-start:active { transform: translate(-50%, -50%) scale(.88); }
.dwe-video-start svg { width: 48%; height: 48%; }
@media (hover: hover) {
  .dwe-video-stage[data-playing]:is(:not(:hover), [data-idle]):not(:has(:focus-visible), :active) :is(.dwe-video-start, .dwe-video-dock) {
    opacity: 0; pointer-events: none;
  }
}
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-dwe-motion-off]) .dwe-video-stage :is(.dwe-video-start, .dwe-video-dock) {
    transition: opacity 160ms ease, transform 160ms ease;
  }
}
.dwe-video-dock {
  position: absolute; inset: auto 0 0; display: grid; gap: 5px; padding: 14px 10px 8px; cursor: default;
  background: linear-gradient(to top, rgb(0 0 0 / 78%), rgb(0 0 0 / 30%) 68%, transparent);
}
.dwe-video-control-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
.dwe-video-control-row span { margin-inline-end: auto; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; opacity: .92; }
.dwe button.dwe-video-toggle { width: max(22px, 2em); height: max(22px, 2em); border-radius: 50%; color: white; background: transparent; font: inherit; }
.dwe button.dwe-video-toggle:hover { background: rgb(255 255 255 / 16%); }
.dwe-video-toggle svg { width: 76%; height: 76%; }
.dwe-video-track { position: relative; min-width: 0; }
.dwe-video-track span {
  position: absolute; bottom: 100%; transform: translateX(-50%); padding: 3px 6px; border-radius: 5px;
  background: rgb(0 0 0 / 75%); pointer-events: none;
}
.dwe-video-track input {
  display: block; appearance: none; width: 100%; height: 18px; margin: 0; padding: 0; border: none;
  cursor: pointer; background: transparent; touch-action: none;
}
.dwe-video-track input::-webkit-slider-runnable-track {
  height: 3.5px; border-radius: 4px;
  background: linear-gradient(to right, #0a84ff var(--played), transparent var(--played)),
    linear-gradient(to right, rgb(255 255 255 / 32%) var(--buffered), transparent var(--buffered)), rgb(255 255 255 / 26%);
}
.dwe-video-track input::-webkit-slider-thumb {
  appearance: none; height: 11px; width: 11px; margin-top: -3.75px; border-radius: 50%;
  background: white; box-shadow: 0 1px 4px #0006;
}
.dwe-video-track input:active::-webkit-slider-thumb { transform: scale(1.32); }
.dwe-video-message {
  position: absolute; top: 10%; left: 50%; transform: translateX(-50%); background: #000a;
  padding: 4px 8px; border-radius: 6px; pointer-events: none;
}
@container (height < 140px) {
  .dwe-video-dock { padding: 0 6px 2px; gap: 0; }
  .dwe button.dwe-video-start { top: 32%; }
}
@container (height < 80px) { .dwe button.dwe-video-start { display: none; } }
.dwe-media-progress { flex: 1; display: flex; min-width: 0; align-items: center; gap: .85em; font-size: inherit; }
.dwe-media-time { flex: none; font-variant-numeric: tabular-nums; font-weight: 750; letter-spacing: .045em; }
.dwe-media-seek {
  appearance: none; cursor: pointer; display: block; flex: 1; min-width: 0; width: 0; height: 16px; margin: 0;
  background: transparent; color: inherit;
}
.dwe-media-seek::-webkit-slider-runnable-track {
  height: var(--dwe-seek-height, 4px); border-radius: 999px;
  background: linear-gradient(to right, currentColor var(--dwe-media-progress), var(--dwe-seek-track) var(--dwe-media-progress));
}
.dwe-media-seek::-webkit-slider-thumb {
  appearance: none; width: var(--dwe-seek-height, 4px); height: var(--dwe-seek-height, 4px); border-radius: 50%; background: currentColor;
}
.dwe-media-seek:disabled { cursor: default; }
.dwe-music-viewport {
  grid-template: minmax(0, 1fr) / minmax(0, 1fr); padding: 12px 16px;
  position: relative; display: grid; place-items: center; overflow: hidden;
  height: 100%; min-height: 0; box-sizing: border-box; container-type: size;
  color: var(--dwe-music-ink); background: var(--dsw-alias-bg-base, Canvas);
}
.dwe-floating-preview:has(.dwe-music-viewport) { container-type: size; }
.dwe-floating-preview .dwe-music-viewport {
  padding-block: clamp(12px, 29cqh, 44px) clamp(12px, 10cqh, 44px); padding-inline: clamp(28px, 10cqw, 48px);
}
.dwe-floating-preview > .dwe-preview-body:has(.dwe-music-viewport) { --dwe-preview-top-inset: 44px; }
.dwe-music-card {
  position: relative; container: dwe-music / inline-size;
  display: flex; flex-direction: column; align-items: center;
  width: min(100%, 343px); gap: clamp(10px, 4.3cqw, 16px);
}
.dwe-music-card[data-horizontal] { flex-direction: row; }
.dwe-music-cover {
  position: relative; display: grid; place-items: center; flex: none; overflow: hidden; contain: paint;
  border-radius: 50%; corner-shape: round;
  background: var(--dwe-music-control); color: var(--dwe-music-secondary);
}
.dwe-music-artwork { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; }
.dwe-music-artwork img { width: 100%; height: 100%; object-fit: cover; position: absolute; inset: 0; }
.dwe-music-artwork svg { width: 100%; height: 100%; }
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-dwe-motion-off]) .dwe-music-artwork { animation: dwe-music-rotate 20s linear infinite paused; }
  :root:not([data-dwe-motion-off]) .dwe-music-cover[data-playing] > .dwe-music-artwork[data-dwe-motion] { animation-play-state: running; }
}
@keyframes dwe-music-rotate { to { transform: rotate(1turn); } }
.dwe-music-card > .dwe-music-cover {
  width: 30.03cqw; height: 30.03cqw;
}
.dwe-music-card[data-horizontal] > .dwe-music-cover {
  width: min(30.03cqw, 100cqh); height: min(30.03cqw, 100cqh);
}
.dwe button.dwe-music-play {
  position: absolute; width: var(--dwe-circle-size); height: var(--dwe-circle-size);
  border-radius: 50%; corner-shape: round;
  background: var(--dwe-music-control); color: var(--dwe-music-ink);
}
.dwe button.dwe-music-play:where(:hover, :active):not(:disabled) {
  background: var(--dwe-music-control-hover);
}
.dwe-music-play svg { width: 42%; height: 42%; }
.dwe-music-play.dwe-music-pause svg { width: 62%; height: 62%; }
.dwe-music-card .dwe-music-play { --dwe-circle-size: min(9.04cqw, 30cqh); }
.dwe-preview-pane-host .dwe-music-card .dwe-music-cover button.dwe-music-play {
  inset: 0; width: 100%; height: 100%; background: transparent; box-shadow: none; color: white;
}
.dwe-preview-pane-host .dwe-music-cover .dwe-music-play svg {
  width: var(--dwe-circle-size); height: var(--dwe-circle-size); filter: drop-shadow(0 1px 3px #000b);
}
@media (hover: hover) {
  .dwe-preview-pane-host .dwe-music-cover:not(:hover) .dwe-music-play:not(:focus-visible) svg { opacity: 0; }
}
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-dwe-motion-off]) .dwe-preview-pane-host .dwe-music-cover .dwe-music-play svg { transition: opacity 160ms ease; }
}
.dwe-music-details { min-width: 0; display: grid; gap: 2.6cqw; }
.dwe-music-card > .dwe-music-details { width: 68%; }
.dwe-music-card[data-horizontal] > .dwe-music-details { flex: 1; width: auto; gap: min(2.6cqw, 6cqh); }
.dwe-music-title, .dwe-music-artist { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dwe-music-title-track { display: block; overflow: hidden; text-overflow: ellipsis; }
.dwe-music-title-track > [aria-hidden] { display: none; }
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-dwe-motion-off]) .dwe-music-title[data-scrolling] > .dwe-music-title-track {
    position: relative; display: flex; gap: 1.25em; width: max-content;
    animation: dwe-music-marquee var(--dwe-marquee-duration) linear infinite paused;
  }
  :root:not([data-dwe-motion-off]) .dwe-music-title[data-scrolling] > .dwe-music-title-track[data-dwe-motion] { animation-play-state: running; }
  :root:not([data-dwe-motion-off]) .dwe-music-title[data-scrolling] > .dwe-music-title-track > [aria-hidden] { display: block; }
}
@keyframes dwe-music-marquee { to { transform: translateX(calc(-50% - .625em)); } }
.dwe-music-title { font-size: clamp(15px, 6.85cqw, 24px); line-height: 1.15; font-weight: 750; }
.dwe-music-artist { font-size: clamp(11px, 4.45cqw, 16px); line-height: 1.2; font-weight: 450; color: var(--dwe-music-secondary); }
.dwe-music-details .dwe-media-progress { font-size: clamp(9px, 3cqw, 11px); }
.dwe-music-card[data-horizontal] .dwe-music-title { font-size: min(clamp(15px, 6.85cqw, 24px), 25cqh); }
.dwe-music-card[data-horizontal] .dwe-music-artist { font-size: min(clamp(11px, 4.45cqw, 16px), 19cqh); }
.dwe-music-card[data-horizontal] .dwe-media-progress { font-size: min(clamp(9px, 3cqw, 11px), 18cqh); }
.dwe-music-card[data-horizontal] .dwe-media-seek { height: min(16px, 24cqh); }
@container dwe-music (max-width: 190px) {
  .dwe-music-details .dwe-media-time { display: none; }
}
.dwe-music-error { position: absolute; top: calc(100% + 2px); width: 100%; text-align: center; font-size: 10px; color: var(--dwe-music-secondary); }
.dwe-text {
  box-sizing: border-box; height: 100%; overflow: auto; overflow-anchor: none;
  margin: 0; padding: calc(12px + var(--dwe-preview-top-inset, 0px)) 12px 12px;
  white-space: pre-wrap; overflow-wrap: anywhere; font: 12px/18.6px monospace;
}
.dwe-text-limit { margin: 18.6px 0 0; }
.dwe-preview-body button.dwe-review-link {
  position: absolute; top: var(--dwe-preview-action-start, 54px); right: 20px; z-index: 4;
  width: var(--dwe-tool-size, 32px); height: var(--dwe-tool-size, 32px); padding: 0;
  border-radius: 50% !important; display: grid; place-items: center; -webkit-app-region: no-drag;
}
.dwe-preview-body:has(.dwe-preview-media-action, [data-dwe-extension-area="preview-actions"] button) button.dwe-review-link {
  right: calc(20px + var(--dwe-preview-action-step, 40px));
}
.dwe-preview-surface:has(> .dwe-review-link) .dwe-text-file > .dwe-review-link {
  top: calc(var(--dwe-preview-action-start, 54px) + var(--dwe-preview-action-step, 40px));
}
.dwe-preview-body .dwe-preview-surface > button.dwe-review-link {
  z-index: 32; pointer-events: auto; cursor: pointer;
}
.dwe-review-link > svg { pointer-events: none; }
.dwe-preview-surface:has(> .dwe-file-comparison) > :not(.dwe-review-link, .dwe-file-comparison),
.dwe-preview-body:has(.dwe-file-comparison) > [data-dwe-extension-area="preview-actions"] {
  visibility: hidden; pointer-events: none;
}
.dwe-file-comparison {
  position: absolute; inset: 0; z-index: 30; display: flex; flex-direction: column;
  padding-top: var(--dwe-preview-top-inset, 0px); box-sizing: border-box;
  background: var(--dwe-tool-background); color: var(--dwe-ink); pointer-events: auto;
}
.dwe-file-comparison > p { margin: auto; padding: 16px; text-align: center; }
.dwe-diff-tools {
  display: flex; align-items: center; gap: 6px; flex: none;
  padding: 10px 88px 10px 12px; min-height: var(--dwe-tool-size); flex-wrap: wrap;
  border-bottom: 1px solid var(--dwe-line); font-size: 12px;
}
.dwe-diff-tools strong { margin-right: auto; font-weight: 500; }
.dwe-file-comparison button {
  background: color-mix(in srgb, currentColor 6%, transparent); border: none; color: inherit;
  font: inherit; cursor: pointer; padding: 5px 9px; border-radius: 20px;
}
.dwe-file-comparison button:hover { background: color-mix(in srgb, currentColor 12%, transparent); }
.dwe-diff-scroll {
  flex: 1; overflow: auto; min-height: 0; user-select: text; cursor: text;
  font: 12.5px/1.65 ui-monospace, Consolas, monospace; tab-size: 4; overscroll-behavior: contain;
}
.dwe-diff-hunk { padding: 3px 12px; background: rgba(75,139,245,.13); }
.dwe-diff-pair { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); }
.dwe-diff-pair > :last-child { border-left: 1px solid var(--dwe-line); }
.dwe-diff-line { display: flex; white-space: pre; padding-right: 6px; }
.dwe-diff-scroll[data-wrap] .dwe-diff-line { white-space: pre-wrap; overflow-wrap: anywhere; }
.dwe-diff-scroll:not([data-wrap]) > div { width: max-content; min-width: 100%; }
.dwe-diff-scroll:not([data-wrap]) .dwe-diff-pair { grid-template-columns: repeat(2,1fr); }
.dwe-diff-line i { flex: none; min-width: 4ch; padding-right: .8ch; font-style: normal; text-align: right; opacity: .55; user-select: none; }
.dwe-diff-line b { width: 2ch; flex: none; user-select: none; }
.dwe-diff-line[data-sign="+"] { background: rgba(28,190,92,.17); }
.dwe-diff-line[data-sign="-"] { background: rgba(240,68,68,.17); }
.dwe-diff-line[data-sign="+"] b { color: #19ab6a; }
.dwe-diff-line[data-sign="-"] b { color: #ef5350; }
.dwe-diff-empty { background: color-mix(in srgb, currentColor 5%, transparent); }
.dwe-text [data-dwe-diff="added"] { background: rgba(28,190,92,.19); }
.dwe-text [data-dwe-diff="removed"] { background: rgba(240,68,68,.19); }
.dwe-text [data-dwe-diff="header"] { background: rgba(75,139,245,.15); }
.dwe-native-text { position: relative; height: 100%; display: flex; flex-direction: column; min-height: 0; }
.dwe-native-editor { flex: 1; min-width: 0; min-height: 0; overflow: hidden; user-select: text; }
.dwe-editor-status { flex: none; padding: 4px 12px; color: var(--dsw-alias-label-secondary); font-size: 12px; }
.dwe-editor-status[role="alert"] { color: var(--dsw-alias-label-primary); background: color-mix(in srgb, orange 14%, transparent); }
.dwe-text-file { position: relative; display: flex; flex-direction: column; height: 100%; min-height: 0; }
.dwe-text-file > :is(.dwe-text, .dwe-preview-hint) { flex: 1; min-height: 0; }
.dwe button.dwe-selection-quote > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.dwe button.dwe-selection-quote {
  display: inline-flex; align-items: center; justify-content: center; gap: 4px;
  --dwe-quote-fill: var(--dsw-alias-markdown-tag, var(--dwe-preview-tab-active));
  position: absolute; z-index: 2; box-sizing: border-box; height: var(--dwe-file-row-size);
  max-width: calc(100% - 12px); padding: 0 10px; border: 1px solid var(--dsw-alias-label-link, #3262e9);
  border-radius: var(--dsw-radius-sm, var(--dwe-ui-radius));
  background: var(--dwe-quote-fill);
  color: var(--dwe-action-ink, var(--dsw-alias-label-link, #3262e9)); box-shadow: none;
  font-size: var(--dsh-content-font-size-secondary, 13px); font-weight: 700; line-height: 1.4;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer;
}
.dwe button.dwe-selection-quote:hover:not(:disabled) {
  background-color: color-mix(in srgb, var(--dwe-quote-fill) 90%, black);
}
.dwe-message-quote {
  color: var(--dwe-action-ink, var(--dsw-alias-label-link, #3262e9)); white-space: pre-wrap; overflow-wrap: anywhere;
  font: inherit; padding: 0; border: 0; background: transparent; max-inline-size: 100%; text-align: start;
}
button.dwe-message-quote { cursor: pointer; }
button.dwe-message-quote:hover { text-decoration: underline; }
.dwe-text-pages {
  display: flex; flex: none; justify-content: flex-end; gap: 6px; padding: 3px 8px;
  border-top: 1px solid var(--dwe-hairline);
}
.dwe-text-pages button { padding: 3px 8px; }
.dwe-markdown-file { position: relative; display: flex; flex-direction: column; height: 100%; min-height: 0; }
.dwe-markdown-file > :is(.dwe-text-file, .dwe-native-text) { flex: 1; min-height: 0; }
.dwe-markdown-scroll {
  box-sizing: border-box; flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain;
  padding: calc(16px + var(--dwe-preview-top-inset, 0px)) clamp(14px, 5%, 34px) 22px;
  color: var(--dsw-alias-label-primary, #212529); overflow-wrap: anywhere;
  font-family: var(--dsw-alias-font-family-base, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif);
  font-size: var(--dsh-content-font-size-secondary, 13px); line-height: 1.72;
}
.dwe-markdown-scroll:focus-visible { outline: 2px solid var(--dwe-blue); outline-offset: -2px; }
.dwe-markdown { max-width: 820px; margin: 0 auto; }
.dwe-markdown > :first-child { margin-block-start: 0; }
.dwe-markdown :is(h1, h2, h3, h4, h5, h6) { margin: 1.5em 0 .55em; font-weight: 600; line-height: 1.3; }
.dwe-markdown h1 { font-size: 1.75em; }
.dwe-markdown h2 { padding-block-end: .22em; border-block-end: 1px solid var(--dwe-hairline); font-size: 1.4em; }
.dwe-markdown h3 { font-size: 1.18em; }
.dwe-markdown h4 { font-size: 1.05em; }
.dwe-markdown :is(h5, h6) { color: var(--dsw-alias-label-secondary, #555); font-size: 1em; }
.dwe-markdown p { margin: .8em 0; }
.dwe-markdown :is(ul, ol) { margin: .7em 0; padding-inline-start: 1.7em; }
.dwe-markdown li { margin: .28em 0; }
.dwe-markdown li > :is(ul, ol) { margin: .3em 0; }
.dwe-markdown li[data-task] { list-style: none; }
.dwe-markdown .dwe-md-task {
  display: inline-grid; place-items: center; box-sizing: border-box; width: 1em; height: 1em;
  margin-inline-end: .4em; vertical-align: -.05em; border: 1px solid var(--dwe-line); border-radius: 3px;
  font-size: .82em; line-height: 1; color: transparent; user-select: none;
}
.dwe-markdown .dwe-md-task[data-done] {
  color: var(--dwe-accent); border-color: var(--dwe-accent);
  background: color-mix(in srgb, var(--dwe-accent) 14%, transparent);
}
.dwe-markdown blockquote {
  margin: .9em 0; padding: .15em 0 .15em 14px;
  border-inline-start: 3px solid var(--dwe-line); color: var(--dsw-alias-label-secondary, #555);
}
.dwe-markdown blockquote > :first-child { margin-block-start: 0; }
.dwe-markdown blockquote > :last-child { margin-block-end: 0; }
.dwe-markdown hr { margin: 1.5em 0; border: 0; border-block-start: 1px solid var(--dwe-line); }
.dwe-markdown a { color: var(--dwe-action-ink, var(--dsw-alias-label-link, #3262e9)); text-decoration: none; }
.dwe-markdown a:hover { text-decoration: underline; }
.dwe-markdown .dwe-md-link { border-block-end: 1px dotted var(--dwe-line); }
.dwe-markdown .dwe-md-inline-code {
  padding: .12em .35em; border-radius: 4px; background: var(--dwe-tint); font-size: .92em;
  font-family: ui-monospace, SFMono-Regular, Consolas, 'Liberation Mono', monospace;
}
.dwe-markdown pre {
  margin: .9em 0; padding: 10px 12px; overflow: auto; border-radius: 6px; background: var(--dwe-path-surface);
}
.dwe-markdown pre code {
  font-family: ui-monospace, SFMono-Regular, Consolas, 'Liberation Mono', monospace;
  font-size: 12px; line-height: 1.55; white-space: pre; tab-size: 4;
}
.dwe-md-table { margin: 1em 0; overflow-x: auto; }
.dwe-markdown table { min-width: 50%; border-collapse: collapse; font-size: .96em; }
.dwe-markdown :is(th, td) { padding: 5px 10px; border: 1px solid var(--dwe-line); text-align: start; }
.dwe-markdown th { background: var(--dwe-tint); font-weight: 600; }
.dwe-md-image { display: block; max-width: 100%; height: auto; margin: .9em 0; border-radius: 4px; }
.dwe-md-image-missing {
  display: inline-block; padding: 1px 8px; border: 1px dashed var(--dwe-line); border-radius: 4px;
  color: var(--dsw-alias-label-tertiary, #7a7a7a); font-size: .92em;
}
.dwe-markdown-bar {
  display: flex; flex: none; align-items: center; justify-content: space-between; gap: 8px;
  padding: 3px 8px; border-block-start: 1px solid var(--dwe-hairline);
  color: var(--dwe-muted-ink, var(--dsw-alias-label-tertiary, #7a7a7a)); font-size: 11px;
}
.dwe-markdown-status { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dwe-markdown-switch { display: flex; flex: none; gap: 2px; padding: 2px; border-radius: 999px; background: var(--dwe-tint); }
.dwe-markdown-switch button {
  padding: 2px 10px; border: 0; border-radius: 999px; background: transparent; color: inherit;
  font: inherit; line-height: 18px; cursor: pointer;
}
.dwe-markdown-switch button[aria-pressed="true"] {
  background: var(--dwe-tool-background); color: var(--dwe-preview-tool-color);
  box-shadow: var(--dwe-shadow-xs);
}
.dwe-markdown-switch button:focus-visible { outline: 2px solid var(--dwe-accent); outline-offset: 1px; }
.dwe-message { padding: 0 12px; margin: 12px 0; overflow-wrap: anywhere; }
.dwe-error { color: var(--dsw-alias-state-error-primary, #cf4d52); }
.dwe-file-menu {
  position: fixed; z-index: 100000; box-sizing: border-box; min-width: min(172px, 100vw - 8px);
  display: grid; gap: 6px; padding: 4px;
  max-width: calc(100vw - 8px); max-height: calc(100dvh - 8px); overflow: auto; scrollbar-width: thin;
  color: var(--dsw-alias-label-primary, CanvasText);
}
.dwe-file-menu[data-dwe-placement="left"] {
  max-height: none; overflow: visible; transform-origin: top right;
}
.dwe-file-menu[data-dwe-menu-columns] {
  grid-template-columns: repeat(2, 166px); align-items: start;
}
.dwe-file-menu[data-dwe-menu-columns] > :first-child { grid-row: span 2; }
@media (max-height: 420px) {
  .dwe-file-menu[data-dwe-placement="left"] button { min-height: 26px; padding-block: 3px; }
}
.dwe-menu-check { margin-inline-start: auto; padding-inline-start: 8px; }
.dwe-file-menu[data-dwe-menu="more"] button { gap: 9px; }
.dwe-file-menu[data-dwe-menu="more"] [data-dwe-view-column] > button:not(:has(svg)) { padding-inline-start: calc(17px + ${menuIconSize}px); }
.dwe-file-menu[data-dwe-menu="more"] { min-width: min(188px, 100vw - 8px); }
.dwe-file-menu[data-dwe-menu="more"] > [data-dwe-view-column] {
  position: fixed; z-index: 1; box-sizing: border-box; width: min(240px, 100vw - 8px);
  max-height: calc(100dvh - 8px); overflow: auto; scrollbar-width: thin;
}
.dwe-file-menu .dwe-submenu-arrow { margin-inline-start: auto; font: 20px/1 system-ui; opacity: .7; }
.dwe-file-menu button[aria-expanded="true"] { background: var(--dsw-alias-interactive-bg-hover, var(--dwe-tool-hover)); }
.dwe-file-menu-panel {
  min-width: 0; padding: 4px; border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-menu-surface-fill, var(--dwe-file-menu-surface));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(12px));
  --dsw-elevation-stroke-color: var(--dwe-hairline);
  box-shadow: var(--dsw-elevation-prominent, 0 0 0 .5px var(--dwe-hairline), var(--dwe-floating-tool-shadow));
}
:is(.dwe-file-menu, .dwe-favorites) button {
  display: flex; align-items: center; gap: 6px; box-sizing: border-box; width: 100%; min-height: 34px; padding: 5px 8px;
  border: 0; border-radius: var(--dsw-radius-md, var(--dwe-ui-radius)); background: transparent; color: inherit;
  font: inherit; font-size: 13px; font-weight: 400; line-height: 20px; text-align: start; cursor: pointer;
}
.dwe-file-menu button > span { min-width: 0; white-space: normal; overflow-wrap: anywhere; }
.dwe-file-menu button > svg, .dwe-file-menu button > .dwe-menu-check, .dwe-file-menu button > .dwe-submenu-arrow { flex-shrink: 0; }
.dwe-file-menu-divider { height: .5px; margin: 3px 8px; background: var(--dsw-alias-border-l2, var(--dwe-line)); }
.dwe-file-menu button:disabled { opacity: .4; cursor: default; }
:is(.dwe-file-menu, .dwe-favorites) button:not(:disabled):is(:hover, :focus-visible) {
  background: var(--dsw-alias-interactive-bg-hover, var(--dwe-tool-hover)); outline: none;
}
.dwe-file-menu svg { display: block; flex: none; width: ${menuIconSize}px; height: ${menuIconSize}px; color: var(--dsw-alias-menu-icon, currentColor); }
/* One optical adjustment per menu glyph. Keep the layout box and label column fixed.
   The list artwork itself changed, so retain its previous scale. */
:is(.dwe-file-menu svg, .dwe-conversation-menu-icon) { scale: var(--dwe-menu-icon-scale, 1); }
[data-dwe-interface-icon="close"] { --dwe-menu-icon-scale: 1.22; }
[data-dwe-interface-icon="favorites-edit"] { --dwe-menu-icon-scale: 1.22; }
[data-dwe-interface-icon="external"] { --dwe-menu-icon-scale: .9; }
[data-dwe-interface-icon="reveal"] { --dwe-menu-icon-scale: .88; }
[data-dwe-interface-icon="list"] { --dwe-menu-icon-scale: 1.08; }
[data-dwe-interface-icon="preview-native"] { --dwe-menu-icon-scale: .92; }
:is([data-dwe-interface-icon="float-maximize"], [data-dwe-interface-icon="preview-open-window"],
    [data-dwe-interface-icon="preview-return-inline"]) { --dwe-menu-icon-scale: .86; }
[data-dwe-interface-icon="dock-to-sidebar"] { --dwe-menu-icon-scale: .8; }
:is([data-dwe-interface-icon="preview-exit-fullscreen"], [data-dwe-interface-icon="float-minimize"],
    .dwe-file-menu [data-dwe-action="empty"] > svg) { --dwe-menu-icon-scale: .88; }
.dwe-file-menu :is([data-dwe-action="delete"], [data-dwe-destructive]) {
  color: var(--dwe-destructive-ink, var(--dsw-alias-state-error-primary, #b83540));
}
.dwe-file-menu :is([data-dwe-action="delete"], [data-dwe-destructive]) > svg {
  color: inherit; --dwe-icon-ink: currentColor;
}
.dwe-file-dialog {
  box-sizing: border-box; width: min(340px, calc(100vw - 24px)); padding: 16px;
  border: 1px solid var(--dwe-line); border-radius: 10px;
  color: var(--dsw-alias-label-primary, CanvasText); background: var(--dsw-alias-bg-base, Canvas);
  box-shadow: var(--dwe-shadow-lg);
}
.dwe-file-dialog::backdrop { background: var(--dsw-alias-bg-mask-1, rgb(0 0 0 / 25%)); }
.dwe-file-dialog h2 { margin: 0 0 12px; font-size: 15px; }
.dwe-file-dialog label { display: grid; gap: 5px; }
.dwe-file-dialog input {
  min-width: 0; padding: 6px 8px; border-radius: 5px; border: 1px solid var(--dwe-line);
  background: var(--dwe-tint); color: inherit; font: inherit;
}
.dwe-file-dialog p { color: var(--dsw-alias-state-error-primary, #cf4d52); }
.dwe-delete-path { overflow-wrap: anywhere; margin-bottom: 12px; }
.dwe-delete-paths { max-height: 180px; overflow: auto; padding-inline-start: 20px; }
.dwe-delete-paths li + li { margin-top: 4px; }
.dwe-dialog-actions { display: flex; justify-content: flex-end; gap: 6px; margin-top: 12px; }
.dwe-dialog-actions button { padding: 5px 12px; border-radius: var(--dwe-ui-radius); border: 1px solid var(--dwe-line); }
.dwe-dialog-actions button[type="submit"] { background: color-mix(in srgb, var(--dwe-blue) 23%, transparent); }
.dwe-dialog-actions button[data-dwe-action="delete"] { background: #ad303d; color: #fff; }
.dwe-dialog-actions button[data-dwe-action="delete"]:hover:not(:disabled) { background: #942634; }
@container (max-width: 400px) {
  .dwe-columns { grid-template-columns: minmax(0, 1fr) min(62px, 30%); }
  .dwe-columns > .dwe-type-column { display: none; }
}

/* Commands that do not fit the panel remain available in More. */
.dwe-toolbar { gap: 2px; }
.dwe-commands { min-width: 0; flex: 0 1 auto; }
.dwe-toolbar-navigation { min-width: 0; overflow-x: auto; scrollbar-width: none; }
.dwe-toolbar-navigation:has([data-dwe-tool="home"], [data-dwe-tool="workspace"]) { flex-shrink: 1; }
.dwe-toolbar-navigation:has([data-dwe-tool="home"], [data-dwe-tool="workspace"]) + .dwe-commands { flex-shrink: 0; max-width: max(28px, calc(100% - 126px)); }
@container (max-width: 354px) {
  .dwe-toolbar:has([data-dwe-tool="home"], [data-dwe-tool="workspace"]) .dwe-commands [data-dwe-tool="delete"] { display: none; }
}
@container (max-width: 324px) {
  .dwe-toolbar:has([data-dwe-tool="home"], [data-dwe-tool="workspace"]) .dwe-commands [data-dwe-tool="paste"] { display: none; }
}
@container (max-width: 294px) {
  .dwe-toolbar:has([data-dwe-tool="home"], [data-dwe-tool="workspace"]) .dwe-commands :is([data-dwe-tool="copy"], [data-dwe-tool="cut"]) { display: none; }
}
.dwe-commands > .dwe-extension-group { min-width: 0; overflow-x: auto; flex: 0 1 auto; }
.dwe-commands > .dwe-tool { flex-shrink: 0; }
.dwe-commands [data-dwe-tool="more"] { margin-inline-end: 0; }
.dwe-folder { min-width: 0; }
.dwe-new-folder input {
  background: var(--dwe-tint); border: 1px solid var(--dwe-line); color: inherit; font: inherit;
  padding: 3px 6px; border-radius: 6px; min-width: 0;
}
.dwe-search input::-webkit-search-cancel-button { appearance: none; display: none; }
.dwe-search-pages { display: flex; flex: none; margin-inline-end: auto; align-items: center; gap: 2px; }
.dwe-search-pages > span { font-size: 12px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.dwe .dwe-status-bar:has(.dwe-search-pages) button.dwe-tool[data-dwe-tool="preview"] {
  flex: 0 1 calc(5 * var(--dwe-tool-size)); min-width: var(--dwe-tool-size);
}
.dwe-status-bar:has(.dwe-search-pages) .dwe-status { flex: 0 1 auto; margin-inline-end: 0; }
.dwe-row { scroll-margin-block: 30px 4px; }
.dwe-row.dwe-search-hit { display: flex; }
.dwe-search-hit > span { flex: 1; }
.dwe-columns > .dwe-time-column { display: none; }
@container (min-width: 530px) {
  .dwe-columns { grid-template-columns: minmax(0, 1fr) 80px 132px 72px; }
  .dwe-columns > .dwe-time-column { display: block; }
}
/* Leave the workspace toggle on the address row even if both labels are expanded. */
@container (max-width: 299px) {
  .dwe-address-bar .dwe-scope-tool .dwe-expanding-label { display: none; }
}
@container (max-width: 224px) {
  .dwe-address-bar .dwe-favorites-tool .dwe-expanding-label { display: none; }
}
@container (max-width: 294px) {
  .dwe-commands [data-dwe-tool="delete"] { display: none; }
}
@container (max-width: 264px) {
  .dwe-commands [data-dwe-tool="paste"] { display: none; }
}
@container (max-width: 234px) {
  .dwe-commands :is([data-dwe-tool="copy"],[data-dwe-tool="cut"]) { display: none; }
}
@container (max-width: 234px) {
  .dwe-toolbar { padding-inline: 3px; --dwe-tool-size: 25px; }
  .dwe-toolbar .dwe-nav { gap: 1px; }
}
.dwe-new-folder, .dwe-feedback {
  display: flex; align-items: center; gap: 6px; padding: 6px 10px; overflow-wrap: anywhere;
  background: var(--dwe-tint); font-size: 12px;
}
.dwe-feedback { flex: none; max-height: 90px; overflow: auto; align-items: flex-start; }
.dwe-feedback > :first-child { min-width: 0; flex: 1; margin-block: 5px; }
.dwe-feedback summary { cursor: pointer; }
.dwe-feedback details > div { margin-block: 4px; }
.dwe-new-folder { flex-wrap: wrap; }
.dwe-new-folder input { flex: 1 1 90px; height: 28px; box-sizing: border-box; }
.dwe-new-folder span { flex-basis: 100%; }
.dwe :is(.dwe-new-folder, .dwe-recovery, .dwe-message, .dwe-feedback) button:not(.dwe-tool),
.dwe-favorites .dwe-outside, .dwe-apply-width button {
  flex: none; font: inherit; cursor: pointer; color: var(--dwe-action-ink, var(--dwe-accent, #4176e6)); padding: 5px 8px;
  border-radius: 7px; background: color-mix(in srgb, currentColor 8%, transparent); border: 0;
}
.dwe-favorites .dwe-outside { font-size: 11px; min-height: 26px; width: auto; }
.dwe-favorites button.dwe-tool {
  display: grid; width: 28px; height: 28px; min-height: 28px; padding: 0; place-items: center;
  background: transparent; box-shadow: none;
}
.dwe-favorites header button:not(.dwe-tool) { width: auto; min-height: 28px; padding: 3px 6px; font-size: 12px; }
.dwe-favorites .dwe-clear-favorites { color: var(--dwe-destructive-ink, #d93025); }
.dwe-favorites .dwe-favorite-location { gap: 9px; }
.dwe-favorites .dwe-favorite-location > svg { width: ${menuIconSize}px; height: ${menuIconSize}px; flex: none; }
.dwe-favorites .dwe-favorite-location[aria-current] { background: color-mix(in srgb, var(--dwe-blue) 14%, transparent); }
.dwe-limit button, .dwe-message button { margin-inline-start: 8px; }
.dwe-menu-caption { overflow-wrap: anywhere; padding: 7px 12px; font-size: 12px; font-weight: 600; }
.dwe-preview-hint:is(.dwe-preview-unavailable,.dwe-preview-placeholder) {
  align-content: center; gap: 10px; overflow: auto; overflow-wrap: anywhere; max-height: 100%;
  padding-block-start: calc(var(--dwe-preview-top-inset, 0px) + 12px); pointer-events: auto;
}
.dwe-recovery { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
` + panelStyles;

// Settings can mount without the file sidebar, including before authorization.
export const preferencesCss = `
.dwe-preferences {
  --dwe-preference-ink: #000;
  --dwe-preference-heading: #000;
  --dwe-preference-note: #b2b7bd;
  --dwe-preference-surface: #eff1f2;
  --dwe-preference-select-fill: #f5f6f7;
  --dwe-preference-picker-fill: var(--dsw-menu-surface-fill, #f8f9fa);
  --dwe-preference-switch-on: #0f1115;
  --dwe-preference-switch-off: #e0e0e0;
  --dwe-preference-switch-thumb: #fff;
  --dwe-preference-switch-on-thumb: var(--dwe-preference-switch-thumb);
  --dwe-preference-rule: #aab0b7;
  --dwe-preference-blue: #3f6fe6;
  --dwe-setting-end: min(1.6%, 9px);
  --dwe-preference-control-size: calc(28em / 15);
  --dwe-preference-control-radius: calc(8em / 15);
  box-sizing: border-box; inline-size: 100%;
  padding: calc(26em / 15) clamp(calc(16em / 15), 5%, 2em) 2.8em;
  display: grid; gap: 1.35em; container-type: inline-size;
  font-size: var(--dsh-content-font-size, 14px); line-height: 1.25; font-weight: 400;
  color: var(--dwe-preference-ink);
}
body[data-ds-dark-theme] .dwe-preferences {
  --dwe-preference-ink: var(--dsw-alias-label-primary, #d6d9df);
  --dwe-preference-heading: var(--dsw-static-neutral-00, #fff);
  --dwe-preference-note: var(--dsw-alias-label-tertiary, #a4aab4);
  --dwe-preference-surface: var(--dsw-alias-interactive-bg-hover, #292b30);
  --dwe-preference-select-fill: #292b30;
  --dwe-preference-picker-fill: var(--dsw-menu-surface-fill, #303136);
  --dwe-preference-switch-on: var(--dsw-alias-label-primary, #d6d9df);
  --dwe-preference-switch-off: #44464e;
  --dwe-preference-switch-on-thumb: #151517;
  --dwe-preference-rule: var(--dsw-alias-border-l3, #50545b);
}
.dwe-preferences fieldset {
  min-inline-size: 0; margin: 0; padding: 0; border: 0;
}
.dwe-preferences legend {
  padding: 0; font-size: inherit; line-height: 1.716; font-weight: 700;
  color: inherit;
}
.dwe-preference-rows, .dwe-preference-presets {
  box-sizing: border-box; min-inline-size: 0; inline-size: 100%;
  border: 1px solid var(--dsw-alias-settings-card-stroke, var(--dwe-preference-rule)); border-radius: 1.4em;
  padding: 1em clamp(.65em, 3.5cqi, 1.35em); margin-block-start: .55em;
}
.dwe-preference-rows { display: grid; grid-template-columns: minmax(0, 1fr); gap: calc(13em / 15); }
.dwe-preference-presets {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6em; padding: .7em;
}
.dwe-preference-preset {
  display: flex; align-items: baseline; gap: .55em; padding: .8em; border-radius: .7em;
  border: 1px solid transparent; background: var(--dwe-preference-select-fill); cursor: pointer;
}
.dwe-preference-preset:hover { background: var(--dwe-preference-surface); }
.dwe-preference-preset:has(:checked) { border-color: currentColor; }
.dwe-preference-preset:has(:focus-visible) { outline: 2px solid var(--dwe-preference-blue); outline-offset: 2px; }
.dwe-preference-preset input { margin: 0; accent-color: var(--dwe-preference-switch-on); }
.dwe-preference-preset small { display: block; margin-block-start: .35em; line-height: 1.45; }
@container (max-width: 25em) {
  .dwe-preference-presets { grid-template-columns: 1fr; }
}
.dwe-preference-motion {
  padding: .8em; border: 1px solid transparent; border-radius: .7em;
  background: var(--dwe-preference-select-fill); min-inline-size: 0;
}
.dwe-preference-motion .dwe-preference-row {
  grid-template-columns: minmax(0, 1fr) auto; padding-inline-end: 0; align-items: start;
}
.dwe-preference-motion label { font-weight: 400; }
.dwe-preference-motion .dwe-preference-description { margin-block-start: .35em; line-height: 1.45; }
.dwe-preference-row {
  display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 38%);
  align-items: center; gap: calc(10em / 15); min-block-size: 2.2em;
  padding-inline-end: var(--dwe-setting-end);
}
.dwe-preferences { container-type: inline-size; }
.dwe-preference-copy, .dwe-preference-preset, .dwe-preferences :is(h2, h3, p) { overflow-wrap: anywhere; }
.dwe-preference-copy { min-inline-size: 0; }
.dwe-preferences .dwe-preference-copy > label:has(.dwe-preference-icon) { white-space: normal; }
.dwe-preference-icon { flex-shrink: 0; }
@container (max-width: 28rem) {
  .dwe-preferences .dwe-preference-row:has(select),
  .dwe-preferences .dwe-preference-presets { grid-template-columns: minmax(0, 1fr); }
}
.dwe-preference-copy > label { display: inline; }
.dwe-preference-copy > label:has(.dwe-preference-icon) {
  display: inline-flex; align-items: center; white-space: nowrap;
}
.dwe-preference-icon {
  display: inline-grid; place-items: center; inline-size: var(--dwe-preference-control-size); block-size: var(--dwe-preference-control-size);
  margin-inline-start: calc(8em / 15); vertical-align: middle; border-radius: var(--dwe-preference-control-radius);
  background: var(--dwe-preference-surface); --dwe-icon-ink: var(--dwe-preference-heading);
}
.dwe-preference-icon > svg { inline-size: calc(22em / 15); block-size: calc(22em / 15); }
.dwe-preference-select { position: relative; min-inline-size: 0; }
.dwe-preference-row select {
  appearance: none; display: block; box-sizing: border-box; inline-size: 100%; min-block-size: 2.4em;
  padding-block: .35em; padding-inline: .9em 2.1em;
  border: 0; border-radius: .7em; background: var(--dwe-preference-select-fill);
  color: inherit; font: inherit; cursor: pointer; text-overflow: ellipsis;
}
.dwe-preference-chevron {
  position: absolute; inset-inline-end: 1.15em; inset-block-start: 50%;
  inline-size: .4em; block-size: .4em; border: solid currentColor; border-width: 0 .1em .1em 0;
  transform: translateY(-70%) rotate(45deg); pointer-events: none;
}
.dwe-preference-row select:hover:not(:open) {
  background: color-mix(in srgb, var(--dwe-preference-select-fill) 94%, currentColor);
}
.dwe-preference-range {
  display: flex; align-items: center; gap: .65em; min-inline-size: 0;
}
.dwe-preference-range input {
  appearance: none; margin: 0; flex: 1; min-inline-size: 0; block-size: 1.6em;
  background: transparent; cursor: pointer;
  accent-color: var(--dwe-preference-switch-on);
}
.dwe-preference-range input::-webkit-slider-runnable-track {
  block-size: .4em; border-radius: 999px; background: var(--dwe-preference-switch-off);
}
.dwe-preference-range input::-webkit-slider-thumb {
  appearance: none; block-size: 1em; inline-size: 1em; margin-block-start: -.3em; border: 0;
  border-radius: 50%; background: var(--dwe-preference-switch-on);
}
.dwe-preference-row:has(.dwe-width-scale) { grid-template-columns: minmax(0, 1fr); }
.dwe-width-scale { flex: 1; min-inline-size: 0; container-type: inline-size; position: relative; }
.dwe-width-scale input { display: block; width: 100%; font-size: inherit; }
.dwe-width-ticks {
  display: flex; justify-content: space-between; margin-inline: .5em; height: 1.65em;
  color: var(--dwe-preference-note); pointer-events: none;
}
.dwe-width-ticks span { position: relative; width: 1px; height: 4px; background: currentColor; }
.dwe-width-ticks span:has(b) { height: 7px; }
.dwe-width-ticks b {
  white-space: nowrap; inline-size: max-content;
  position: absolute; top: 9px; left: 50%; transform: translateX(-50%);
  font-size: .8em; font-weight: 400; font-variant-numeric: tabular-nums;
}
.dwe-width-ticks span:first-child b { transform: translateX(-.6em); }
.dwe-width-ticks span:last-child b { transform: translateX(calc(-100% + .6em)); }
@container (max-width: 235px) {
  .dwe-width-ticks span:nth-child(6) b, .dwe-width-ticks span:nth-child(18) b, .dwe-width-ticks span:nth-child(24) b { display: none; }
}
.dwe-width-scale + output { align-self: flex-start; line-height: 1.6em; min-inline-size: 7ch; }
.dwe-preference-range input:focus-visible {
  outline: 1px solid currentColor; outline-offset: 3px; border-radius: 4px;
}
.dwe-preference-range output {
  flex: none; min-inline-size: 5ch; font-variant-numeric: tabular-nums; white-space: nowrap; text-align: end;
}
body[data-ds-dark-theme] .dwe-preferences select { color-scheme: dark; }
@supports (appearance: base-select) and selector(::picker(select)) {
  .dwe-preference-row select, .dwe-preference-row select::picker(select) { appearance: base-select; }
  .dwe-preference-row select::picker-icon { display: none; }
  .dwe-preference-row select::picker(select) {
    position-area: block-end span-inline-start; justify-self: end;
    position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
    box-sizing: border-box; inline-size: max-content;
    min-inline-size: min(calc(anchor-size(inline) + 1.35em), calc(100vi - 16px));
    max-inline-size: calc(100vi - 16px); max-block-size: min(19em, calc(100dvb - 16px));
    margin-block: .24em; padding: .32em; overflow: auto;
    border: 1px solid var(--dwe-hairline, var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.04))); border-radius: .85em;
    background: var(--dwe-preference-picker-fill); color: inherit; font: inherit;
    --dsw-elevation-stroke-color: var(--dwe-hairline, var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.04)));
    backdrop-filter: var(--dsw-menu-backdrop-filter, blur(12px));
    box-shadow: var(--dsw-elevation-prominent, 0 4px 14px rgb(0 0 0 / 9%));
  }
  .dwe-preference-row option {
    align-items: center; gap: .8em; min-block-size: 2.3em; padding: .45em .6em;
    box-sizing: border-box; border-radius: .5em; cursor: pointer; white-space: normal; overflow-wrap: anywhere;
  }
  .dwe-preference-row option:is(:hover, :focus-visible) {
    background: color-mix(in srgb, currentColor 7%, transparent); outline: none;
  }
  .dwe-preference-row option::checkmark {
    content: ''; order: 1; flex: 0 0 auto; margin-inline-start: auto;
    inline-size: .62em; block-size: .32em; border: solid currentColor; border-width: 0 0 .1em .1em;
    transform: translateY(-.1em) rotate(-45deg);
  }
}
.dwe-preferences button.dwe-preference-switch {
  appearance: none; display: block; justify-self: start; box-sizing: border-box;
  block-size: 1.45em; inline-size: calc(1.45em * 58 / 32); min-block-size: 0; min-inline-size: 0;
  margin: 0; padding: 0; border: 0; border-radius: 999px;
  background: none; box-shadow: none; font: inherit; cursor: pointer;
}
.dwe-preferences button.dwe-preference-switch > svg {
  display: block; inline-size: 100%; block-size: 100%; pointer-events: none;
}
.dwe-preference-switch:dir(rtl) > svg { transform: scaleX(-1); }
.dwe-preference-switch-track { fill: var(--dwe-preference-switch-off); }
.dwe-preference-switch-thumb { fill: var(--dwe-preference-switch-thumb); }
.dwe-preference-switch[aria-checked="true"] .dwe-preference-switch-track {
  fill: var(--dwe-preference-switch-on);
}
.dwe-preference-switch[aria-checked="true"] .dwe-preference-switch-thumb {
  fill: var(--dwe-preference-switch-on-thumb); transform: translateX(26px);
}
.dwe-preference-row :is(select, button):focus-visible {
  outline: 2px solid var(--dwe-preference-blue); outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  .dwe-preference-switch-track { transition: fill 140ms ease; }
  .dwe-preference-switch-thumb { transition: fill 140ms ease, transform 140ms ease; }
}
.dwe-preference-description { margin: 0; font-size: calc(11em / 15); color: var(--dwe-preference-note); }
.dwe-preference-subgroup {
  display: grid; gap: calc(5em / 15); box-sizing: border-box; inline-size: calc(100% - var(--dwe-setting-end));
  margin-block: .4em calc(10em / 15); padding: calc(14em / 15) calc(14em / 15) calc(13em / 15) calc(20em / 15);
  border: 1px solid var(--dwe-preference-rule); border-radius: 1.4em;
}
.dwe-preference-subgroup .dwe-preference-row {
  grid-template-columns: minmax(0, 1fr) minmax(0, 38%);
  min-block-size: var(--dwe-preference-control-size); padding-inline-end: 0;
}
@container (max-width: 25em) {
  .dwe-preference-row { grid-template-columns: minmax(0, 1fr); gap: calc(8em / 15); padding-inline-end: 0; }
  .dwe-preference-subgroup { inline-size: 100%; padding-inline: .8em; }
  .dwe-preference-subgroup .dwe-preference-row:has(.dwe-preference-switch) {
    grid-template-columns: minmax(0, 1fr) auto;
  }
}
@container (max-width: 22em) {
  .dwe-preference-subgroup { padding-inline: .45em; }
  .dwe-preference-subgroup .dwe-preference-row:has(select) {
    grid-template-columns: minmax(0, 1fr) minmax(5.6em, 38%); gap: .35em;
  }
  .dwe-preference-subgroup select { padding-inline: .5em 1.35em; }
  .dwe-preference-subgroup .dwe-preference-chevron { inset-inline-end: .6em; }
  .dwe-preference-icon { margin-inline-start: .25em; }
}
@container (max-width: 17.5em) {
  .dwe-preference-subgroup .dwe-preference-row:has(select) { grid-template-columns: minmax(0, 1fr); }
  .dwe-preference-copy > label:has(.dwe-preference-icon) { white-space: normal; }
  .dwe-preference-icon { flex: none; }
}
.dwe-preferences section.dwe-advanced { margin-block-start: 1.35em; }
.dwe-preferences > details.dwe-advanced { min-inline-size: 0; }
.dwe-preferences > details.dwe-advanced:not([open]) { margin-block: -.35em; }
.dwe-advanced > h3 { margin: 0; padding-block: 6px; font: inherit; font-weight: 600; }
.dwe-advanced summary { cursor: pointer; font-weight: 600; padding-block: 6px; }
.dwe-apply-width { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: .9em; }
.dwe-apply-width > span { color: var(--dwe-preference-ink); }
.dwe-preferences .dwe-preference-description { color: color-mix(in srgb, currentColor 73%, transparent); }
.dwe-preferences button.dwe-preference-switch:disabled { cursor: not-allowed; opacity: .6; }
.dwe-preferences :is(button, select) { corner-shape: round; }
`;
