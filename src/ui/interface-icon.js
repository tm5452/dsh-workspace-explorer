import { browserId } from '../browser-tools.js';
import { interfaceIconAssets } from './interface-icon-assets.js';

export const toolbarIconSize = 22;
export const navigationIconScale = 0.8;
export const menuIconSize = toolbarIconSize * navigationIconScale;

function uniqueMarkup(asset, prefix) {
  let { markup } = asset;
  for (const id of asset.ids ?? []) {
    const qualified = prefix + '-' + id;
    markup = markup.replaceAll(`id="${id}"`, `id="${qualified}"`)
      .replaceAll(`url(#${id})`, `url(#${qualified})`)
      .replaceAll(`href="#${id}"`, `href="#${qualified}"`);
  }
  return markup;
}

function InterfaceIcon({ name, size, mark, menu }) {
  const asset = interfaceIconAssets[name];
  const prefix = 'dwe-icon-' + react.useId();
  const artwork = { __html: uniqueMarkup(asset, prefix) };
  const dockGlyph = 'dsw-icon-panel-left-outline-regular';
  const hostIcon = name === 'dock-to-sidebar' && document.getElementById(dockGlyph)
    ? react.createElement('use', { href: '#' + dockGlyph }) : null;
  return react.createElement('svg', {
    className: menu ? 'dwe-interface-icon dwe-conversation-menu-icon' : 'dwe-interface-icon', width: size, height: size,
    viewBox: asset.viewBox, fill: 'none', focusable: 'false', 'aria-hidden': true, 'data-dwe-interface-icon': name,
    dangerouslySetInnerHTML: mark || hostIcon ? undefined : artwork,
  }, mark ? react.createElement(react.Fragment, null,
    react.createElement('g', { dangerouslySetInnerHTML: artwork }), mark) : hostIcon);
}

export function icon(name, size = toolbarIconSize, mark) {
  return react.createElement(InterfaceIcon, { name, size, mark });
}

export function conversationMenuIcon(name) {
  return react.createElement(InterfaceIcon, { name, size: menuIconSize, menu: true });
}

export function mountIcon(element, name) {
  const asset = interfaceIconAssets[name];
  element.setAttribute('viewBox', asset.viewBox);
  element.innerHTML = asset.ids ? uniqueMarkup(asset, 'dwe-icon-' + browserId()) : asset.markup;
}
