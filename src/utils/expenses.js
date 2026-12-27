// Amounts entered by the user must be positive, finite and have at most two decimals.
export function parseExpenseAmount(value) {
  if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(String(value))) return null
  const amount = Number(value)
  return Number.isFinite(amount) && amount > 0 && Number.isSafeInteger(Math.round(amount * 100)) ? amount : null
}

// Sum in paisa, avoiding accumulation of binary floating-point rounding errors.
export function sumExpenses(expenses) {
  return expenses.reduce((total, expense) => total + Math.round(expense.inputExpense * 100), 0) / 100
}

// Date-only values are civil calendar days, independent of a device's time zone.
export function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  if (year < 1900 || year > 9999) return false
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

export function expenseCalendarDay(expense) {
  // Do not guess a different day for an invalid explicit date; it needs review.
  if (Object.hasOwn(expense, 'spent_on')) return isCalendarDate(expense.spent_on) ? expense.spent_on : ''
  const date = expenseDate(expense)
  return date ? [String(date.getFullYear()).padStart(4, '0'), String(date.getMonth()+1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-') : ''
}

export function expenseDate(expense) {
  if (expense.createdAt) {
    const date = new Date(expense.createdAt)
    if (!Number.isNaN(date.getTime())) return date
  }
  // Older versions saved localized date strings, but their numeric IDs are timestamps.
  if (typeof expense.id === 'number' && expense.id > 100000000000) {
    const date = new Date(expense.id)
    if (!Number.isNaN(date.getTime())) return date
  }
  const date = new Date(expense.date)
  return Number.isNaN(date.getTime()) ? null : date
}

export function filterExpensesByPeriod(expenses, period, now = new Date()) {
  if (period === 'all') return expenses
  return expenses.filter(expense => {
    const day = expenseCalendarDay(expense)
    const year = String(now.getFullYear()), month = String(now.getMonth()+1).padStart(2, '0')
    return day && day.slice(0,4) === year &&
      (period === 'yearly' || day.slice(5,7) === month)
  })
}

export function loadExpenses(storage) {
  try {
    const raw = storage.getItem('expenses')
    const data = raw ? JSON.parse(raw) : []
    if (!Array.isArray(data)) throw new Error('Invalid stored expenses')
    const seen = new Set()
    let invalidRecords = false
    const expenses = data.flatMap((record, index) => {
      if (!record || typeof record !== 'object' || Array.isArray(record) ||
          typeof record.inputExpense !== 'number' || !Number.isFinite(record.inputExpense) ||
          typeof record.category !== 'string') {
        invalidRecords = true
        return []
      }
      let id = record.id
      if ((typeof id !== 'number' && typeof id !== 'string') || seen.has(id)) {
        // Keep both older records visible, but give duplicates distinct IDs.
        id = `legacy-${index}-${String(id)}`
        while (seen.has(id)) id += '-'
      }
      seen.add(id)
      return [{ ...record, id, ...(expenseDate(record) ? { createdAt: expenseDate(record).toISOString() } : {}), detail: typeof record.detail === 'string' ? record.detail : '', date: typeof record.date === 'string' ? record.date : '' }]
    })
    return { expenses, blocked: invalidRecords, error: invalidRecords ? 'Some saved expenses could not be read. Original storage is unchanged; new edits are session-only.' : '' }
  } catch {
    return { expenses: [], blocked: true, error: 'Saved expenses could not be read. Original storage is unchanged; new edits are session-only.' }
  }
}

export function saveExpenses(storage, expenses) {
  storage.setItem('expenses', JSON.stringify(expenses))
}
