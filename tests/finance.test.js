import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeCategory,mergeCategories,localDate,dateFromInput,recordsInMonth,filterRecords,categoryTotals,dailyTotals,loadSettings,saveSettings,expensesCsv,newestFirst} from '../src/utils/finance.js'
const record=(category,amount,date,detail='')=>({category,inputExpense:amount,createdAt:dateFromInput(date).toISOString(),detail,id:category+amount+date})
test('custom categories are normalized, deduplicated and keep legacy names',()=>{
 assert.equal(normalizeCategory('  Grocery   shop '),'Grocery shop')
 for(const value of ['', 'all', '  ALL  ', 'x'.repeat(41)])assert.equal(normalizeCategory(value),null)
 const list=mergeCategories(['food','Car repair','car repair'],[{category:'Legacy category'}])
 assert.equal(list.filter(c=>c.toLowerCase()==='car repair').length,1)
 assert(list.includes('Legacy category'))
 assert.equal(list.filter(c=>c.toLowerCase()==='food').length,1)
})
test('settings preserve budget and custom categories and reject bad JSON',()=>{
 let raw=null;const storage={getItem:()=>raw,setItem:(key,value)=>{assert.equal(key,'expenseTracker.settings.v1');raw=value}}
 assert.deepEqual(loadSettings(storage).settings,{customCategories:[],budgets:{}})
 const settings={customCategories:['Car repair'],budgets:{'2026-12':1500.25}}
 saveSettings(storage,settings);assert.deepEqual(loadSettings(storage).settings,settings)
 raw='bad json';assert.equal(loadSettings(storage).blocked,true);assert.equal(raw,'bad json')
})
test('local expense dates exclude impossible dates and filter by month/date range',()=>{
 assert.equal(dateFromInput('2026-02-30'),null)
 assert.equal(localDate(dateFromInput('2026-12-24')),'2026-12-24')
 const a=record('Food',12,'2026-12-01','Lunch'),b=record('Books',5,'2026-12-31','JS guide'),c=record('Food',2,'2027-01-01','Tea')
 assert.deepEqual(recordsInMonth([a,b,c],'2026-12'),[a,b])
 assert.deepEqual(filterRecords([a,b,c],{category:'food',from:'2026-12-01',to:'2026-12-31'}),[a])
 assert.deepEqual(filterRecords([a,b,c],{search:'js GUIDE'}),[b])
})
test('category totals and daily bars retain exact cent totals',()=>{
 const a=record('Food',0.1,'2026-12-24'),b=record('food',0.2,'2026-12-24')
 assert.deepEqual(categoryTotals([a,b]),[{category:'Food',amount:.3}])
 assert.equal(dailyTotals([a,b],7,dateFromInput('2026-12-25')).at(-2).amount,.3)
 assert.deepEqual(newestFirst([a,b]),[b,a])
})
test('CSV uses PKR, original amounts, escaped quotes and formula protection',()=>{
 const csv=expensesCsv([record('Custom',19.75,'2026-12-24','=SUM(1,2) "note"')])
 assert(csv.startsWith('\uFEFF'));assert(csv.includes('"Amount (PKR)"'))
 assert(csv.includes('"\'=SUM(1,2) ""note"""'));assert(csv.includes('"19.75"'))
})
