// A user-held, versioned backup containing only the two guest workspace keys.
// No account/session tokens, network calls, or storage writes are performed.
import {loadExpenses, parseExpenseAmount} from './expenses.js'
import {loadSettings,normalizeCategory,dateKey,dateFromInput} from './finance.js'
export const BACKUP_FORMAT='expense-tracker-workspace'
export const MAX_BACKUP_BYTES=10*1024*1024
const fail=(message='This is not a supported Expense Tracker backup.')=>{throw new Error(message)}
const monthPattern=/^\d{4}-(0[1-9]|1[0-2])$/
const validCents=n=>Number.isSafeInteger(n)&&n>0
const toCents=n=>parseExpenseAmount(n)===null?null:Math.round(Number(n)*100)
function validId(id){return (typeof id==='string'&&id.length>0&&id.length<=200)||(typeof id==='number'&&Number.isSafeInteger(id))}
const idKey=id=>JSON.stringify([typeof id,id])
function cls(raw){return raw&&typeof raw==='object'&&!Array.isArray(raw)}
export function validateBackup(raw){
  if(!cls(raw)||raw.format!==BACKUP_FORMAT||raw.version!==1||!Array.isArray(raw.expenses)||!Array.isArray(raw.categories)||!cls(raw.budgets))fail()
  if(raw.expenses.length>20000||raw.categories.length>1000||Object.keys(raw.budgets).length>1500)fail('Backup exceeds supported record limits.')
  const ids=new Set(),names=new Set(),expenses=[];let totalCents=0
  for(const row of raw.expenses){
    if(!cls(row)||!validId(row.id)||ids.has(idKey(row.id))||!validCents(row.amount_cents)||normalizeCategory(row.category)!==row.category||
       typeof row.note!=='string'||row.note.length>300||typeof row.spent_on!=='string'||!dateFromInput(row.spent_on))fail('Backup contains an invalid or duplicate expense. No records have been imported.')
    ids.add(idKey(row.id)); totalCents+=row.amount_cents
    if(!Number.isSafeInteger(totalCents))fail('Backup amount exceeds supported totals.')
    expenses.push({id:row.id,amount_cents:row.amount_cents,category:row.category,note:row.note,spent_on:row.spent_on})
  }
  const categories=[]
  for(const name of raw.categories){
    if(typeof name!=='string'||normalizeCategory(name)!==name)fail('Backup contains an invalid category.')
    const key=name.toLowerCase();if(!names.has(key)){names.add(key);categories.push(name)}
  }
  const budgets={}
  for(const [month,cents] of Object.entries(raw.budgets)){
    if(!monthPattern.test(month)||!dateFromInput(month+'-01')||!validCents(cents))fail('Backup contains an invalid budget.')
    budgets[month]=cents
  }
  const sourceOrigin=typeof raw.sourceOrigin==='string'&&raw.sourceOrigin.length<=300?raw.sourceOrigin:'Unknown source'
  const exportedAt=typeof raw.exportedAt==='string'&&!Number.isNaN(Date.parse(raw.exportedAt))?raw.exportedAt:null
  return {format:BACKUP_FORMAT,version:1,sourceOrigin,exportedAt,expenses,categories,budgets,totalCents}
}
export function makeWorkspaceBackup(storage,sourceOrigin,now=new Date()){
  const data=loadExpenses(storage),loaded=loadSettings(storage)
  if(data.blocked||loaded.blocked)fail('Saved data could not be fully validated. Download a recovery copy instead; nothing has changed.')
  // Detect individual invalid settings that the normal UI may have ignored.
  const rawSettings=storage.getItem('expenseTracker.settings.v1')
  if(rawSettings){
    const original=JSON.parse(rawSettings)
    if(original.customCategories.some(name=>normalizeCategory(name)===null)||
      Object.entries(original.budgets).some(([month,n])=>!monthPattern.test(month)||toCents(n)===null))fail('Saved settings need recovery. Download a recovery copy; original data is unchanged.')
  }
  const value={
    format:BACKUP_FORMAT,version:1,sourceOrigin,exportedAt:now.toISOString(),
    expenses:data.expenses.map(row=>({id:row.id,amount_cents:toCents(row.inputExpense),category:normalizeCategory(row.category),note:row.detail,spent_on:dateKey(row)})),
    categories:loaded.settings.customCategories,
    budgets:Object.fromEntries(Object.entries(loaded.settings.budgets).map(([month,n])=>[month,toCents(n)]))
  }
  return validateBackup(value)
}
export function makeRecoveryBackup(storage,sourceOrigin,now=new Date()){
  // Raw recovery copies are intentionally NOT accepted by automatic import.
  return {format:'expense-tracker-recovery-only',version:1,sourceOrigin,exportedAt:now.toISOString(),
    guestStorage:{expenses:storage.getItem('expenses'),settings:storage.getItem('expenseTracker.settings.v1')}}
}
export function parseWorkspaceBackup(text){
  if(typeof text!=='string'||new TextEncoder().encode(text).length>MAX_BACKUP_BYTES)fail('Backup file is too large.')
  let value
  try{value=JSON.parse(text)}catch{fail('Backup file is not valid JSON.')}
  return validateBackup(value)
}
// A read-only storage-shaped adapter for existing explicit guest-import previews.
// Reconstruct the original calendar date at local noon in the DESTINATION time zone.
export function backupAsStorage(backup){
  const checked=validateBackup(backup)
  const values={
    expenses:JSON.stringify(checked.expenses.map(e=>{
      const when=dateFromInput(e.spent_on)
      return {id:e.id,inputExpense:e.amount_cents/100,category:e.category,detail:e.note,createdAt:when.toISOString(),date:when.toLocaleDateString(),spent_on:e.spent_on}
    })),
    'expenseTracker.settings.v1':JSON.stringify({customCategories:checked.categories,budgets:Object.fromEntries(Object.entries(checked.budgets).map(([m,c])=>[m,c/100]))})
  }
  return {getItem:key=>Object.hasOwn(values,key)?values[key]:null}
}
