/**
 * Sidebar tab navigation for DeepSeek Harness.
 *
 * Dockkit's tab strip is already a horizontal scroller with an active-chip
 * `scrollIntoView`, but it draws no scrollbar or edge controls. This enhancement
 * keeps that native scroller and adds two accessible chevron buttons when — and
 * only when — its tabs actually overflow. The buttons occupy their own space in
 * the strip, so they never cover a tab title or a close control.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-sidebar-tabs',
  factory() {
    const LEFT_SVG = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M9.55 3.85 5.4 8l4.15 4.15" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    const RIGHT_SVG = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6.45 3.85 10.6 8l-4.15 4.15" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>'

    const STYLE = `
.dsh-tabscroll-btn {
  position: absolute;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin: 0;
  padding: 0;
  color: var(--dsw-alias-label-secondary);
  line-height: 1;
  background: var(--dsw-alias-bg-base);
  box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l2);
  border: 0;
  border-radius: var(--dsw-radius-sm, 8px);
  cursor: pointer;
  -webkit-app-region: no-drag;
  transition: color 120ms ease-out, background-color 120ms ease-out, box-shadow 120ms ease-out, transform 80ms ease-out;
}
.dsh-tabscroll-btn[hidden] {
  display: none;
}
[data-dsh-tabscroll-host] {
  position: relative;
}
.dsh-tabscroll-btn svg {
  display: block;
  flex: none;
  width: 14px;
  height: 14px;
  pointer-events: none;
}
@media (hover: hover) {
  .dsh-tabscroll-btn:hover {
    color: var(--dsw-alias-label-primary);
    background: var(--dsw-alias-markdown-tag);
    box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l2);
  }
}
.dsh-tabscroll-btn:active {
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-markdown-tag);
  box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l2);
  transform: translateY(0.5px);
}
.dsh-tabscroll-btn:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)));
  outline-offset: -2px;
}
@media (prefers-reduced-motion: reduce) {
  .dsh-tabscroll-btn { transition: none; }
}
`

    const COPY = {
      zh: { left: '向左查看标签页', right: '向右查看标签页' },
      en: { left: 'Scroll tabs left', right: 'Scroll tabs right' },
    }

    const BUTTON_SIZE = 24
    const MIN_STEP = 96
    // Below this width two 24px edge controls would crowd each other or a
    // narrow split pane. Such a pane keeps Dockkit's native scrolling only.
    const MIN_OVERLAY_WIDTH = 80

    /** Install the enhancement for one client lifetime; returns its disposer. */
    function install() {
      if (typeof document === 'undefined' || document.body === null) return () => {}

      const style = document.createElement('style')
      style.setAttribute('data-dsh-sidebar-tabs-style', '')
      style.textContent = STYLE
      document.head.appendChild(style)

      const states = new Set()
      const byStrip = new WeakMap()
      let disposed = false
      let frame = 0
      let sequence = 0

      const language = () => /^zh/i.test(document.documentElement.lang || navigator.language || '') ? COPY.zh : COPY.en

      const stopState = (state) => {
        if (!states.delete(state)) return
        state.destroyed = true
        byStrip.delete(state.strip)
        state.resize?.disconnect()
        state.scroller.removeEventListener('scroll', state.onScroll)
        state.anchor.removeAttribute('data-dsh-tabscroll-host')
        state.left.remove()
        state.right.remove()
      }

      const update = (state) => {
        if (disposed || state.destroyed) return
        const { scroller, left, right, strip, anchor } = state
        if (!strip.isConnected || !scroller.isConnected || !anchor.isConnected) {
          stopState(state)
          return
        }
        const labels = language()
        left.setAttribute('aria-label', labels.left)
        left.setAttribute('title', labels.left)
        right.setAttribute('aria-label', labels.right)
        right.setAttribute('title', labels.right)
        const max = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
        const overflows = scroller.clientWidth >= MIN_OVERLAY_WIDTH && max > 1
        const canGoLeft = overflows && scroller.scrollLeft > 1
        const canGoRight = overflows && scroller.scrollLeft < max - 1
        const focused = document.activeElement
        left.hidden = !canGoLeft
        right.hidden = !canGoRight
        // Hiding the arrow that just lost focus at an endpoint would otherwise
        // drop keyboard focus to <body>. Hand it to the reverse arrow, or back
        // to the active chip when the whole overlay must disappear.
        if (focused === left && left.hidden) {
          const target = right.hidden
            ? scroller.querySelector('[role="tab"][aria-selected="true"]')
            : right
          target?.focus({ preventScroll: true })
        } else if (focused === right && right.hidden) {
          const target = left.hidden
            ? scroller.querySelector('[role="tab"][aria-selected="true"]')
            : left
          target?.focus({ preventScroll: true })
        }
        if (!canGoLeft && !canGoRight) return
        const anchorRect = anchor.getBoundingClientRect()
        const scrollerRect = scroller.getBoundingClientRect()
        const originX = anchorRect.left + anchor.clientLeft
        const originY = anchorRect.top + anchor.clientTop
        const top = scrollerRect.top - originY + Math.max(0, (scrollerRect.height - BUTTON_SIZE) / 2)
        const leftInset = scrollerRect.left - originX
        const rightInset = scrollerRect.right - originX - BUTTON_SIZE
        left.style.top = `${top}px`
        right.style.top = `${top}px`
        left.style.left = `${leftInset}px`
        right.style.left = `${rightInset}px`
      }

      const scroll = (state, direction) => {
        const { scroller, left, right } = state
        const button = direction < 0 ? left : right
        if (button.hidden) return
        const step = Math.max(MIN_STEP, Math.round(scroller.clientWidth * 0.82))
        const behavior = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
        scroller.scrollBy({ left: direction * step, behavior })
        // A click at an extreme is already reflected; a smooth scroll's later
        // scroll events refresh both arrows until the destination is reached.
        update(state)
      }

      const attach = (strip) => {
        if (disposed || byStrip.has(strip)) return
        const anchor = strip.parentElement
        if (!(anchor instanceof HTMLElement)) return
        const scroller = strip.querySelector(':scope > [data-dockkit-strip-tabs]')
        if (!(scroller instanceof HTMLElement)) return
        if (scroller.id === '') scroller.id = `dsh-tabscroll-scroller-${++sequence}`

        const left = document.createElement('button')
        left.type = 'button'
        left.className = 'dsh-tabscroll-btn'
        left.dataset.dshTabscroll = 'left'
        left.setAttribute('data-window-drag-exclude', '')
        left.innerHTML = LEFT_SVG

        const right = document.createElement('button')
        right.type = 'button'
        right.className = 'dsh-tabscroll-btn'
        right.dataset.dshTabscroll = 'right'
        right.setAttribute('data-window-drag-exclude', '')
        right.innerHTML = RIGHT_SVG

        left.setAttribute('aria-controls', scroller.id)
        right.setAttribute('aria-controls', scroller.id)
        left.hidden = true
        right.hidden = true
        anchor.setAttribute('data-dsh-tabscroll-host', '')

        const state = {
          strip, anchor, scroller, left, right,
          destroyed: false,
          resize: undefined,
          onScroll: () => requestUpdate(state),
        }
        left.addEventListener('click', (event) => {
          event.stopPropagation()
          scroll(state, -1)
        })
        right.addEventListener('click', (event) => {
          event.stopPropagation()
          scroll(state, 1)
        })
        // Keep a button press from starting the strip's window-drag or pane
        // focus gesture; the native button's own click/focus still runs.
        for (const button of [left, right]) {
          button.addEventListener('pointerdown', (event) => { event.stopPropagation() })
        }
        scroller.addEventListener('scroll', state.onScroll, { passive: true })
        if (typeof ResizeObserver !== 'undefined') {
          state.resize = new ResizeObserver(() => update(state))
          state.resize.observe(scroller)
        }
        byStrip.set(strip, state)
        states.add(state)
        // Keep both controls outside Dockkit's role="tablist": left precedes it
        // for DOM/tab order; right follows it, as the visual order does.
        anchor.insertBefore(left, strip)
        anchor.append(right)
        update(state)
      }

      const updateAll = () => {
        for (const state of [...states]) update(state)
      }

      const discover = () => {
        for (const strip of document.querySelectorAll('[data-sidebar-right-session] [data-dockkit-strip]')) {
          attach(strip)
        }
        for (const state of [...states]) {
          if (!state.strip.isConnected || !state.scroller.isConnected || !state.anchor.isConnected) stopState(state)
        }
        updateAll()
      }

      const pendingUpdates = new Set()
      function requestUpdate(state) {
        if (disposed || state.destroyed) return
        const wasIdle = pendingUpdates.size === 0
        pendingUpdates.add(state)
        if (!wasIdle) return
        queueMicrotask(() => {
          const pending = [...pendingUpdates]
          pendingUpdates.clear()
          for (const queued of pending) update(queued)
        })
      }

      let queuedDiscover = false
      function requestDiscover() {
        if (disposed || queuedDiscover) return
        queuedDiscover = true
        // Coalesce the burst of DOM commits from a React render into one scan.
        frame = requestAnimationFrame(() => {
          frame = 0
          queuedDiscover = false
          if (!disposed) discover()
        })
      }

      const isRelevant = (node) => {
        if (!(node instanceof Element)) return false
        return node.matches('[data-dockkit-strip], [data-dockkit-strip-tabs], [data-dockkit-tab], [data-sidebar-right-session]')
          || node.querySelector('[data-dockkit-strip], [data-dockkit-strip-tabs], [data-dockkit-tab]') !== null
      }

      const observer = new MutationObserver((records) => {
        for (const record of records) {
          if (record.type === 'characterData') {
            if (record.target.parentElement?.closest('[data-dockkit-strip]') != null) {
              requestDiscover()
              return
            }
            continue
          }
          if (record.target instanceof Element && record.target.closest('[data-dockkit-strip]') !== null) {
            requestDiscover()
            return
          }
          for (const node of [...record.addedNodes, ...record.removedNodes]) {
            if (isRelevant(node)) {
              requestDiscover()
              return
            }
          }
        }
      })
      observer.observe(document.body, { subtree: true, childList: true, characterData: true })

      const onResize = () => requestDiscover()
      window.addEventListener('resize', onResize, { passive: true })
      const fontsReady = document.fonts?.ready
      if (fontsReady !== undefined) void fontsReady.then(requestDiscover)

      // Initial scan also catches strips that were already on screen when the
      // plugin was installed into a running client.
      discover()

      return () => {
        disposed = true
        observer.disconnect()
        window.removeEventListener('resize', onResize)
        if (frame !== 0) cancelAnimationFrame(frame)
        for (const state of [...states]) stopState(state)
        style.remove()
      }
    }

    return {
      apply(ctx) {
        ctx.effect(() => install(), 'sidebar-tabs: overflow navigation buttons')
      },
    }
  },
})
