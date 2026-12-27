import { expenseDate, expenseCalendarDay, isCalendarDate, parseExpenseAmount, sumExpenses } from './expenses.js'

export const DEFAULT_CATEGORIES = ['Food', 'Transport', 'Shopping', 'Bills', 'Education', 'Savings', 'Health', 'Entertainment', 'Other']
const SETTINGS_KEY = 'expenseTracker.settings.v1'

export function normalizeCategory(value) {
  const name = String(value ?? '').trim().replace(/\s+/g, ' ')
  return name && name.length <= 40 && name.toLowerCase() !== 'all' ? name : null
}

export function mergeCategories(custom = [], expenses = []) {
  const seen = new Set()
  return [...DEFAULT_CATEGORIES, ...custom, ...expenses.map(expense => expense.category)].filter(name => {
    if (typeof name !== 'string' || !name.trim()) return false
    const key = name.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export const localDate = (date = new Date()) => {
  const y = date.getFullYear(), m = String(date.getMonth() + 1).padStart(2, '0'), d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
export const monthKey = (date = new Date()) => localDate(date).slice(0, 7)
export function dateFromInput(value) {
    if (!isCalendarDate(value)) return null
  const [y, m, d] = value.split('-').map(Number)
  const result = new Date(y, m - 1, d, 12, 0, 0)
  // A historical date may not exist in a specific local zone; the chosen
  // date-only value still exists and is the canonical spending day.
  return localDate(result) === value ? result : new Date(Date.UTC(y,m-1,d,12))
}
export const dateKey = expenseCalendarDay
export const dateLabel = expense => {
  if (Object.hasOwn(expense, 'spent_on')) {
    const day = dateKey(expense)
    return day ? new Date(day+'T12:00:00Z').toLocaleDateString('en-GB', {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}) : 'Review date'
  }
  return expenseDate(expense)?.toLocaleDateString('en-GB', {day:'numeric',month:'short',year:'numeric'}) || expense.date || 'Unknown date'
}
export const newestFirst = records => [...records].reverse().sort((a, b) => dateKey(b).localeCompare(dateKey(a)) || (expenseDate(b)?.getTime() ?? 0) - (expenseDate(a)?.getTime() ?? 0))
export function recordsInMonth(expenses, month) {
  return expenses.filter(expense => dateKey(expense).slice(0, 7) === month)
}
export function filterRecords(expenses, { category='', search='', from='', to='' } = {}) {
  const q = search.trim().toLowerCase()
  return newestFirst(expenses.filter(e => {
    const date = dateKey(e)
    return (!category || e.category.toLowerCase() === category.toLowerCase()) &&
      (!q || [e.category, e.detail, e.inputExpense].some(value => String(value ?? '').toLowerCase().includes(q))) &&
      (!from || (date && date >= from)) && (!to || (date && date <= to))
  }))
}
export function categoryTotals(expenses) {
  const groups = new Map()
  for (const item of expenses) {
    const key = item.category.toLowerCase()
    const group = groups.get(key) || { category: item.category, cents: 0 }
    group.cents += Math.round(item.inputExpense * 100)
    groups.set(key, group)
  }
  return [...groups.values()].map(g => ({category:g.category, amount:g.cents / 100})).sort((a,b) => b.amount - a.amount)
}
export function dailyTotals(expenses, days = 7, now = new Date()) {
  return Array.from({length:days}, (_,i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1 + i, 12)
    return {key:localDate(date),label:date.toLocaleDateString('en',{weekday:'short'}),amount:sumExpenses(expenses.filter(e => dateKey(e) === localDate(date)))}
  })
}
export function loadSettings(storage) {
  const defaults = { customCategories:[], budgets:{} }
  try {
    const raw = storage.getItem(SETTINGS_KEY)
    if (!raw) return {settings:defaults,blocked:false}
    const data = JSON.parse(raw)
    if (!data || !Array.isArray(data.customCategories) || !data.budgets || typeof data.budgets !== 'object' || Array.isArray(data.budgets)) throw new Error()
    const customCategories = data.customCategories.map(normalizeCategory).filter(Boolean)
    const budgets = Object.fromEntries(Object.entries(data.budgets).filter(([key,value]) => /^\d{4}-\d{2}$/.test(key) && typeof value === 'number' && parseExpenseAmount(value) !== null))
    return {settings:{customCategories,budgets},blocked:false}
  } catch { return {settings:defaults,blocked:true} }
}
export const saveSettings = (storage, settings) => storage.setItem(SETTINGS_KEY, JSON.stringify(settings))

// Protect spreadsheet apps from formula-like text; quote every field, including commas/newlines.
function csvCell(value) {
  const raw = String(value ?? '')
  const safe = /^[\s]*[=+\-@]/.test(raw) ? "'" + raw : raw
  return '"' + safe.replace(/"/g, '""') + '"'
}
export function expensesCsv(expenses) {
  const rows = [['Date','Category','Description','Amount (PKR)'], ...expenses.map(e => [dateKey(e) || e.date, e.category, e.detail, Number(e.inputExpense).toFixed(2)])]
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n')
}
