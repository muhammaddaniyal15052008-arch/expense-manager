// The compact picker is portaled to body, but keyboard order remains anchored
// to its trigger. Only a single option participates in normal Tab navigation.
const tabbable = 'a[href],button,input,select,textarea,[tabindex],[contenteditable="true"]'
function tabStops(root) {
  return [...root.querySelectorAll(tabbable)].filter(el =>
    el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert]') &&
    el.getClientRects().length && getComputedStyle(el).visibility === 'visible')
}
export function attachPickerFocus(trigger, panel, search, onClose, keyboardOpening) {
  if (!trigger || !panel) return () => {}
  const inside = target => trigger.contains(target) || panel.contains(target)
  const closeAndReturn = () => { onClose(); trigger.focus() }
  const outside = event => { if (!inside(event.target)) onClose() }
  const key = event => {
    if (!inside(event.target)) return
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closeAndReturn()
      return
    }
    if (event.key !== 'Tab') return
    const stops = tabStops(panel)
    const at = stops.indexOf(document.activeElement)
    const fromTrigger = document.activeElement === trigger
    const within = event.shiftKey ? at > 0 : at >= 0 && at < stops.length - 1
    if (!fromTrigger && within) return
    if (fromTrigger && !event.shiftKey && stops.length) {
      event.preventDefault()
      ;(search && !search.disabled ? search : stops[0]).focus()
      return
    }
    const page = tabStops(document).filter(el => !panel.contains(el))
    const next = page[page.indexOf(trigger) + (event.shiftKey ? -1 : 1)]
    onClose()
    if (next && next !== trigger) {
      event.preventDefault()
      next.focus()
    } else trigger.focus()
  }
  document.addEventListener('pointerdown', outside)
  document.addEventListener('focusin', outside)
  document.addEventListener('keydown', key)
  if (keyboardOpening || window.matchMedia?.('(pointer: fine)').matches) search?.focus()
  return () => {
    document.removeEventListener('pointerdown', outside)
    document.removeEventListener('focusin', outside)
    document.removeEventListener('keydown', key)
  }
}
export function movePickerOptions(event, panel, selector, search) {
  if (!['ArrowDown','ArrowUp','Home','End'].includes(event.key)) return
  if (event.target === search && ['Home','End'].includes(event.key)) return
  const choices = [...(panel?.querySelectorAll(selector) || [])].filter(el => !el.disabled)
  if (!choices.length) return
  event.preventDefault()
  const i = choices.indexOf(document.activeElement)
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? choices.length - 1
    : event.key === 'ArrowDown' ? (i + 1) % choices.length : i <= 0 ? choices.length - 1 : i - 1
  choices[next].focus()
}
