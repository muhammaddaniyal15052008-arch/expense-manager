import {useState} from 'react'
import Icon from './Icon'
import {supabase,cloudConfigured,authRedirect} from '../lib/supabase'

export default function AuthPanel({initialMode='signin',notice='',onGuest,onComplete,onCancel,recovery=false}){
  const [mode,setMode]=useState(recovery?'recovery':initialMode),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState('')
  const [busy,setBusy]=useState(false),[feedback,setFeedback]=useState(''),[error,setError]=useState('')
  const change=next=>{setMode(next);setError('');setFeedback('');setPassword('');setConfirm('')}
  const submit=async e=>{
    e.preventDefault()
    if(busy||!cloudConfigured)return
    if((mode==='signup'||mode==='recovery')&&(password.length<8||password!==confirm)){setError('Use at least 8 characters and make both passwords match.');return}
    setBusy(true);setError('');setFeedback('')
    try{
      let res
      const address=email.trim()
      if(mode==='signin')res=await supabase.auth.signInWithPassword({email:address,password})
      else if(mode==='signup')res=await supabase.auth.signUp({email:address,password,options:{emailRedirectTo:authRedirect('confirm')}})
      else if(mode==='forgot')res=await supabase.auth.resetPasswordForEmail(address,{redirectTo:authRedirect('recovery')})
      else res=await supabase.auth.updateUser({password})
      if(res.error)throw res.error
      if(mode==='signup'&&!res.data?.session){setFeedback('Check your inbox for a confirmation link. Once your email is confirmed, sign in.');setPassword('');setConfirm('')}
      else if(mode==='forgot'){setFeedback('If that email has an account, a password reset link will be sent. Check your inbox.')}
      else if(mode==='recovery'){setPassword('');setConfirm('');onComplete?.()}
    }catch(err){
      const message=mode==='signin'?'Unable to sign in. Check your email and password, and confirm your email if required.':err?.message?.toLowerCase().includes('rate')?'Too many requests. Wait a little before trying again.':'The request could not be completed. Check your connection or try again later.'
      setError(message)
    }finally{setBusy(false)}
  }
  const resend=async()=>{
    if(!email.trim()||busy)return
    setBusy(true);setError('')
    try{
      const {error}=await supabase.auth.resend({type:'signup',email:email.trim(),options:{emailRedirectTo:authRedirect('confirm')}})
      if(error)throw error
      setFeedback('If this address needs confirmation, a new link will be sent.')
    }catch{setError('Confirmation could not be sent. Check the email address or try again later.')}
    finally{setBusy(false)}
  }
  const title={signin:'Welcome back',signup:'Create your account',forgot:'Reset your password',recovery:'Choose a new password'}[mode]
  return <main className="auth-screen">
    <section className="auth-intro">
      <div className="brand auth-brand"><span className="brand-icon"><Icon name="logo" size={27}/></span><span>Expense<span className="brand-secondary">Tracker</span><small>Cloud workspace</small></span></div>
      <p className="eyebrow">YOUR MONEY • YOUR CONTROL</p><h1>Make every expense count.</h1><p>Manage budgets, everyday purchases and insights from your personal workspace, on any device.</p>
      <div className="auth-feature"><Icon name="lock" size={21}/><div><strong>Your account, your data</strong><span>Each cloud workspace is separated by owner. Guest records stay in this browser until you choose to import them.</span></div></div>
      <div className="auth-feature"><Icon name="chart" size={21}/><div><strong>Keep your spending in view</strong><span>Track categories, monthly goals and your spending activity.</span></div></div>
    </section>
    <section className="auth-card">
      <p className="eyebrow">PRIVATE WORKSPACE</p><h2>{title}</h2>
      <p className="subtitle">{mode==='signin'?'Sign in to your cloud workspace.':mode==='signup'?'Create an account and confirm your email.':mode==='forgot'?'We will request a secure reset link to your email.':'Set a secure new password for your account.'}</p>
      {import.meta.env.VITE_STAGE_NOTICE&&<p className="notice warning" role="status">{import.meta.env.VITE_STAGE_NOTICE}</p>}
      {notice&&<p className="notice warning" role="status">{notice}</p>}
      {!cloudConfigured&&<p role="status" className="notice warning">Cloud sign-in is unavailable in this build. Continue with your local guest workspace.</p>}
      <form className="auth-form" onSubmit={submit}>
        {mode!=='recovery'&&<label>Email address<input type="email" autoComplete="email" className="input" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="you@example.com"/></label>}
        {mode!=='forgot'&&<label>Password<input type="password" autoComplete={mode==='signin'?'current-password':'new-password'} className="input" value={password} onChange={e=>setPassword(e.target.value)} required placeholder={mode==='signin'?'Enter password':'At least 8 characters'}/></label>}
        {(mode==='signup'||mode==='recovery')&&<label>Confirm password<input type="password" autoComplete="new-password" className="input" value={confirm} onChange={e=>setConfirm(e.target.value)} required/></label>}
        {error&&<p role="alert" className="error-text">{error}</p>}
        {feedback&&<p role="status" className="success-text">{feedback}</p>}
        <button type="submit" className="primary-button auth-submit" disabled={busy||!cloudConfigured}>{busy?'Please wait…':{signin:'Sign in',signup:'Create account',forgot:'Send reset link',recovery:'Update password'}[mode]}</button>
      </form>
      {mode!=='recovery'&&<div className="auth-options">
        {mode==='signin'?<><button className="text-button" type="button" onClick={()=>change('forgot')}>Forgot password?</button><button className="text-button" type="button" onClick={()=>change('signup')}>Create an account</button></>:<button className="text-button" type="button" onClick={()=>change('signin')}>Back to sign in</button>}
        {mode==='signup'&&feedback&&<button className="text-button" type="button" disabled={busy} onClick={resend}>Resend confirmation</button>}
      </div>}
      {mode==='recovery'&&onCancel&&<button className="text-button" type="button" disabled={busy} onClick={onCancel}>Cancel and sign out</button>}
      {onGuest&&<div className="auth-guest"><button className="secondary-button" type="button" disabled={busy} onClick={onGuest}>Continue as guest</button><p className="muted small">Guest mode keeps expense records on this browser only.</p></div>}
    </section>
  </main>
}
