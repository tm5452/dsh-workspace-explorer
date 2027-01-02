export const previewMotionMs = 150;

export const panelStyles = `
body {
  --dwe-u: .6153846154px;
  --dwe-window-radius: calc(46 * var(--dwe-u));
  --dwe-round-size: calc(55 * var(--dwe-u));
  --dwe-rail-size: calc(49 * var(--dwe-u));
  --dwe-preview-time: ${previewMotionMs}ms;
  --dwe-preview-curve: cubic-bezier(.22,.72,.28,1);
  --dwe-ink: #61666b;
  --dwe-outline: #e4e4e4;
  --dwe-window-shadow: 0 .6154px 24.6154px -3.0769px rgb(0 0 0 / 8%);
  --dwe-button-shadow: 0 .6154px 12.3077px rgb(0 0 0 / 10%);
}
body[data-ds-dark-theme] {
  --dwe-ink: #c9cdd1;
  --dwe-outline: #434346;
  --dwe-window-shadow: 0 1px 25px -3px rgb(0 0 0 / 34%);
  --dwe-button-shadow: 0 1px 12px rgb(0 0 0 / 28%);
}
.dwe-path-drop-frame[data-drop-frame="conversation"] { z-index: 4; margin: 0; }

/* A native tab can reveal a focused control before the slide ends.
   Keep that reveal inside the tab, not on the shell's overflow box. */
div:has(> [data-rightbar-col]) { overflow: clip; }
@property --dwe-history-height { syntax: "<length>"; inherits: false; initial-value: 0px; }
@media screen {
  [data-chat-flow] [data-dwe-history-row]:not(:focus-within, [hidden], [data-turn-process-hidden]) {
    content-visibility: auto;
    contain-intrinsic-block-size: auto var(--dwe-history-height);
  }
}
@property --dwe-left-track { syntax: "<length>"; inherits: false; initial-value: 0px; }
@property --dwe-held-width { syntax: "<length>"; inherits: false; initial-value: 0px; }
/* No dock or left rail occupies space. Ignore stale transition widths
   until NEXT has finished settling the two collapsed tracks. */
[data-dwe-center-only][data-rightbar-collapsed][data-sidebar-collapsed] {
  grid-template-columns: 0px minmax(0px, 1fr) 0px !important;
}
[data-dwe-center-only] > :has(+ [data-rightbar-col]) {
  inline-size: 100% !important; min-inline-size: 0 !important; max-inline-size: 100% !important;
  box-sizing: border-box;
}
[data-dwe-pending-frame] {
  grid-template-columns: var(--dwe-left-track) minmax(0px, 1fr) var(--dwe-pending-width) !important;
  transition: none !important;
}
[data-dwe-wide-frame] {
  grid-template-columns: var(--dwe-left-track) minmax(0px, 1fr) var(--dwe-wide-width) !important;
}
[data-dwe-wide-frame] > [data-rightbar-col] [data-sidebar-right-panel="push"] {
  --dwe-drawer-width: var(--dwe-wide-width);
}
[data-dwe-overlay-frame]:has(> .dwe-path-drop-frame) > [data-rightbar-col] { z-index: 5; }
[data-dwe-overlay-frame] {
  --dsh-windows-sidebar-width: var(--dwe-left-track) !important;
  grid-template-columns: var(--dwe-left-track) minmax(0px, 1fr) 0px !important;
  transition: none !important;
}
div:has(> [data-dwe-reflow-hold] + [data-rightbar-col]) { transition: none !important; }
[data-dwe-reflow-hold] {
  inline-size: var(--dwe-held-width) !important; max-inline-size: none !important;
  min-inline-size: 0 !important; box-sizing: border-box;
}
[data-dwe-overlay-frame] > [data-rightbar-col] {
  overflow: visible; pointer-events: none; background: transparent;
}
[data-dwe-overlay-frame] > [data-rightbar-col] [data-dwe-overlay] {
  --dwe-drawer-width: var(--dwe-overlay-width);
  --dsh-dockkit-dock-layer: 10;
  padding-left: 0; max-width: none !important;
}
[data-dwe-overlay-frame] [data-side="rightbar"] { display: none; }
[data-dwe-overlay-frame] [data-dwe-overlay] [data-dockkit-strip] {
  --dsh-dockkit-strip-inline-start: 15px;
  padding-inline-end: 12px;
}

/* Only the dock cells and the attached reader travel. The shared parent
   owns fixed floats and stays at the final size and position throughout. */
[data-rightbar-col] :is([data-sidebar-right-panel="push"], [data-dwe-overlay]) {
  /* NEXT only sets --dsh-sidebar-width during entry/exit. Resolve the
     non-inherited panel width here before the dock and reader inherit it. */
  --dwe-drawer-width: var(--dsh-sidebar-right-panel-width, var(--dsh-sidebar-width, 100%));
  --dwe-offscreen: translate3d(calc(var(--dwe-drawer-width) + 24px), 0, 0);
  --dwe-slide: var(--dwe-offscreen);
  --dwe-duration: 0ms;
  --dwe-ease: cubic-bezier(.22,.75,.24,1);
  --dwe-fade: 0;
  --dwe-visible: hidden;
  --dwe-delay: var(--dwe-duration);
  top: calc(var(--dwe-panel-top) + 48 * var(--dwe-u));
  bottom: auto; right: calc(51 * var(--dwe-u));
  width: max(0px, var(--dwe-drawer-width) - 51 * var(--dwe-u)) !important;
  height: var(--dwe-stack-height, calc(100dvh - var(--dwe-panel-top) - 96 * var(--dwe-u)));
  overflow: visible; border-radius: var(--dwe-window-radius);
  transition: none;
}
[data-rightbar-col] :is([data-sidebar-right-panel="push"], [data-dwe-overlay])[data-sidebar-right-open] {
  --dwe-slide: none;
  --dwe-fade: 1; --dwe-visible: visible; --dwe-delay: 0s;
}
[data-rightbar-col] :is([data-sidebar-right-panel="push"], [data-dwe-overlay]) > :first-child:not(.dwe-panel-layer) {
  overflow: visible;
}
[data-rightbar-col] :is([data-sidebar-right-panel="push"], [data-dwe-overlay]):not([data-dwe-sidebar-restore]) :is([data-dockkit-host="dock"], [data-dockkit-empty]) {
  overflow: clip; border-radius: var(--dwe-window-radius);
}
[data-rightbar-col] [data-sidebar-right-panel="push"]:not([data-dwe-overlay])[style*="--dwe-pending-track"] {
  --dwe-drawer-width: var(--dwe-pending-track);
}
[data-dwe-changing-pair] :is([data-dockkit-host="dock"], .dwe-panel-edges, .dwe-panel-lower) {
  transition: none !important;
}
/* All native tab bodies stay connected in DockKit's grid. Only the two
   visible cells and their matching outline layers get per-column geometry. */
[data-sidebar-right-panel] { --dwe-gap: calc(22 * var(--dwe-u)); }
/* DockKit uses the first chip minimum as half-pane admission cost.
   Allow chips to use their intrinsic width on the scrollable strip. */
[data-sidebar-right-panel]:not([data-dwe-preview-split]) [data-dockkit-host="dock"] [data-dockkit-tab]:not([aria-selected="false"]:has([data-dwe-workspace-fold])) {
  min-inline-size: 18px; flex-shrink: 0;
}
[data-dwe-paired] [data-dockkit-split] {
  grid-template-columns: minmax(0, var(--dwe-first)) var(--dwe-gap) minmax(0, 1fr) !important;
}
[data-dwe-paired] [data-dockkit-divider] { display: none !important; }
[data-dwe-paired] > [data-dwe-stack="0"] { right: auto; width: var(--dwe-first); }
[data-dwe-paired] > [data-dwe-stack="1"] { left: calc(var(--dwe-first) + var(--dwe-gap)); }
.dwe-column-gap {
  position: absolute; z-index: 13; top: 0; bottom: 0; left: var(--dwe-first); width: var(--dwe-gap);
  pointer-events: none; touch-action: none; cursor: ew-resize; user-select: none; -webkit-app-region: no-drag;
}
[data-dwe-paired][data-sidebar-right-open] > .dwe-column-gap { pointer-events: auto; }
.dwe-column-gap:focus-visible { outline: 1px solid var(--dwe-accent); outline-offset: -3px; }
:is([data-sidebar-right-panel="push"], [data-dwe-overlay]) :is([data-dockkit-host="dock"], [data-dockkit-empty]),
.dwe-panel-layer > .dwe-panel-edges {
  --dwe-cell-height: var(--dwe-top-0, 100%);
  height: var(--dwe-cell-height); align-self: start; box-sizing: border-box;
}
[data-dwe-paired] [data-dockkit-host="dock"][data-dockkit-column="1"],
[data-dwe-paired] [data-dockkit-empty][style*="grid-column: 3"],
[data-dwe-paired] > [data-dwe-stack="1"] > .dwe-panel-edges { --dwe-cell-height: var(--dwe-top-1, 100%); }
[data-sidebar-right-panel="fullscreen"][data-dwe-preview-split]:not([data-dwe-overlay]) [data-dockkit-split] {
  column-gap: calc(var(--dwe-gap) / 2);
}
[data-sidebar-right-panel="fullscreen"][data-dwe-preview-split]:not([data-dwe-overlay]) [data-dockkit-divider] {
  width: var(--dwe-gap); justify-self: center; background: transparent;
}
/* Keep DockKit's hairline and hover grip centered in the enlarged hit area. */
[data-sidebar-right-panel="fullscreen"][data-dwe-preview-split]:not([data-dwe-overlay]) [data-dockkit-divider]::before { left: calc(50% - .25px); }
[data-sidebar-right-panel="fullscreen"][data-dwe-preview-split]:not([data-dwe-overlay]) [data-dockkit-divider]::after { left: 0; right: 0; }
[data-sidebar-right-panel="fullscreen"][data-dwe-preview-split]:not([data-dwe-overlay]) [data-dockkit-host="dock"] {
  overflow: clip; border-radius: var(--dwe-window-radius);
}
body [data-rightbar-col] :is([data-sidebar-right-panel="push"], [data-dwe-overlay]) :is([data-dockkit-host="dock"], [data-dockkit-empty], [data-dockkit-divider], .dwe-panel-layer) {
  transform: var(--dwe-slide); opacity: var(--dwe-fade); visibility: var(--dwe-visible);
  transition: transform var(--dwe-duration) var(--dwe-ease),
    opacity var(--dwe-duration) var(--dwe-ease), visibility 0s linear var(--dwe-delay),
    height var(--dwe-cell-time, 0ms) var(--dwe-preview-curve);
}
/* Fixed snapped readers inherit the same offset, phase and reversal as the
   dock cells. Only a drawer-initiated minimize may stay painted on exit. */
body [data-rightbar-col] :is([data-sidebar-right-panel="push"], [data-dwe-overlay])
  [data-dwe-file-preview-float][data-dwe-snapped]:not([data-dwe-float-maximized], [data-dwe-float-motion]):is(:not([data-dwe-float-minimized]), [data-dwe-float-with-drawer]) {
  transform: var(--dwe-slide); opacity: var(--dwe-fade); visibility: var(--dwe-visible);
  transition: transform var(--dwe-duration) var(--dwe-ease),
    opacity var(--dwe-duration) var(--dwe-ease), visibility 0s linear var(--dwe-delay) !important;
}
@media (prefers-reduced-motion: no-preference) {
  html:not([data-dwe-motion-off], [data-dwe-stack-resizing]) [data-rightbar-col] :is([data-sidebar-right-panel="push"], [data-dwe-overlay]):not([data-dwe-sidebar-restore]) {
    --dwe-duration: 230ms;
  }
  html:not([data-dwe-motion-off], [data-dwe-stack-resizing]) .dwe-sidebar-header-controls:not([data-dwe-shortcuts-fullscreen]) {
    transition: right 230ms cubic-bezier(.22,.75,.24,1);
  }
}
@starting-style {
  [data-rightbar-col]:not([data-dwe-sidebar-handoff] *) :is([data-sidebar-right-panel="push"], [data-dwe-overlay])[data-sidebar-right-open][data-sidebar-right-opening]:not([data-dwe-drawer-ready])
    :is([data-dockkit-host="dock"], [data-dockkit-empty], [data-dockkit-divider], .dwe-panel-layer) {
    transform: var(--dwe-offscreen); opacity: 0;
  }
}
[data-rightbar-col]:has(.dwe-panel-layer) ~ [data-side="rightbar"] { display: none; }
/* The shell changes mode just before React commits the manual pane.
   Never let the outgoing lower window participate in the first frame. */
[data-sidebar-right-panel="fullscreen"]:not([data-dwe-overlay]) > .dwe-panel-layer,
[data-sidebar-right-panel="fullscreen"]:not([data-dwe-overlay]) [data-dockkit-host="dock"] .dwe:not([data-dwe-full-preview]) > :is(.dwe-preview-mount, .dwe-divider) { display: none; }
[data-sidebar-right-panel="fullscreen"]:not([data-dwe-overlay]) [data-dockkit-host="dock"] .dwe[data-preview-open]:not([data-dwe-full-preview]) { display: flex; }
.dwe-panel-layer, .dwe-panel-edges {
  position: absolute; inset: 0; pointer-events: none; border-radius: var(--dwe-window-radius);
}
.dwe-panel-layer { z-index: 12; }
.dwe-panel-layer > .dwe-panel-edges { box-shadow: var(--dwe-window-shadow); }
.dwe-panel-edges { z-index: 1; }
.dwe-panel-edges::before {
  content: ''; position: absolute; inset: 0; border-radius: inherit;
  box-shadow: inset 0 0 0 var(--dwe-u) var(--dwe-outline);
}
/* The lower frame owns its shadow independently of reader replacement. */
.dwe-panel-lower { box-shadow: var(--dwe-window-shadow); isolation: isolate; }
.dwe-panel-lower > .dwe-panel-content { isolation: isolate; }
.dwe-panel-lower {
  position: absolute; inset: auto 0 0;
  border-radius: inherit; pointer-events: auto; height: var(--dwe-reader-height);
}
.dwe-panel-lower[inert] { pointer-events: none; }
.dwe[data-dwe-full-browser]:not([data-preview-open]),
.dwe[data-preview-open][data-dwe-preview-leaving] {
  display: grid; grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(0px, 1fr) 0 minmax(0px, 0fr);
}
.dwe[data-dwe-preview-leaving] > .dwe-divider { visibility: hidden; }
/* The list can reclaim the whole grid slot. The reader itself only moves
   between half and full height, with text and controls at their normal size. */
.dwe[data-dwe-full-browser] { container-type: size; }
.dwe[data-dwe-full-preview] > .dwe-preview-mount {
  --dwe-reader-height: clamp(min(72px, 44cqh), 100cqh * var(--dwe-reader-share),
    100cqh - min(var(--dwe-folder-min, 123px), 48cqh));
  align-self: end; position: relative; overflow: clip;
  background: var(--dsw-alias-bg-base, Canvas);
  height: var(--dwe-reader-height);
}
.dwe[data-dwe-full-preview][data-dwe-compact-audio] > .dwe-preview-mount {
  --dwe-reader-height: min(118px, 44cqh);
}
.dwe-panel-lower[inert],
.dwe[data-dwe-full-preview][data-dwe-preview-leaving] > .dwe-preview-mount {
  height: calc(var(--dwe-reader-height) / 2); opacity: 0;
}
@media (prefers-reduced-motion: no-preference) {
  html:not([data-dwe-motion-off], [data-dwe-stack-resizing]) [data-rightbar-col]
    :is([data-sidebar-right-panel="push"], [data-dwe-overlay])[data-sidebar-right-open]:not([data-dwe-sidebar-restore]) {
    --dwe-cell-time: var(--dwe-preview-time);
  }
  html:not([data-dwe-motion-off], [data-dwe-stack-resizing]) .dwe-panel-layer > .dwe-panel-edges {
    transition: height var(--dwe-preview-time) var(--dwe-preview-curve);
  }
  html:not([data-dwe-motion-off], [data-dwe-stack-resizing]) .dwe-panel-lower,
  html:not([data-dwe-motion-off]) .dwe[data-dwe-full-preview]:not([data-dwe-divider-drag]) > .dwe-preview-mount {
    transition: height var(--dwe-preview-time) var(--dwe-preview-curve),
      opacity var(--dwe-preview-time) var(--dwe-preview-curve);
  }
  html:not([data-dwe-motion-off]) .dwe[data-dwe-full-preview]:not([data-dwe-divider-drag]) {
    transition: grid-template-rows var(--dwe-preview-time) var(--dwe-preview-curve);
  }
  @starting-style {
    html:not([data-dwe-motion-off]) .dwe-panel-lower:not([inert]),
    html:not([data-dwe-motion-off]) .dwe[data-dwe-full-preview] > .dwe-preview-mount {
      height: calc(var(--dwe-reader-height) / 2); opacity: 0;
    }
  }
}
[data-dwe-sidebar-handoff] .dwe-panel-lower { transition: none !important; }
.dwe.dwe-panel-content {
  flex-direction: row; border-radius: inherit; background: var(--dsw-alias-bg-base, Canvas);
}
/* Keep one stable body box as async readers arrive. The top inset lives
   inside each scroll surface, and only the two floating tools intercept input. */
.dwe-preview-pane-host > .dwe-preview {
  --dwe-cap-inset: calc(var(--dwe-window-radius) - var(--dwe-round-size) / 2);
  --dwe-preview-bar-height: calc(var(--dwe-cap-inset) + var(--dwe-round-size));
  position: relative; isolation: isolate;
}
.dwe-preview-pane-host > .dwe-preview > header.dwe-preview-bar {
  --dwe-label-inset: var(--dwe-cap-inset);
  z-index: 3; background: transparent; pointer-events: none;
  padding: var(--dwe-cap-inset) var(--dwe-cap-inset) 0;
}
.dwe-preview-pane-host .dwe-preview-bar > .dwe-inline-file,
.dwe-preview-pane-host .dwe-preview-bar > .dwe-preview-float-controls > button {
  height: var(--dwe-round-size); box-sizing: border-box;
  background: var(--dwe-tool-background);
}
.dwe-preview-pane-host .dwe-preview-bar > .dwe-preview-float-controls > button {
  width: var(--dwe-round-size); color: var(--dwe-ink);
}
.dwe-preview-pane-host .dwe-preview-bar > .dwe-preview-float-controls > button:hover:enabled {
  background: var(--dwe-tool-hover);
}
.dwe-preview-pane-host .dwe-preview-bar > .dwe-preview-float-controls { pointer-events: auto; }
.dwe-preview-pane-host .dwe-inline-file {
  --dwe-tool-size: var(--dwe-round-size); overflow: clip; color: var(--dsw-alias-label-primary, inherit);
}
.dwe-preview-pane-host .dwe-inline-file .dwe-preview-name { height: 100%; }
.dwe-preview-pane-host .dwe-inline-file button.dwe-preview-drag,
.dwe-preview-pane-host .dwe-inline-file button.dwe-preview-drag:hover:not(:disabled) {
  padding-inline: calc((var(--dwe-round-size) - var(--dwe-file-icon-size)) / 2) calc(var(--dwe-round-size) * .42);
}
/* Animate the two siblings together. Their combined width paints the
   capsule, so the pin never changes the filename's animation target. */
@media (hover: hover) {
  .dwe-inline-file > .dwe-preview-tabs {
    interpolate-size: allow-keywords;
    min-width: var(--dwe-round-size);
  }
  .dwe-inline-file[data-dwe-label-folded]:not(:hover, :has(:focus-visible)) > .dwe-preview-tabs {
    width: var(--dwe-round-size);
  }
  .dwe-inline-file[data-dwe-label-folded]:not(:hover, :has(:focus-visible)) .dwe-preview-filename {
    opacity: 0;
  }
}
.dwe-preview-pane-host > .dwe-preview > .dwe-preview-body {
  margin-block-start: calc(-1 * var(--dwe-preview-bar-height));
  --dwe-preview-top-inset: var(--dwe-preview-bar-height);
  --dwe-preview-action-start: calc(var(--dwe-preview-bar-height) + var(--dwe-preview-action-inset));
}
.dwe-preview-pane-host > .dwe-preview > .dwe-preview-body:has(.dwe-image-scroll, .dwe-video-viewport) {
  --dwe-preview-top-inset: 0px;
}
/* Keep CodeMirror mounted when the shared reader moves to a window. */
.dwe-native-editor [data-code-viewer] .cm-editor {
  font-size: var(--dsh-terminal-font-size, 13px) !important;
  line-height: 1.55;
}
.dwe-preview-pane-host .dwe-native-editor [data-code-viewer] > :first-child:has(button):not(:has(.cm-editor)) {
  display: none;
}
.dwe-preview-pane-host .dwe-native-editor .cm-scroller {
  box-sizing: border-box;
  padding-block-start: var(--dwe-preview-top-inset, 0px);
}
.dwe-preview-pane-host .dwe-preview-cover {
  padding-block-start: calc(6px + var(--dwe-preview-bar-height));
  min-height: calc(106px + var(--dwe-preview-bar-height));
}
/* Keep embedded readers intact. Their leading space scrolls with the outer surface. */
.dwe-preview-pane-host .dwe-preview-surface:has(> :is(.dwe-html-preview, .dshpx-root))::before {
  content: ''; display: block; height: var(--dwe-preview-bar-height);
}
.dwe-preview-pane-host .dwe-music-viewport {
  padding: calc(var(--dwe-preview-bar-height) + 23px) 20px 28px;
}
.dwe-panel-content > .dwe-preview-pane-host { flex: 1 1 0; overflow: clip; }
.dwe-panel-content > .dwe-preview-pane-host[hidden] { display: none; }
.dwe-panel-edges > div {
  position: absolute; pointer-events: auto; touch-action: none; user-select: none; -webkit-app-region: no-drag;
}
.dwe-size-left { left: -5px; width: 10px; inset-block: var(--dwe-window-radius); cursor: ew-resize; }
.dwe-size-bottom { display: none; cursor: ns-resize; }
.dwe-panel-layer[data-dwe-joined] > .dwe-panel-edges > .dwe-size-bottom {
  display: block; inset-inline: 0; top: 100%; bottom: auto; height: var(--dwe-gap);
}
html[data-dwe-stack-resizing] [data-rightbar-col] { user-select: none; }
html[data-dwe-stack-resizing] iframe { pointer-events: none; }
html[data-dwe-stack-resizing] [data-dwe-drag-frame] { transition: none !important; }
:is([data-sidebar-right-panel="push"], [data-dwe-overlay]):not([data-sidebar-right-open]) :is(.dwe-panel-lower, .dwe-panel-edges > div) { pointer-events: none; }

:is([data-sidebar-right-panel="push"], [data-dwe-overlay]) [data-dockkit-host="dock"] .dwe[data-preview-open] { display: flex; }
:is([data-sidebar-right-panel="push"], [data-dwe-overlay]) [data-dockkit-host="dock"] .dwe > :is(.dwe-preview-mount, .dwe-divider) { display: none; }
[data-dockkit-host="dock"] .dwe-status-bar {
  position: absolute; inset: auto 0 0; z-index: 3; height: 0; padding: 0; border: none;
  pointer-events: none; background: none;
}
[data-dockkit-host="dock"] .dwe-status { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
[data-dockkit-host="dock"] .dwe-status-bar > :is(.dwe-search-pages, .dwe-extension-group):not(:empty) {
  pointer-events: auto; position: relative; bottom: var(--dwe-window-radius); margin-inline-start: var(--dwe-window-radius);
  background: var(--dwe-tool-background); border-radius: 999px;
}
[data-dockkit-host="dock"] .dwe-list { padding-bottom: calc(80 * var(--dwe-u)); }
[data-dockkit-host="dock"] .dwe .dwe-status-bar button.dwe-tool[data-dwe-tool="preview"] {
  --dwe-inset: calc(var(--dwe-window-radius) - var(--dwe-round-size) / 2);
  position: absolute; right: var(--dwe-inset); bottom: var(--dwe-inset);
  width: var(--dwe-round-size); height: var(--dwe-round-size); pointer-events: auto;
  border-radius: 50%; background: var(--dwe-tool-background); padding: 0; justify-content: center;
  color: var(--dwe-ink); --dwe-icon-ink: currentColor; opacity: 1;
}
[data-dockkit-host="dock"] .dwe .dwe-status-bar button.dwe-tool[data-dwe-tool="preview"]:disabled {
  opacity: .55; cursor: default;
}
[data-dockkit-host="dock"] .dwe .dwe-status-bar button[data-dwe-tool="preview"]:disabled svg {
  --dwe-icon-ink: currentColor; opacity: .55;
}
[data-dockkit-host="dock"] .dwe-status-bar button[data-dwe-tool="preview"]::before { display: none; }
[data-dockkit-host="dock"] .dwe-status-bar button[data-dwe-tool="preview"] > svg { width: 22px; height: 22px; }
[data-dockkit-host="dock"] .dwe .dwe-status-bar button.dwe-tool[data-dwe-tool="preview"]:hover:enabled { background: var(--dwe-tool-hover); }
[data-dockkit-host="dock"] .dwe .dwe-status-bar button.dwe-tool[data-dwe-tool="preview"]:active:enabled { background: var(--dwe-tool-active); }
/* Floating controls inside the readers share a persistent hairline. Keep
   the shortcut rail's grouped hover and the window shadows independent. */
:is(.dwe-preview-pane-host .dwe-preview-bar > .dwe-inline-file,
    .dwe-preview-pane-host .dwe-preview-bar > .dwe-preview-float-controls > button,
    [data-dockkit-host="dock"] .dwe-status-bar > :is(.dwe-search-pages, .dwe-extension-group):not(:empty),
    [data-dockkit-host="dock"] .dwe-status-bar button[data-dwe-tool="preview"],
    .dwe-zoom-controls > button) {
  --dwe-edge: inset 0 0 0 var(--dwe-u) var(--dwe-outline);
  box-shadow: var(--dwe-edge);
  &:hover:not(:disabled) { box-shadow: var(--dwe-edge), var(--dwe-button-shadow); }
}
.dwe-preview-body button:is(.dwe-preview-media-action, .dwe-extension-button, .dwe-selection-quote):hover:enabled {
  box-shadow: var(--dwe-floating-tool-shadow);
}
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-dwe-motion-off]) :is(.dwe-preview-pane-host .dwe-inline-file,
      .dwe-preview-pane-host .dwe-preview-bar > .dwe-preview-float-controls > button,
      [data-dockkit-host="dock"] .dwe-status-bar > :is(.dwe-search-pages, .dwe-extension-group),
      [data-dockkit-host="dock"] .dwe-status-bar button[data-dwe-tool="preview"],
      .dwe-zoom-controls > button, .dwe-preview-body button:is(.dwe-preview-media-action, .dwe-extension-button,
        .dwe-selection-quote)) {
    transition: box-shadow 160ms ease-out;
  }
}
.dwe-sidebar-header-controls {
  --dwe-tool-size: var(--dwe-rail-size);
  --dwe-floating-tool-shadow: var(--dwe-button-shadow);
  --dwe-file-shortcut-border: var(--dwe-outline);
  --dwe-floating-tool-fill: 100%;
  gap: calc(6 * var(--dwe-u));
}
html[data-platform="darwin"]:not([data-fullscreen]) .dwe-sidebar-header-controls { --dwe-window-content-top: var(--dsh-frame-top-clearance, 48px); }
.dwe-sidebar-header-controls .dwe-preview-float-dock, .dwe-sidebar-header-controls .dwe-extension-group { gap: inherit; }
.dwe-sidebar-header-controls > button,
.dwe-sidebar-header-controls :is(.dwe-float-dock-button, .dwe-float-dock-more, .dwe-extension-button) {
  border: 0; border-radius: 50%; backdrop-filter: none; color: var(--dwe-ink);
  box-shadow: var(--dwe-floating-tool-shadow), inset 0 0 0 var(--dwe-u) var(--dwe-outline);
}
.dwe-sidebar-header-controls > button, .dwe-sidebar-header-controls :is(.dwe-float-dock-more, .dwe-extension-button) {
  background: var(--dwe-tool-state-background, var(--dwe-tool-background));
}
.dwe-sidebar-header-controls .dwe-float-dock-file-icon { width: 100%; }
.dwe-sidebar-header-controls .dwe-float-dock-label, .dwe-float-dock-drag-face, .dwe-float-dock-drag { border-radius: 999px; }
.dwe-sidebar-header-controls > button:not(:disabled):hover { background: var(--dwe-tool-hover); }
.dwe-sidebar-header-controls > button > svg { width: 16px; height: 16px; }

.dwe-float-dock-drag { --dwe-tool-size: var(--dwe-rail-size); }
.dwe-sidebar-header-controls .dwe-shortcut-progress { border-radius: 999px; }
.dwe-sidebar-header-controls .dwe-float-dock-label { padding-inline: 4px; }
[data-dockkit-strip] [data-dwe-split-proxy] { --dwe-icon-ink: currentColor; }
.dwe-sidebar-header-controls .dwe-float-dock-label-close, .dwe-sidebar-header-controls .dwe-shortcut-play { border-radius: 50%; }
:is([data-sidebar-right-panel="push"], [data-dwe-overlay]) [data-dockkit-host="dock"] [data-dockkit-strip] {
  box-sizing: border-box; min-height: calc(64 * var(--dwe-u)); padding-top: 4px;
}
[data-dockkit-host="dock"] .dwe button[data-dwe-tool="preview"] svg { --dwe-icon-ink: var(--dwe-ink); }
[data-dockkit-host="dock"] .dwe button[data-dwe-tool="preview"] svg :is(rect, line) { stroke-width: 2.7; }

/* The host gives buttons a superellipse corner shape. A large radius
   alone still produces a rounded square, so explicitly request arcs. */
:is(.dwe, .dwe-sidebar-header-controls, .dwe-file-menu, .dwe-favorites, .dwe-preferences,
  .dwe-dialog-actions, .dwe-preview-float-controls, .dwe-search-pages, .dwe-extension-group) button:not(.dwe-tile),
.dwe-preferences select, button.dwe-message-quote, button.dwe-guide-compat-computer,
:is(.dwe-pane-control, .dwe-float-dock-label, .dwe-float-dock-drag-face, .dwe-shortcut-drop-label,
  .dwe-shortcut-progress, .dwe-shortcut-progress > span, .dwe-path-field, .dwe-search-bar,
  .dwe-preview-name, .dwe-inline-file, .dwe-selection-quote, .dwe-preview-quote, .dwe-quote, .dwe-tool),
[data-sidebar-right-panel] [data-dockkit-strip] [data-dockkit-tab],
[data-sidebar-right-panel] [data-dockkit-strip] :is(button, [data-dockkit-tab-close], [data-dockkit-add-tab]),
[data-dwe-file-preview-float] [data-dockkit-float-grip] button {
  border-radius: 9999px !important; corner-shape: round !important;
}
.dwe-sidebar-header-controls > button,
.dwe-sidebar-header-controls :is(.dwe-float-dock-button, .dwe-extension-button, .dwe-float-dock-more),
[data-dockkit-host="dock"] .dwe-status-bar button[data-dwe-tool="preview"] {
  box-sizing: border-box; aspect-ratio: 1; border-radius: 50% !important;
  flex-shrink: 0;
}
.dwe-sidebar-header-controls > button,
.dwe-sidebar-header-controls :is(.dwe-float-dock-button, .dwe-extension-button, .dwe-float-dock-more) {
  width: var(--dwe-rail-size); height: var(--dwe-rail-size);
}
.dwe-sidebar-header-controls .dwe-float-dock-label { overflow: visible; }
.dwe-path-field { padding-inline-start: 4px; }
.dwe-folder .dwe-row:not(.dwe-tile) { padding-inline-start: 9px; }
.dwe-preview-pane-host .dwe-preview-bar > .dwe-preview-float-controls { opacity: 1; }
.dwe-path-drop-frame[data-drop-frame="conversation"] .dwe-drop-card {
  padding-inline-end: calc(12px + var(--dwe-chat-gutter, 0px));
}
[data-dwe-sidebar-handoff] :is([data-sidebar-right-panel="push"], [data-dwe-overlay]),
[data-dwe-sidebar-handoff] [data-sidebar-right-panel] .dwe-panel-layer,
body:has([data-dwe-sidebar-handoff]) .dwe-sidebar-header-controls {
  transition: none !important; animation: none !important;
}
`;
