import process from "node:process"
import test from 'node:test'
import assert from 'node:assert/strict'
import {loadExpenses,saveExpenses,isCalendarDate,filterExpensesByPeriod,sumExpenses} from '../src/utils/expenses.js'
import {dateFromInput,dateKey,dateLabel,recordsInMonth,filterRecords,expensesCsv,newestFirst} from '../src/utils/finance.js'
import {makeWorkspaceBackup,backupAsStorage} from '../src/utils/workspaceBackup.js'

test('date-only records survive a cross-zone year/month boundary, without rewriting older records', () => {
  const previous = process.env.TZ
  try {
    process.env.TZ = 'Asia/Karachi'
    const record = {id:'new',inputExpense:123.45,category:'Food',detail:'Fictional',spent_on:'2027-01-01',createdAt:dateFromInput('2027-01-01').toISOString()}
    const legacy = {...record,id:'legacy'}
    delete legacy.spent_on
    assert.equal(record.createdAt,'2027-01-01T07:00:00.000Z')
    const data = {'expenseTracker.settings.v1':JSON.stringify({customCategories:[],budgets:{'2027-01':1000}})}
    const store={getItem:k=>data[k]??null,setItem:(k,v)=>{data[k]=v}}
    saveExpenses(store,[record])
    const original=data.expenses
    const before=makeWorkspaceBackup(store,'https://fictional.invalid')
    assert.equal(before.expenses[0].spent_on,'2027-01-01')
    process.env.TZ='America/Los_Angeles'
    const loaded=loadExpenses(store).expenses
    assert.equal(dateKey(loaded[0]),'2027-01-01')
    assert.equal(dateLabel(loaded[0]),'1 Jan 2027')
    assert.equal(sumExpenses(recordsInMonth(loaded,'2027-01')),123.45)
    assert.equal(sumExpenses(recordsInMonth(loaded,'2026-12')),0)
    assert.equal(filterRecords(loaded,{from:'2027-01-01',to:'2027-01-01'}).length,1)
    assert.equal(filterExpensesByPeriod(loaded,'monthly',dateFromInput('2027-01-02')).length,1)
    assert.match(expensesCsv(loaded),/"2027-01-01"/)
    const after=makeWorkspaceBackup(store,'https://fictional.invalid')
    assert.deepEqual(after.expenses,before.expenses)
    assert.deepEqual(after.budgets,before.budgets)
    assert.equal(data.expenses,original)
    const virtual=loadExpenses(backupAsStorage(before)).expenses
    assert.equal(virtual[0].spent_on,'2027-01-01')
    assert.equal(dateKey(virtual[0]),'2027-01-01')
    assert.equal(dateKey(legacy),'2026-12-31')
    assert.equal(Object.hasOwn(legacy,'spent_on'),false)
    const older={...record,id:'older',spent_on:'2026-12-31',createdAt:'2027-01-01T08:00:00.000Z'}
    assert.deepEqual(newestFirst([record,older]).map(e=>e.id),['new','older'])
    assert.equal(dateKey({...record,spent_on:'2027-02-30'}),'')
    assert.equal(dateLabel({...record,spent_on:'2027-02-30'}),'Review date')
    assert.equal(isCalendarDate('2028-02-29'),true)
    assert.equal(isCalendarDate('2027-02-29'),false)
  } finally {
    if(previous===undefined) delete process.env.TZ
    else process.env.TZ=previous
  }
})

import {fromCloudExpense,toCloudExpense,emptyCloudWorkspace} from '../src/lib/expenseCloud.js'
import {previewGuestImport} from '../src/lib/guestImport.js'
test('cloud import and correctly exported backup use explicit date and stable idempotency keys',async()=>{
  const previous=process.env.TZ
  try {
    process.env.TZ='Asia/Karachi'
    const record={id:'new',inputExpense:123.45,category:'Food',detail:'Fictional',spent_on:'2027-01-01',createdAt:dateFromInput('2027-01-01').toISOString()}
    const data={expenses:JSON.stringify([record]),'expenseTracker.settings.v1':JSON.stringify({customCategories:[],budgets:{'2027-01':1000}})}
    const storage={getItem:k=>data[k]??null}
    const backup=makeWorkspaceBackup(storage,'https://fictional.invalid')
    const original=await previewGuestImport(storage,emptyCloudWorkspace)
    process.env.TZ='America/Los_Angeles'
    const direct=await previewGuestImport(storage,emptyCloudWorkspace)
    const file=await previewGuestImport(backupAsStorage(backup),emptyCloudWorkspace)
    assert.deepEqual(direct,original)
    assert.deepEqual(file,original)
    const expense=direct.entries.find(e=>e.kind==='expense')
    assert.equal(expense.spent_on,'2027-01-01')
    const restored=fromCloudExpense({id:'cloud',amount_cents:12345,category:'Food',note:'Fictional',spent_on:expense.spent_on,version:1})
    assert.equal(restored.spent_on,'2027-01-01')
    assert.equal(toCloudExpense(restored).spent_on,'2027-01-01')
    const retry=await previewGuestImport(storage,{...emptyCloudWorkspace,receipts:direct.entries.map(e=>({kind:e.kind,source_key:e.source_key}))})
    assert.equal(retry.counts.previouslyImported,2)
    assert.equal(retry.entries.length,0)
  } finally {
    if(previous===undefined) delete process.env.TZ
    else process.env.TZ=previous
  }
})
