const icons = {
  logo:<><rect x="3" y="4" width="18" height="16" rx="4"/><path d="M3 9h18M15 14h3m-8 2H7"/></>,
  home:<><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
  history:<><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3" cy="6" r=".7"/><circle cx="3" cy="12" r=".7"/><circle cx="3" cy="18" r=".7"/></>,
  chart:<><path d="M3 3v18h18M7 16v-4m5 4V8m5 8v-6"/></>,
  plus:<path d="M12 5v14M5 12h14"/>,
  wallet:<><path d="M3 7v11a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2H5a2 2 0 0 1 0-4h12"/><path d="M21 13h-5v3h5"/></>,
  target:<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
  calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
  arrow:<path d="M5 12h14m-6-6 6 6-6 6"/>,
  down:<path d="m6 9 6 6 6-6"/>,
  search:<><circle cx="11" cy="11" r="7"/><path d="m16 16 4 4"/></>,
  check:<path d="m5 12 4 4L19 6"/>,
  close:<path d="m6 6 12 12M6 18 18 6"/>,
  edit:<><path d="M12 20h8M4 16l-1 5 5-1L20 8l-4-4-12 12Z"/><path d="m13 7 4 4"/></>,
  trash:<><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5"/></>,
  download:<><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/></>,
  lock:<><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
  food:<><path d="M5 3v6a3 3 0 0 0 6 0V3M8 3v18M18 3v18m0-18c-4 3-4 8 0 9"/></>,
  transport:<><rect x="3" y="6" width="18" height="12" rx="3"/><path d="M3 12h18M7 18v3m10-3v3M7 15h.01M17 15h.01"/></>,
  shopping:<><path d="M4 8h16l1 13H3L4 8Z"/><path d="M8 9V6a4 4 0 0 1 8 0v3"/></>,
  bills:<><path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Z"/><path d="M8 8h8m-8 4h8m-8 4h4"/></>,
  education:<><path d="m2 8 10-5 10 5-10 5-10-5Zm4 2v7l6 4 6-4v-7"/></>,
  health:<path d="M20 5c-2-2-6-2-8 2-2-4-6-4-8-2-6 6 8 15 8 15S26 11 20 5Z"/>,
  other:<><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 12h6"/></>,
}
export default function Icon({name,size=20,...props}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{icons[name] || icons.other}</svg>
}
