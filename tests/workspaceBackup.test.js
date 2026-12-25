import test from 'node:test'
import assert from 'node:assert/strict'
import {makeWorkspaceBackup,parseWorkspaceBackup,backupAsStorage,makeRecoveryBackup} from '../src/utils/workspaceBackup.js'
import {loadExpenses} from '../src/utils/expenses.js'
import {loadSettings,dateKey,dateFromInput} from '../src/utils/finance.js'
const storage=values=>({getItem:key=>values[key]??null})
const fixture=()=>storage({
 expenses:JSON.stringify([{id:1724742123456,inputExpense:125.55,category:'Food',detail:'Fictional note',createdAt:dateFromInput('2026-12-24').toISOString(),date:'2026-12-24'},{id:1724742123456,inputExpense:2.12,category:'Other',detail:'Second legacy duplicate',createdAt:dateFromInput('2026-12-23').toISOString()}]),
 'expenseTracker.settings.v1':JSON.stringify({customCategories:['Personal'],budgets:{'2026-12':15000}})
})
test('complete backup retains dates, integer paisa, duplicate legacy IDs, budgets and custom category',()=>{
 const exported=makeWorkspaceBackup(fixture(),'https://old.example.invalid')
 const read=parseWorkspaceBackup(JSON.stringify(exported))
 assert.equal(read.totalCents,12767)
 assert.equal(read.expenses.length,2)
 assert.notEqual(read.expenses[0].id,read.expenses[1].id)
 assert.equal(read.sourceOrigin,'https://old.example.invalid')
 const virtual=backupAsStorage(read), restored=loadExpenses(virtual).expenses
 assert.equal(dateKey(restored[0]),'2026-12-24');assert.equal(dateKey(restored[1]),'2026-12-23')
 assert.equal(restored[0].inputExpense,125.55)
 assert.deepEqual(loadSettings(virtual).settings,{customCategories:['Personal'],budgets:{'2026-12':15000}})
})
test('invalid or duplicate import, invalid date, corrupt settings and recovery-only files are rejected',()=>{
 const data=makeWorkspaceBackup(fixture(),'https://old.example.invalid')
 for(const modify of [d=>d.version=2,d=>d.expenses[0].amount_cents=-1,d=>d.expenses[1].id=d.expenses[0].id,d=>d.expenses[0].spent_on='2026-02-30',d=>d.budgets['2026-13']=1]){
  const d=structuredClone(data);modify(d);assert.throws(()=>parseWorkspaceBackup(JSON.stringify(d)))
 }
 const bad=storage({expenses:'not json','expenseTracker.settings.v1':'{}'})
 assert.throws(()=>makeWorkspaceBackup(bad,'https://old.example.invalid'))
 const saved=makeRecoveryBackup(bad,'https://old.example.invalid')
 assert.equal(saved.guestStorage.expenses,'not json')
 assert.throws(()=>parseWorkspaceBackup(JSON.stringify(saved)))
})

test('a transferred backup can be previewed without writing to destination storage, stable receipt skips replay',async()=>{
 const {previewGuestImport}=await import('../src/lib/guestImport.js')
 const src=makeWorkspaceBackup(fixture(),'https://old.example.invalid')
 const virtual=backupAsStorage(parseWorkspaceBackup(JSON.stringify(src)))
 const workspace={receipts:[],customCategories:[],budgets:{}}
 const first=await previewGuestImport(virtual,workspace)
 assert.equal(first.counts.expenses,2)
 assert.equal(first.total,127.67)
 assert.equal(first.counts.budgets,1)
 assert.equal(first.counts.categories,1)
 const repeated=await previewGuestImport(virtual,{...workspace,receipts:first.entries.map(e=>({kind:e.kind,source_key:e.source_key}))})
 assert.equal(repeated.entries.length,0)
 assert.equal(repeated.counts.previouslyImported,4)
})
