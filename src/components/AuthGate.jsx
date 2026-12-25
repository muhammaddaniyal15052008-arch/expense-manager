import {useEffect,useRef,useState} from 'react'
import {AccountData} from '../context/accountData'
import ExpenseContext from '../context/ExpenseContext'
import CloudExpenseContext from '../context/CloudExpenseContext'
import AuthPanel from './AuthPanel'
import {supabase,cloudConfigured} from '../lib/supabase'

function initialRecovery(){
  return new URLSearchParams(window.location.search).get('auth')==='recovery'
}
function removeAuthQuery(){
  const url=new URL(window.location.href)
  for(const key of ['auth','code','error','error_code','error_description'])url.searchParams.delete(key)
  if(/^#(?:access_token|error|refresh_token)=/.test(url.hash))url.hash=''
  window.history.replaceState({},'',url.toString())
}
export default function AuthGate({children}){
  const [session,setSession]=useState(null),[ready,setReady]=useState(!cloudConfigured)
  const [guest,setGuest]=useState(false),[recovery,setRecovery]=useState(false)
  const guestChosen=useRef(false)
  const [authNotice,setAuthNotice]=useState(''),[authError,setAuthError]=useState(''),[attempt,setAttempt]=useState(0),[signingOut,setSigningOut]=useState(false)
  useEffect(()=>{
    if(!cloudConfigured)return
    let active=true,authEventSeen=false,recoveryEventSeen=false
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,next)=>{
      if(!active||event==='INITIAL_SESSION')return
      if(event==='PASSWORD_RECOVERY'){setRecovery(true);authEventSeen=true;recoveryEventSeen=true}
      if(event==='SIGNED_OUT'){setSession(null);setGuest(false);guestChosen.current=false;setRecovery(false);authEventSeen=true}
      if(event==='SIGNED_IN'||event==='TOKEN_REFRESHED'||event==='USER_UPDATED'||event==='PASSWORD_RECOVERY'){if(guestChosen.current&&event!=='PASSWORD_RECOVERY')return;setSession(next);setGuest(false);guestChosen.current=false;authEventSeen=true}
    })
    void (async()=>{
      try{
        const {data,error}=await supabase.auth.getSession()
        if(error)throw error
        if(initialRecovery()&&!recoveryEventSeen){
          // A query flag alone does not prove a valid recovery token.
          if(active){setSession(null);setRecovery(false);setAuthNotice('This password reset link could not be verified. Request a new link.')}
        }else if(data.session){
          const userResult=await supabase.auth.getUser()
          if(userResult.error||!userResult.data.user)throw userResult.error||new Error('Session invalid')
          if(active&&!authEventSeen)setSession({...data.session,user:userResult.data.user})
        }else if(active&&new URLSearchParams(window.location.search).get('auth')==='confirm'){
          setAuthNotice('Sign in after confirming your email. If the link expired, request another confirmation.')
        }
      }catch{
        if(active){setSession(null);setAuthError('Could not verify your session. Retry sign-in or continue with a separate guest workspace.')}
      }finally{
        if(active){setReady(true);removeAuthQuery()}
      }
    })()
    return()=>{active=false;subscription.unsubscribe()}
  },[attempt])
  const signOut=async()=>{
    if(signingOut)return
    setSigningOut(true);setAuthError('')
    try{
      const {error}=await supabase.auth.signOut({scope:'local'})
      if(error)throw error
      setSession(null);setGuest(false);setRecovery(false);removeAuthQuery()
    }catch{setAuthError('Sign-out could not be confirmed. Try again before leaving this device.')}
    finally{setSigningOut(false)}
  }
  if(signingOut)return <main className="auth-loading"><div className="panel" role="status"><h2>Signing out…</h2><p className="subtitle">Your cloud workspace is hidden.</p></div></main>
  if(!ready)return <main className="auth-loading"><div className="panel" role="status"><h2>Checking your session…</h2><p className="subtitle">Your private workspace is being verified.</p></div></main>
  if(recovery&&session)return <AuthPanel key="recovery" recovery onCancel={signOut} onComplete={()=>{setRecovery(false);setAuthNotice('Password updated.');removeAuthQuery()}}/>
  if(session&&!guest)return <AccountData.Provider value={{mode:'cloud',user:session.user,signOut,signingOut,authError}}>
    <CloudExpenseContext key={session.user.id} userId={session.user.id}>{children}</CloudExpenseContext>
  </AccountData.Provider>
  if(guest)return <AccountData.Provider value={{mode:'guest',openAuth:()=>{guestChosen.current=false;setGuest(false);setSession(null);setAuthError('')}}}><ExpenseContext>{children}</ExpenseContext></AccountData.Provider>
  return <>
    {authError&&<div className="auth-error-banner" role="alert">{authError}<button className="text-button" type="button" onClick={()=>{setAuthError('');setReady(false);setAttempt(n=>n+1)}}>Retry session</button></div>}
    <AuthPanel notice={authNotice} onGuest={()=>{guestChosen.current=true;setSession(null);setGuest(true);setRecovery(false);removeAuthQuery()}}/>
  </>
}
