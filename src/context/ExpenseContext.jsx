import { useState } from 'react'
import { loadExpenses, saveExpenses } from '../utils/expenses'

import { ExpenseData } from './expenseData'

const categories = ['All', 'Food', 'Transport', 'Shopping', 'Bills', 'Education', 'Savings']

const ExpenseContext = (props) => {
  const [initial] = useState(() => {
    try { return loadExpenses(window.localStorage) }
    catch { return { expenses: [], blocked: true, error: 'Browser storage is unavailable; edits are session-only.' } }
  })
  const [addedExpense, setaddedExpense] = useState(initial.expenses)
  const [storageError, setStorageError] = useState(initial.error)

  const updateExpenses = (expenses) => {
    setaddedExpense(expenses)
    if (initial.blocked) return
    try {
      saveExpenses(window.localStorage, expenses)
      setStorageError('')
    } catch {
      setStorageError('Browser storage is unavailable. Changes may be lost when you close this page.')
    }
  }

  const addExpense = (expense) => updateExpenses([...addedExpense, expense])
  const deleteExpense = (id) => updateExpenses(addedExpense.filter(expense => expense.id !== id))

  return (
    <ExpenseData.Provider value={{ addedExpense, addExpense, categories, deleteExpense, storageError }}>
      {props.children}
    </ExpenseData.Provider>
  )
}

export default ExpenseContext
