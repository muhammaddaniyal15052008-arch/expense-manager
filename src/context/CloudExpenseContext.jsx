import {useCallback,useEffect,useRef,useState} from 'react'
import {ExpenseData} from './expenseData'
import {supabase} from '../lib/supabase'
import {mergeCategories} from '../utils/finance'
import {emptyCloudWorkspace,fetchCloudWorkspace,createCloudExpense,editCloudExpense,deleteCloudExpense,addCloudCategory,setCloudBudget,removeCloudBudget,importCloudEntries,CloudConflict} from '../lib/expenseCloud'

// Keyed by authenticated user ID by the auth gate; never persisted locally or shared with guest storage.
export default function CloudExpenseContext({userId,children}){
  const [workspace,setWorkspace]=useState(emptyCloudWorkspace)
  const [ready,setReady]=useState(false),[syncing,setSyncing]=useState(false),[syncError,setSyncError]=useState('')
  const busy=useRef(false),alive=useRef(true)
  const refresh=useCallback(async()=>{
    if(busy.current)return false
    busy.current=true
    if(alive.current){setSyncing(true);setSyncError('')}
    try{
      const data=await fetchCloudWorkspace(supabase,userId)
      if(alive.current){setWorkspace(data);setReady(true)}
      return true
    }catch{
      if(alive.current)setSyncError('Cloud data could not be loaded. Check your connection and retry. Guest data remains separate.')
      return false
    }finally{
      busy.current=false
      if(alive.current)setSyncing(false)
    }
  },[userId])
  useEffect(()=>{
    alive.current=true
    // Schedule initial network fetch outside the effect's synchronous phase.
    const timer=setTimeout(refresh,0)
    const focus=()=>{void refresh()}
    window.addEventListener('focus',focus)
    return ()=>{alive.current=false;clearTimeout(timer);window.removeEventListener('focus',focus)}
  },[refresh])
  const run=async(action)=>{
    if(!ready||busy.current)throw new Error('Your cloud workspace is syncing. Please wait a moment.')
    busy.current=true
    setSyncing(true);setSyncError('')
    try{return await action()}
    catch(error){
      const message=error instanceof CloudConflict?error.message:(error?.message&&error.message.startsWith('Check the')?error.message:'Cloud save could not be confirmed. Refresh before retrying; your local guest records are unchanged.')
      if(alive.current)setSyncError(message)
      throw new Error(message)
    }finally{
      busy.current=false
      if(alive.current)setSyncing(false)
    }
  }
  const update=fn=>{if(alive.current)setWorkspace(fn)}
  const addExpense=expense=>run(async()=>{
    const row=await createCloudExpense(supabase,userId,expense)
    update(old=>({...old,expenses:[...old.expenses.filter(e=>e.id!==row.id),row]}))
  })
  const editExpense=(id,patch,expectedVersion)=>run(async()=>{
    const current=workspace.expenses.find(e=>e.id===id)
    if(!current||expectedVersion==null)throw new CloudConflict()
    const row=await editCloudExpense(supabase,userId,id,expectedVersion,{...current,...patch})
    update(old=>({...old,expenses:old.expenses.map(e=>e.id===id?row:e)}))
  })
  const deleteExpense=(id,expectedVersion)=>run(async()=>{
    if(expectedVersion==null)throw new CloudConflict()
    await deleteCloudExpense(supabase,userId,id,expectedVersion)
    update(old=>({...old,expenses:old.expenses.filter(e=>e.id!==id)}))
  })
  const addCategory=raw=>run(async()=>{
    const result=await addCloudCategory(supabase,userId,raw,workspace)
    if(result.category)update(old=>({...old,customCategories:[...new Set([...old.customCategories,result.category])]}))
    return result
  })
  const setBudget=(month,value,expectedVersion)=>run(async()=>{
    const row=await setCloudBudget(supabase,userId,month,value,expectedVersion)
    if(!row)return false
    update(old=>({...old,budgets:{...old.budgets,[month]:row.amount},budgetVersions:{...old.budgetVersions,[month]:row.version}}))
    return true
  })
  const removeBudget=(month,version)=>run(async()=>{
    if(!version)throw new CloudConflict()
    await removeCloudBudget(supabase,userId,month,version)
    update(old=>{
      const budgets={...old.budgets},budgetVersions={...old.budgetVersions};delete budgets[month];delete budgetVersions[month]
      return {...old,budgets,budgetVersions}
    })
  })
  const importEntries=async(entries,onProgress)=>{
    let summary
    try{summary=await run(()=>importCloudEntries(supabase,entries,onProgress))}
    catch(error){await refresh();throw error}
    const refreshed=await refresh()
    if(!refreshed)throw new Error('Import requests completed, but cloud refresh failed. Retry refresh before another import; receipts prevent duplicate records.')
    return summary
  }
  const value={
    addedExpense:workspace.expenses,categories:mergeCategories(workspace.customCategories,workspace.expenses),budgets:workspace.budgets,budgetVersions:workspace.budgetVersions,
    addExpense,editExpense,deleteExpense,addCategory,setBudget,removeBudget,storageError:'',cloud:true,workspace,ready,syncing,syncError,refresh,importEntries
  }
  return <ExpenseData.Provider value={value}>{children}</ExpenseData.Provider>
}
