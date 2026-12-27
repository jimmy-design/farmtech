import React, {useState} from 'react';
import {X, ArrowRight} from 'lucide-react';
import {supabase,setupError,checked} from './lib/supabase';

export default function AuthModal({onClose,onSuccess,recovering=false}) {
  const [mode,setMode]=useState(recovering?'update':'login'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  async function submit(e) {
    e.preventDefault(); if (busy) return;
    setError(''); setMessage(''); setBusy(true);
    const f=Object.fromEntries(new FormData(e.currentTarget));
    try {
      if (!supabase) throw new Error(setupError);
      if(mode==='update') {
        await checked(supabase.auth.updateUser({password:f.password}));
        onSuccess();
      } else if (mode==='reset') {
        await checked(supabase.auth.resetPasswordForEmail(f.email,{redirectTo:window.location.origin}));
        setMessage('If this account exists, a password reset link has been sent.');
      } else if (mode==='signup') {
        const result=await checked(supabase.auth.signUp({email:f.email,password:f.password,
          options:{emailRedirectTo:window.location.origin,data:{full_name:f.fullName,business_name:f.business}}}));
        if (result.session) onSuccess();
        else setMessage('Check your email to confirm your account, then sign in.');
      } else {
        await checked(supabase.auth.signInWithPassword({email:f.email,password:f.password}));
        onSuccess();
      }
    } catch(e) {setError(e.message || 'Unable to sign in.');} finally {setBusy(false);}
  }
  return <div className="modal-backdrop"><div className="modal" role="dialog" aria-modal="true" aria-label="Account access">
    <button className="close icon-btn" onClick={onClose} disabled={busy} aria-label="Close dialog"><X/></button>
    <span className="eyebrow">FARMTECH BUSINESS</span><h2>{mode==='update'?'Choose a new password':mode==='signup'?'Create your business account':mode==='reset'?'Reset your password':'Welcome to your workspace'}</h2>
    <p className="muted">{mode==='signup'?'Register your business to apply for financing.':'Sign in with your email and password.'}</p>
    {error&&<p className="form-error" role="alert">{error}</p>}{message&&<p className="form-success" role="status">{message}</p>}
    <form onSubmit={submit}>
      {mode==='signup'&&<><label>Full name<input name="fullName" autoComplete="name" maxLength={120} required/></label><label>Business name<input name="business" autoComplete="organization" maxLength={180} required/></label></>}
      {mode!=='update'&&<label>Email address<input type="email" name="email" autoComplete="email" required/></label>}
      {mode!=='reset'&&<label>Password<input type="password" name="password" minLength={8} autoComplete={mode==='signup'?'new-password':'current-password'} required/></label>}
      <button className="primary full" disabled={busy}>{busy?'Please wait…':mode==='update'?'Save password':mode==='signup'?'Create account':mode==='reset'?'Send reset link':'Sign in'}<ArrowRight size={17}/></button>
    </form>
    {mode!=='update'&&<div className="auth-options"><button className="text-btn" disabled={busy} onClick={()=>{setMode(mode==='signup'?'login':'signup');setError('');setMessage('')}}>{mode==='signup'?'Already have an account? Sign in':'Create an account'}</button><button className="text-btn" disabled={busy} onClick={()=>{setMode(mode==='reset'?'login':'reset');setError('');setMessage('')}}>{mode==='reset'?'Back to sign in':'Forgot password?'}</button></div>}
  </div></div>;
}
