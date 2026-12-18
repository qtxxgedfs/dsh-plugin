# Sidebar tab navigation

Adds visible left/right controls to an overflowing **right-Sidebar tab strip**, so tabs hidden beyond either edge can be found and selected without hunting for a trackpad gesture or wheel direction.

## What it does

- When tabs fit the strip, nothing changes: no arrows are rendered in the layout.
- When tabs overflow, a small **left** chevron button appears at the left edge of the tab scroller as soon as there is content to its left, and a **right** chevron button appears at the right edge while there is content to its right. At the start only the right arrow is available; in the middle both; at the end only the left.
- Each click scrolls smoothly by roughly four-fifths of the visible tab-box width (at least 96 CSS px). With `prefers-reduced-motion: reduce`, the scroll is immediate.
- The existing active-tab alignment, mouse-wheel horizontal scrolling, keyboard tab selection, close controls, drag reordering, split panes, and floating panes are left to Dockkit. The arrows are ordinary `<button type="button">` controls with localized `aria-label`, `title`, and `aria-controls`; they enter the tab order only while visible. If a focused arrow disappears at an endpoint, focus moves to the reverse arrow, or to the active tab when both arrows disappear.

## Visual design

The arrow controls are **24 × 24 CSS px** rounded-square ghost buttons that sit inside the strip's existing 24px edge fade band, at the vertical centre of the 28px tab row. They use only host theme tokens:

- Rest: the base surface (`--dsw-alias-bg-base`) with a fine inset `--dsw-alias-border-l2` hairline and a 14px chevron in `--dsw-alias-label-secondary`. The base surface is used rather than the active-tab fill so hover still has a distinct solid step in dark mode as well as light mode.
- Hover: the solid active-tab fill (`--dsw-alias-markdown-tag`), primary label ink, and the same hairline. A solid fill is used deliberately so faded tab glyphs underneath do not show through a translucent hover colour.
- Active press: the same solid fill and a subtle 0.5px downward nudge for tactile feedback.
- Focus-visible: the host focus ring width/colour tokens with a negative outline offset so the ring stays inside the strip.

Unlike an in-flow toolbar, the overlay chevrons do **not** take width away from the tabs: the tab scroller keeps its original full width, so more title text and the active tab's close control stay visible. The controls are deliberately overlays inside the 24px edge fade band that already signals hidden content; their opaque 24px surface can replace glyph fragments that are already fading in that band, but they do not occupy a readable, fully faded-in title region. This is an overlay affordance, not a zero-overlap gutter. Dockkit's active-chip alignment uses `scroll-padding-inline` so the selected tab clears the band when the scroller has enough room. At an extreme, the unavailable direction is hidden rather than leaving a dead button beside the first/last tab.

The buttons are added per right-Sidebar tab strip dynamically. Dockkit replaces the strip when the active tab changes, and the plugin re-attaches to the new strip. Each pane gets its own pair of controls. A pane whose tab scroller is narrower than **80 CSS px** (for example a narrow split pane) keeps Dockkit's native scrolling without overlay buttons, so the two 24px controls can never overlap each other.

## Implementation note

Dockkit exposes no slot for controls inside its tab strip, so this client plugin places two buttons beside each `[data-sidebar-right-session] [data-dockkit-strip]` (outside its `role="tablist"`), absolutely positioned over the strip's edge fades, and observes the scroller's `scroll`, `ResizeObserver`, and right-Sidebar DOM changes. It does not replace, fork, or patch Dockkit or any shipped package. The enhancement removes its buttons, attribute, observers, listeners, and style element when the plugin unloads or reloads.

Known limitations:

- It is coupled to Dockkit's stable `data-dockkit-strip*` hooks and right-Sidebar session container. If a future DSH version changes that markup, the plugin should be updated (or the same controls become a native Dockkit slot).
- Panes narrower than 80 CSS px get no overlay controls and rely on Dockkit's native horizontal wheel/active-chip scrolling.
- Verification so far covers the light theme, single-pane right Sidebar at its normal width. Dark-theme tokens and very narrow split panes are designed/guarded from source, not visually exercised.

## Compatibility

- Built for DeepSeek Harness `0.3.0-rc.3` (`engines.dsh: ^0.3.0-rc.3`).
- Pure Client bundle; no Host services, data, or settings.
- The bundle's [icon](icon.svg) and [English](locale/en.json) / [Chinese](locale/zh.json) metadata are exported for Plugins display.
