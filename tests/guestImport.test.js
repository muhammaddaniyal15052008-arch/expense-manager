import test from 'node:test'
import assert from 'node:assert/strict'
import {previewGuestImport,sourceKey} from '../src/lib/guestImport.js'
import {emptyCloudWorkspace} from '../src/lib/expenseCloud.js'
import {dateFromInput} from '../src/utils/finance.js'
const expense={id:'legacy-1',inputExpense:50,category:'Food',detail:'Fake data',createdAt:dateFromInput('2026-12-24').toISOString()}
const memory=()=>{
  const data={'expenses':JSON.stringify([expense]),'expenseTracker.settings.v1':JSON.stringify({customCategories:['Fictional category'],budgets:{'2026-12':100}})}
  return {getItem:key=>data[key]??null,setItem(){throw new Error('Preview must not modify guest storage')}}
}
test('guest preview copies nothing, creates stable fingerprints and preserves budget conflicts',async()=>{
  const storage=memory()
  const one=await previewGuestImport(storage,{...emptyCloudWorkspace,budgets:{'2026-12':999}})
  const two=await previewGuestImport(storage,{...emptyCloudWorkspace,budgets:{'2026-12':999}})
  assert.deepEqual(one,two)
  assert.equal(one.counts.expenses,1);assert.equal(one.counts.categories,1);assert.equal(one.counts.budgets,0);assert.equal(one.counts.conflicts,1)
  assert.equal(one.total,50)
  assert.equal(one.entries.find(e=>e.kind==='expense').source_key,await sourceKey('expense',['string',expense.id]))
  assert.equal(JSON.parse(storage.getItem('expenses')).length,1)
})
test('import receipts make previously processed entries ineligible even if rows were deleted',async()=>{
  const storage=memory(),first=await previewGuestImport(storage,emptyCloudWorkspace)
  const later=await previewGuestImport(storage,{...emptyCloudWorkspace,receipts:first.entries.map(({kind,source_key})=>({kind,source_key}))})
  assert.equal(later.entries.length,0);assert.equal(later.counts.previouslyImported,3)
})
test('corrupt guest storage blocks preview without altering it',async()=>{
  const storage={getItem:()=>'{bad json',setItem(){assert.fail('must not write storage')}}
  await assert.rejects(previewGuestImport(storage,emptyCloudWorkspace),/cannot be safely read/)
})
