import { useState } from 'react'
import { loadExpenses, saveExpenses, parseExpenseAmount } from '../utils/expenses'
import { loadSettings, saveSettings, mergeCategories, normalizeCategory } from '../utils/finance'
import { ExpenseData } from './expenseData'

export default function ExpenseContext({children}) {
  const [initial] = useState(() => {
    try { return loadExpenses(window.localStorage) }
    catch { return { expenses: [], blocked: true, error: 'Browser storage is unavailable; edits are session-only.' } }
  })
  const [initialSettings] = useState(() => {
    try { return loadSettings(window.localStorage) }
    catch { return { settings:{customCategories:[],budgets:{}}, blocked:true } }
  })
  const [addedExpense, setExpenses] = useState(initial.expenses)
  const [settings, setSettings] = useState(initialSettings.settings)
  const [storageError, setStorageError] = useState(initial.error)
  const [settingsError, setSettingsError] = useState(initialSettings.blocked ? 'Saved settings could not be read. New categories and budgets are session-only.' : '')
  const categories = mergeCategories(settings.customCategories, addedExpense)

  const updateExpenses = (expenses) => {
    setExpenses(expenses)
    if (initial.blocked) return
    try { saveExpenses(window.localStorage, expenses); setStorageError('') }
    catch { setStorageError('Browser storage is unavailable. Changes may be lost when you close this page.') }
  }
  const updateSettings = next => {
    setSettings(next)
    if (initialSettings.blocked) return
    try { saveSettings(window.localStorage, next); setSettingsError('') }
    catch { setSettingsError('Your new categories or budgets may be lost when you close this page.') }
  }
  const addCategory = raw => {
    const name = normalizeCategory(raw)
    if (!name) return {error:'Enter a category name of 1–40 characters (not “All”).'}
    const existing = categories.find(c => c.toLowerCase() === name.toLowerCase())
    if (existing) return {category:existing}
    updateSettings({...settings,customCategories:[...settings.customCategories,name]})
    return {category:name}
  }
  const setBudget = (month, raw) => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return false
    const amount = parseExpenseAmount(raw)
    if (amount === null) return false
    updateSettings({...settings,budgets:{...settings.budgets,[month]:amount}})
    return true
  }
  const removeBudget = month => {
    const budgets = {...settings.budgets}
    delete budgets[month]
    updateSettings({...settings,budgets})
  }
  const addExpense = expense => updateExpenses([...addedExpense,expense])
  const editExpense = (id, patch) => updateExpenses(addedExpense.map(expense => expense.id === id ? {...expense,...patch,id} : expense))
  const deleteExpense = id => updateExpenses(addedExpense.filter(expense => expense.id !== id))

  return <ExpenseData.Provider value={{addedExpense,addExpense,editExpense,deleteExpense,categories,addCategory,budgets:settings.budgets,setBudget,removeBudget,storageError:[storageError,settingsError].filter(Boolean).join(' ')}}>{children}</ExpenseData.Provider>
}
