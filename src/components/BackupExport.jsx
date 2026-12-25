import {useState} from 'react'
import {makeWorkspaceBackup,makeRecoveryBackup} from '../utils/workspaceBackup'
import Icon from './Icon'
function saveFile(data,kind){
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'})
  const url=URL.createObjectURL(blob)
  const a=document.createElement('a')
  a.href=url
  a.download='expense-tracker-'+kind+'-'+new Date().toISOString().slice(0,10)+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export default function BackupExport(){
  const [message,setMessage]=useState(''),[error,setError]=useState(false)
  const download=(recovery=false)=>{
    setMessage('');setError(false)
    try{
      const backup=(recovery?makeRecoveryBackup:makeWorkspaceBackup)(window.localStorage,window.location.origin)
      saveFile(backup,recovery?'recovery':'backup')
      setMessage(recovery?'Recovery copy downloaded. It is for manual recovery only.':'Full local backup downloaded. Keep it private; it contains your transaction details, categories and budgets.')
    }catch(err){setError(true);setMessage(err?.message||'Backup could not be downloaded. Your saved records are unchanged.')}
  }
  return <div className="backup-export"><button type="button" className="secondary-button" onClick={()=>download()} title="Download all saved local data, not just the filtered list"><Icon name="download" size={17}/> Full backup</button>
    {message&&<div className={'backup-message '+(error?'error-text':'muted')} role={error?'alert':'status'}>{message}{error&&<button type="button" className="text-button" onClick={()=>download(true)}>Download recovery copy</button>}</div>}
  </div>
}
