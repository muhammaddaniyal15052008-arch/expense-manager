import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useCurrency } from '../context/currencyData'

const currencyNames = new Intl.DisplayNames(['en'], { type: 'currency' })

export default function CurrencyPicker({ label = 'Display currency', className = '' }) {
  const { selectedCurrency, setSelectedCurrency, displayCurrency, loading, BASE_CURRENCY, allCurrencies } = useCurrency()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const buttonRef = useRef(null)
  const panelRef = useRef(null)
  const searchRef = useRef(null)
  const panelId = useId()
  const term = query.trim().toLowerCase()
  const matching = allCurrencies.filter(code => (
    code.toLowerCase().includes(term) || currencyNames.of(code)?.toLowerCase().includes(term)
  ))

  const close = (restoreFocus = false) => {
    setOpen(false)
    if (restoreFocus) buttonRef.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    // Anchor the popover within the available viewport, even inside the sticky navbar.
    const position = () => {
      const anchor = buttonRef.current?.getBoundingClientRect()
      const panel = panelRef.current
      if (!anchor || !panel) return
      const viewport = window.visualViewport
      const left = viewport?.offsetLeft ?? 0
      const top = viewport?.offsetTop ?? 0
      const width = viewport?.width ?? window.innerWidth
      const height = viewport?.height ?? window.innerHeight
      const panelWidth = Math.max(0, Math.min(320, width - 24))
      const below = top + height - anchor.bottom - 20
      const above = anchor.top - top - 20
      const placeAbove = below < 240 && above > below
      const availableHeight = Math.max(0, placeAbove ? above : below)
      panel.style.width = panelWidth + 'px'
      panel.style.left = Math.max(left + 12, Math.min(anchor.right - panelWidth, left + width - panelWidth - 12)) + 'px'
      panel.style.maxHeight = Math.min(380, availableHeight) + 'px'
      if (placeAbove) {
        panel.style.top = 'auto'
        panel.style.bottom = (window.innerHeight - anchor.top + 8) + 'px'
      } else {
        panel.style.top = (anchor.bottom + 8) + 'px'
        panel.style.bottom = 'auto'
      }
      panel.style.visibility = 'visible'
    }
    position()
    // Do not summon a mobile keyboard merely by opening the picker.
    if (window.matchMedia?.('(pointer: fine)').matches) searchRef.current?.focus()
    const onOutside = event => {
      if (!buttonRef.current?.contains(event.target) && !panelRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }
    const onKey = event => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onOutside)
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    window.visualViewport?.addEventListener('resize', position)
    window.visualViewport?.addEventListener('scroll', position)
    return () => {
      document.removeEventListener('pointerdown', onOutside)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
      window.visualViewport?.removeEventListener('resize', position)
      window.visualViewport?.removeEventListener('scroll', position)
    }
  }, [open])

  const choose = code => {
    setSelectedCurrency(code)
    close(true)
  }

  const handleArrowKeys = event => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    // Preserve Home/End text editing while the search field is focused.
    if (event.target === searchRef.current && ['Home', 'End'].includes(event.key)) return
    const choices = [...panelRef.current.querySelectorAll('[data-currency-option]')]
    if (!choices.length) return
    event.preventDefault()
    const index = choices.indexOf(document.activeElement)
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? choices.length - 1
      : event.key === 'ArrowDown' ? (index + 1) % choices.length
      : index <= 0 ? choices.length - 1 : index - 1
    choices[next].focus()
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label + ': ' + selectedCurrency}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => { setQuery(''); setOpen(!open) }}
        className={'inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 shadow-sm transition hover:border-emerald-300 hover:text-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 ' + className}
      >
        <svg aria-hidden="true" className="h-4 w-4 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4" />
        </svg>
        <span>{selectedCurrency}</span>
        <svg aria-hidden="true" className={'h-4 w-4 text-gray-400 transition-transform ' + (open ? 'rotate-180' : '')} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && createPortal(
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-label="Choose display currency"
          onKeyDown={handleArrowKeys}
          className="fixed z-[100] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-xl shadow-slate-900/15"
          style={{ visibility: 'hidden' }}
        >
          <div className="shrink-0 border-b border-slate-100 px-4 pt-3 pb-3">
            <div className="mb-1 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">Choose currency</h3>
              <button type="button" aria-label="Close currency picker" onClick={() => close(true)} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" d="m6 6 12 12M18 6 6 18" /></svg>
              </button>
            </div>
            <p className="mb-3 text-xs text-slate-500">Base: {BASE_CURRENCY} · {loading ? 'Updating rates…' : 'Displaying ' + displayCurrency}</p>
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500">
              <svg aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path strokeLinecap="round" d="m16 16 4 4" /></svg>
              <input ref={searchRef} type="search" aria-label="Search currencies" placeholder="Search by code or name" value={query} onChange={event => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent py-2.5 text-[16px] text-slate-700 outline-none placeholder:text-slate-400 sm:text-sm" />
            </label>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2" aria-label="Currency options">
            {!matching.length && <p className="px-3 py-6 text-center text-sm text-slate-500">No matching currencies</p>}
            {matching.map(code => (
              <button
                key={code}
                type="button"
                data-currency-option
                aria-pressed={selectedCurrency === code}
                onClick={() => choose(code)}
                className={'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition focus-visible:outline-2 focus-visible:outline-emerald-500 ' + (selectedCurrency === code ? 'bg-emerald-50 text-emerald-700' : 'hover:bg-slate-50 text-slate-700')}
              >
                <span className={'flex h-9 w-11 shrink-0 items-center justify-center rounded-md text-xs font-bold ' + (selectedCurrency === code ? 'bg-emerald-100' : 'bg-slate-100 text-slate-500')}>{code}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{currencyNames.of(code) || code}</span>
                {selectedCurrency === code && <svg aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m5 13 4 4L19 7" /></svg>}
              </button>
            ))}
          </div>
          <div className="shrink-0 border-t border-slate-100 px-4 py-2 text-[11px] text-slate-500">
            {matching.length} currencies · Scroll to explore
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
