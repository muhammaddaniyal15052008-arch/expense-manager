import {loadExpenses,sumExpenses} from '../utils/expenses.js'
import {loadSettings,normalizeCategory,DEFAULT_CATEGORIES,mergeCategories} from '../utils/finance.js'
import {toCloudExpense,amountCents} from './expenseCloud.js'

export async function sourceKey(kind,identity){
  if(!globalThis.crypto?.subtle)throw new Error('A secure browser is needed to import local data.')
  const bytes=new TextEncoder().encode(JSON.stringify(['expense-guest-v1',kind,identity]))
  const hash=await globalThis.crypto.subtle.digest('SHA-256',bytes)
  return [...new Uint8Array(hash)].map(n=>n.toString(16).padStart(2,'0')).join('')
}

// Only invoked on an explicit signed-in user's request. Nothing is uploaded by this function.
export async function previewGuestImport(storage,workspace){
  const records=loadExpenses(storage), settingsResult=loadSettings(storage)
  if(records.blocked||settingsResult.blocked)throw new Error('Some guest data cannot be safely read. Your original local data is unchanged; resolve the storage warning before importing.')
  const {settings}=settingsResult
  const seen=new Set(workspace.receipts.map(r=>r.kind+':'+r.source_key))
  const cloudNames=new Set(workspace.customCategories.map(c=>c.toLowerCase()))
  const defaults=new Set(DEFAULT_CATEGORIES.map(c=>c.toLowerCase()))
  const entries=[], counts={expenses:0,categories:0,budgets:0,previouslyImported:0,conflicts:0,invalid:0}
  const detail={categories:[],months:[]}
  const newExpenses=[]
  const queue=async(kind,identity,payload,conflict=false)=>{
    const key=await sourceKey(kind,identity), receipt=kind+':'+key
    if(seen.has(receipt)){counts.previouslyImported++;return false}
    seen.add(receipt)
    entries.push({kind,source_key:key,...payload})
    if(conflict)counts.conflicts++
    else counts[kind==='expense'?'expenses':kind==='category'?'categories':'budgets']++
    return !conflict
  }
  for(const record of records.expenses){
    let data
    try{data=toCloudExpense(record)}catch{counts.invalid++;continue}
    if(await queue('expense',[typeof record.id,record.id],data))newExpenses.push(record)
  }
  for(const raw of mergeCategories(settings.customCategories,records.expenses)){
    const name=normalizeCategory(raw)
    if(!name){counts.invalid++;continue}
    if(defaults.has(name.toLowerCase()))continue
    if(await queue('category',name.toLowerCase(),{name},cloudNames.has(name.toLowerCase())))detail.categories.push(name)
  }
  for(const [month,budget] of Object.entries(settings.budgets)){
    const cents=amountCents(budget)
    if(cents===null||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)){counts.invalid++;continue}
    if(await queue('budget',month,{month:month+'-01',amount_cents:cents},Object.hasOwn(workspace.budgets,month)))detail.months.push(month)
  }
  return {entries,counts,total:sumExpenses(newExpenses),detail}
}
