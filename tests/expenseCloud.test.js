import test from 'node:test'
import assert from 'node:assert/strict'
import {amountCents,toCloudExpense,fromCloudExpense,editCloudExpense,deleteCloudExpense,CloudConflict,importCloudEntries,allOwnedRows} from '../src/lib/expenseCloud.js'
import {dateFromInput,dateKey} from '../src/utils/finance.js'

const fixture={id:'test-id',inputExpense:12.34,category:'Food',detail:'Fictional note',createdAt:dateFromInput('2026-12-24').toISOString()}
test('integer cents and local calendar day round trip',()=>{
  assert.equal(amountCents('12.34'),1234)
  assert.equal(amountCents('0'),null)
  assert.equal(amountCents('1.001'),null)
  const row=toCloudExpense(fixture)
  assert.deepEqual(row,{amount_cents:1234,category:'Food',note:'Fictional note',spent_on:'2026-12-24'})
  assert.equal(dateKey(fromCloudExpense({...row,id:'abc',version:2})),row.spent_on)
  assert.equal(fromCloudExpense({...row,id:'abc',version:2}).version,2)
})
test('every edit/delete is owner- and version-filtered and empty result conflicts',async()=>{
  const filters=[]
  const query={update(){return this},delete(){return this},eq(k,v){filters.push([k,v]);return this},select(){return this},maybeSingle(){return Promise.resolve({data:null,error:null})}}
  const client={from:()=>query}
  await assert.rejects(editCloudExpense(client,'user-A','id-A',7,fixture),CloudConflict)
  assert.deepEqual(filters,[['user_id','user-A'],['id','id-A'],['version',7]])
  filters.length=0
  await assert.rejects(deleteCloudExpense(client,'user-A','id-A',7),CloudConflict)
  assert.deepEqual(filters,[['user_id','user-A'],['id','id-A'],['version',7]])
})
test('pagination and ownership filter retain all rows',async()=>{
  const calls=[]
  const query={select(){return this},eq(k,v){calls.push(['eq',k,v]);return this},order(){return this},range(start,end){calls.push(['range',start,end]);return Promise.resolve({data:Array.from({length:start===0?500:3},(_,i)=>({id:start+i})),error:null})}}
  const rows=await allOwnedRows({from:()=>query},'expense_records','user-A','id',['id'])
  assert.equal(rows.length,503)
  assert.deepEqual(calls,[['eq','user_id','user-A'],['range',0,499],['eq','user_id','user-A'],['range',500,999]])
})
test('import sends bounded batches, does not include a browser-selected owner, and sums server counts',async()=>{
  const sizes=[],progress=[]
  const client={rpc:async(name,{p_entries})=>{assert.equal(name,'import_expense_guest_batch');sizes.push(p_entries.length);assert(p_entries.every(e=>!Object.hasOwn(e,'user_id')));return {data:{expenses:p_entries.length,categories:0,budgets:0,skipped:0},error:null}}}
  const entries=Array.from({length:401},()=>({kind:'expense'}))
  const result=await importCloudEntries(client,entries,(done,total)=>progress.push([done,total]))
  assert.deepEqual(sizes,[200,200,1]);assert.equal(result.expenses,401);assert.deepEqual(progress,[[200,401],[400,401],[401,401]])
})
