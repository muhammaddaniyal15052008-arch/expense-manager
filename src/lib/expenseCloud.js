import {parseExpenseAmount} from '../utils/expenses.js'
import {dateFromInput,dateKey,normalizeCategory,mergeCategories} from '../utils/finance.js'

export const amountCents=value=>{
  const amount=parseExpenseAmount(value)
  return amount===null?null:Math.round(amount*100)
}
export function toCloudExpense(expense){
  const cents=amountCents(expense.inputExpense), date=dateKey(expense), category=normalizeCategory(expense.category)
  if(cents===null||!category||!dateFromInput(date)||String(expense.detail||'').length>300) throw new Error('Check the amount, category, date and note before saving.')
  return {amount_cents:cents,category,note:String(expense.detail||''),spent_on:date}
}
export function fromCloudExpense(row){
  const date=dateFromInput(row.spent_on)
  return {id:row.id,inputExpense:Number(row.amount_cents)/100,category:row.category,detail:row.note,createdAt:date?.toISOString(),date:date?.toLocaleDateString()||row.spent_on,spent_on:row.spent_on,version:row.version}
}
export const emptyCloudWorkspace=Object.freeze({expenses:[],customCategories:[],budgets:{},budgetVersions:{},receipts:[]})
export async function allOwnedRows(client,table,userId,columns,order){
  const rows=[]
  for(let start=0;;start+=500){
    let query=client.from(table).select(columns).eq('user_id',userId)
    for(const column of order)query=query.order(column)
    const {data,error}=await query.range(start,start+499)
    if(error)throw error
    rows.push(...(data||[]))
    if(!data||data.length<500)break
  }
  return rows
}
export async function fetchCloudWorkspace(client,userId){
  const [expenses,categories,budgets,receipts]=await Promise.all([
    allOwnedRows(client,'expense_records',userId,'id,amount_cents,category,note,spent_on,version,created_at',['created_at','id']),
    allOwnedRows(client,'expense_categories',userId,'name,name_key',['name_key']),
    allOwnedRows(client,'expense_budgets',userId,'month,amount_cents,version',['month']),
    allOwnedRows(client,'expense_import_receipts',userId,'kind,source_key',['kind','source_key'])
  ])
  return {expenses:expenses.map(fromCloudExpense),customCategories:categories.map(c=>c.name),budgets:Object.fromEntries(budgets.map(b=>[b.month.slice(0,7),Number(b.amount_cents)/100])),budgetVersions:Object.fromEntries(budgets.map(b=>[b.month.slice(0,7),b.version])),receipts}
}

export class CloudConflict extends Error {
  constructor(){super('This record changed on another device. Refresh and review the latest information before trying again.');this.name='CloudConflict'}
}
const check=({data,error})=>{if(error)throw error;return data}
const fields='id,amount_cents,category,note,spent_on,version'
export async function createCloudExpense(client,userId,expense){
  const payload=toCloudExpense(expense)
  // Reuse a client-generated UUID after an ambiguous response. Never overwrite.
  const id=expense.id
  let result=await client.from('expense_records').insert({...payload,id,user_id:userId}).select(fields).single()
  if(result.error?.code==='23505'&&id){
    result=await client.from('expense_records').select(fields).eq('user_id',userId).eq('id',id).single()
    if(!result.error&&Object.keys(payload).some(key=>String(result.data[key])!==String(payload[key])))throw new CloudConflict()
  }
  return fromCloudExpense(check(result))
}
export async function editCloudExpense(client,userId,id,version,expense){
  const row=check(await client.from('expense_records').update(toCloudExpense(expense)).eq('user_id',userId).eq('id',id).eq('version',version).select(fields).maybeSingle())
  if(!row)throw new CloudConflict()
  return fromCloudExpense(row)
}
export async function deleteCloudExpense(client,userId,id,version){
  const row=check(await client.from('expense_records').delete().eq('user_id',userId).eq('id',id).eq('version',version).select('id').maybeSingle())
  if(!row)throw new CloudConflict()
}
export async function addCloudCategory(client,userId,name,workspace){
  const actual=normalizeCategory(name)
  if(!actual)return {error:'Enter a category name of 1–40 characters (not “All”).'}
  const existing=mergeCategories(workspace.customCategories,workspace.expenses).find(c=>c.toLowerCase()===actual.toLowerCase())
  if(existing)return {category:existing}
  check(await client.from('expense_categories').upsert({user_id:userId,name:actual},{onConflict:'user_id,name_key',ignoreDuplicates:true}))
  const row=check(await client.from('expense_categories').select('name').eq('user_id',userId).eq('name_key',actual.toLowerCase()).single())
  return {category:row.name}
}
export async function setCloudBudget(client,userId,month,amount,version){
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||amountCents(amount)===null)return null
  const payload={amount_cents:amountCents(amount)}
  let result
  if(version){
    result=await client.from('expense_budgets').update(payload).eq('user_id',userId).eq('month',month+'-01').eq('version',version).select('month,amount_cents,version').maybeSingle()
  }else{
    result=await client.from('expense_budgets').insert({...payload,user_id:userId,month:month+'-01'}).select('month,amount_cents,version').single()
    if(result.error?.code==='23505')throw new CloudConflict()
  }
  const row=check(result)
  if(!row)throw new CloudConflict()
  return {month:row.month.slice(0,7),amount:Number(row.amount_cents)/100,version:row.version}
}
export async function removeCloudBudget(client,userId,month,version){
  const row=check(await client.from('expense_budgets').delete().eq('user_id',userId).eq('month',month+'-01').eq('version',version).select('month').maybeSingle())
  if(!row)throw new CloudConflict()
}
export async function importCloudEntries(client,entries,onProgress=()=>{}){
  const summary={expenses:0,categories:0,budgets:0,skipped:0}
  for(let start=0;start<entries.length;start+=200){
    const batch=entries.slice(start,start+200)
    const result=check(await client.rpc('import_expense_guest_batch',{p_entries:batch}))
    for(const key of Object.keys(summary))summary[key]+=Number(result?.[key]||0)
    onProgress(Math.min(start+batch.length,entries.length),entries.length)
  }
  return summary
}
