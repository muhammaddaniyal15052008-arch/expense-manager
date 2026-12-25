// Keep a compact popover within the visible viewport, including mobile keyboards.
export function anchorPanel(trigger, panel, { align = 'left', width = 320 } = {}) {
  const position = () => {
    const anchor = trigger()?.getBoundingClientRect()
    const target = panel()
    if (!anchor || !target) return
    const viewport = window.visualViewport
    const left = viewport?.offsetLeft ?? 0
    const top = viewport?.offsetTop ?? 0
    const vw = viewport?.width ?? window.innerWidth
    const vh = viewport?.height ?? window.innerHeight
    const margin = 12, gap = 7
    const panelWidth = Math.max(0, Math.min(width, vw - margin * 2))
    const maxHeight = Math.max(0, Math.min(380, vh - margin * 2))
    const below = top + vh - anchor.bottom - gap - margin
    const above = anchor.top - top - gap - margin
    const wantedLeft = align === 'right' ? anchor.right - panelWidth : anchor.left
    target.style.width = panelWidth + 'px'
    target.style.left = Math.max(left + margin, Math.min(wantedLeft, left + vw - panelWidth - margin)) + 'px'
    target.style.bottom = 'auto'
    // If neither side is usable (e.g. a short landscape viewport or open
    // keyboard), overlay the anchor rather than hide the search/options.
    if (Math.max(above, below) < Math.min(220, maxHeight)) {
      target.style.top = (top + margin) + 'px'
      target.style.maxHeight = maxHeight + 'px'
    } else if (below < Math.min(300, maxHeight) && above > below) {
      const height = Math.min(380, above)
      target.style.maxHeight = height + 'px'
      target.style.top = Math.max(top + margin, anchor.top - gap - Math.min(height, target.getBoundingClientRect().height)) + 'px'
    } else {
      target.style.top = Math.max(top + margin, anchor.bottom + gap) + 'px'
      target.style.maxHeight = Math.max(0, Math.min(380, below)) + 'px'
    }
    target.style.visibility = 'visible'
  }
  position()
  window.addEventListener('resize', position)
  window.addEventListener('scroll', position, true)
  window.visualViewport?.addEventListener('resize', position)
  window.visualViewport?.addEventListener('scroll', position)
  const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(position) : null
  if (panel()) resize?.observe(panel())
  return () => {
    resize?.disconnect()
    window.removeEventListener('resize', position)
    window.removeEventListener('scroll', position, true)
    window.visualViewport?.removeEventListener('resize', position)
    window.visualViewport?.removeEventListener('scroll', position)
  }
}
