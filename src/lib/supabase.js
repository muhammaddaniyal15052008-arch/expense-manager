import {createClient} from '@supabase/supabase-js'

// This browser application receives only the publishable key. Never use a secret/service-role key here.
const url=import.meta.env.VITE_SUPABASE_URL?.trim()
const publishableKey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
export const cloudConfigured=Boolean(url?.startsWith('https://')&&publishableKey?.startsWith('sb_publishable_'))
export const supabase=cloudConfigured?createClient(url,publishableKey,{
  auth:{flowType:'implicit',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
}):null

export function authRedirect(kind,location=window.location){
  const base=new URL(import.meta.env.BASE_URL||'/',location.origin)
  base.searchParams.set('auth',kind)
  return base.toString()
}
