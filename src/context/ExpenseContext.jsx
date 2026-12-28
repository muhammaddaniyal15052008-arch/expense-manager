import { useEffect, useState } from 'react'
import { loadExpenses, saveExpenses, parseExpenseAmount } from '../utils/expenses'
import { loadSettings, saveSettings, mergeCategories, normalizeCategory } from '../utils/finance'
import { ExpenseData } from './expenseData'
import { withGuestWrite, changedExpense } from '../utils/guestWrites'

const settingsBlocked = 'Saved settings could not be read. Original storage is unchanged.'
const readExpenses = () => {
  try { const result=loadExpenses(window.localStorage);return {...result,error:result.error?.replace("new edits are session-only.","saving is blocked until storage can be read safely.")} }
  catch { return { expenses: [], blocked: true, error: 'Browser storage is unavailable.' } }
}
const readSettings = () => {
  try { return loadSettings(window.localStorage) }
  catch { return { settings:{customCategories:[],budgets:{}}, blocked:true } }
}
const unavailable = 'Could not save. Your saved data is unchanged. Keep this draft and retry.'
const conflict = 'This record changed in another tab. Close the editor or confirmation and review the updated record.'
const budgetConflict = 'This budget changed in another tab. Cancel and reopen the budget editor to review it.'

export default function ExpenseContext({children}) {
  const [expenseState, setExpenseState] = useState(readExpenses)
  const [settingsState, setSettingsState] = useState(readSettings)
  const addedExpense = expenseState.expenses, settings = settingsState.settings
  const categories = mergeCategories(settings.customCategories, addedExpense)
  useEffect(() => {
    const refresh = event => {
      if (event.type === 'storage' && event.key !== null && !['expenses','expenseTracker.settings.v1'].includes(event.key)) return
      setExpenseState(readExpenses())
      setSettingsState(readSettings())
    }
    window.addEventListener('storage',refresh)
    window.addEventListener('focus',refresh)
    return () => { window.removeEventListener('storage',refresh);window.removeEventListener('focus',refresh) }
  },[])

  const transact = async (kind, change) => {
    try {
      return await withGuestWrite(navigator.locks, () => {
        const latest = kind === 'expenses' ? readExpenses() : readSettings()
        const update = kind === 'expenses' ? setExpenseState : setSettingsState
        if (latest.blocked) {
          update(latest)
          return {error:kind === 'expenses' ? latest.error : settingsBlocked}
        }
        const result = change(latest[kind])
        if (result.error) { update(latest);return {error:result.error} }
        if (result.value !== undefined) {
          const save = kind === 'expenses' ? saveExpenses : saveSettings
          save(window.localStorage,result.value)
          update({...latest,[kind]:result.value})
        } else update(latest)
        return result.result || {}
      })
    } catch (error) {
      return {error:error?.code === 'NO_GUEST_LOCK' ? 'Safe local saving is not supported here. Open Expense Manager in a current browser over HTTPS; your draft is unchanged.' : unavailable}
    }
  }
  const addCategory = raw => {
    const name = normalizeCategory(raw)
    if (!name) return {error:'Enter a category name of 1–40 characters (not “All”).'}
    return transact('settings', latest => {
      const expenses = readExpenses()
      const existing = mergeCategories(latest.customCategories,expenses.expenses).find(c=>c.toLowerCase()===name.toLowerCase())
      if (existing) return {result:{category:existing}}
      return {value:{...latest,customCategories:[...latest.customCategories,name]},result:{category:name}}
    })
  }
  const setBudget = (month, raw, expected) => {
    const amount = parseExpenseAmount(raw)
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || amount === null) return {error:'Enter a valid positive PKR budget.'}
    return transact('settings', latest => latest.budgets[month] !== expected ? {error:budgetConflict} : {value:{...latest,budgets:{...latest.budgets,[month]:amount}}})
  }
  const removeBudget = (month, expected) => transact('settings', latest => {
    if (latest.budgets[month] !== expected) return {error:budgetConflict}
    const budgets = {...latest.budgets}
    delete budgets[month]
    return {value:{...latest,budgets}}
  })
  const addExpense = expense => transact('expenses', latest =>
    latest.some(row=>row.id===expense.id) ? {error:'This expense was already saved. Review your transactions.'} : {value:[...latest,expense]})
  const editExpense = (expected, patch) => transact('expenses', latest => {
    if (changedExpense(latest, expected)) return {error:conflict}
    return {value:latest.map(row=>row.id===expected.id?{...row,...patch,id:row.id}:row)}
  })
  const deleteExpense = expected => transact('expenses', latest => {
    if (changedExpense(latest, expected)) return {error:conflict}
    return {value:latest.filter(row=>row.id!==expected.id)}
  })
  return <ExpenseData.Provider value={{addedExpense,addExpense,editExpense,deleteExpense,categories,addCategory,budgets:settings.budgets,setBudget,removeBudget,storageError:[expenseState.error,settingsState.blocked?settingsBlocked:''].filter(Boolean).join(' ')}}>{children}</ExpenseData.Provider>
}
