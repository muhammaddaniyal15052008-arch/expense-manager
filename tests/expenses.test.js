import test from 'node:test'
import assert from 'node:assert/strict'
import { parseExpenseAmount, sumExpenses, expenseDate, filterExpensesByPeriod, loadExpenses, saveExpenses } from '../src/utils/expenses.js'

const storage = (raw) => ({
  getItem() { return raw },
  setItem(key, value) { assert.equal(key, 'expenses'); raw = value }
})

test('positive finite amounts with two decimal places', () => {
  assert.equal(parseExpenseAmount('12.50'), 12.5)
  assert.equal(parseExpenseAmount('0.01'), 0.01)
  for (const value of ['', '0', '-2', '1.001', 'Infinity', '1e3', '12abc']) assert.equal(parseExpenseAmount(value), null)
})
test('sum remains precise in paisa', () => {
  assert.equal(sumExpenses([{ inputExpense: 0.1 }, { inputExpense: 0.2 }]), 0.3)
})
test('uses old numeric ID timestamp for localized dates and new ISO timestamp', () => {
  const currentDate = new Date(2026, 11, 24, 10)
  const old = { id: currentDate.getTime(), date: '24/12/2026, 10:00:00', category: 'Food', inputExpense: 12 }
  const newRecord = { id: 'new', createdAt: new Date(2026, 10, 20).toISOString() }
  assert.equal(expenseDate(old).getTime(), currentDate.getTime())
  assert.deepEqual(filterExpensesByPeriod([old, newRecord], 'monthly', currentDate), [old])
  assert.deepEqual(filterExpensesByPeriod([old, newRecord], 'yearly', currentDate), [old, newRecord])
})
test('existing duplicate IDs are preserved as separate records and storage writes work', () => {
  const old = { id: 1766574000000, inputExpense: 50, date: '24/12/2025', category: 'Food', detail: 'Old' }
  const store = storage(JSON.stringify([old, { ...old, detail: 'Another' }]))
  const loaded = loadExpenses(store)
  assert.equal(loaded.blocked, false)
  assert.equal(loaded.expenses.length, 2)
  assert.notEqual(loaded.expenses[0].id, loaded.expenses[1].id)
  saveExpenses(store, loaded.expenses.filter(expense => expense.detail !== 'Another'))
  assert.equal(loadExpenses(store).expenses.length, 1)
})
test('malformed storage does not overwrite existing data', () => {
  const store = storage('bad json')
  assert.equal(loadExpenses(store).blocked, true)
  assert.equal(store.getItem('expenses'), 'bad json')
  const partial = storage(JSON.stringify([{ inputExpense: 4, category: 'Food', id: 1 }, null]))
  assert.equal(loadExpenses(partial).blocked, true)
  assert.equal(loadExpenses(partial).expenses.length, 1)
  assert.equal(JSON.parse(partial.getItem('expenses')).length, 2)
})
