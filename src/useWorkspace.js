import {useCallback, useEffect, useRef, useState} from 'react';
import {supabase} from './lib/supabase';
import {loadWorkspace} from './lib/farmtech';

const empty = {profile:null,businesses:[],rows:[],products:[],partners:[],repayments:[],ledger:[],notifications:[],tickets:[],documents:[]};
export default function useWorkspace() {
  const [session,setSession] = useState(null);
  const [data,setData] = useState(empty);
  const [loading,setLoading] = useState(Boolean(supabase));
  const [error,setError] = useState('');
  const [recovering,setRecovering] = useState(false);
  const currentUser = useRef(null);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const id=currentUser.current;
    if (!id) return;
    const version=++generation.current;
    setLoading(true); setError('');
    try {
      const result=await loadWorkspace(id);
      if (version===generation.current) setData(result);
    } catch (e) {
      if (version===generation.current) { setData(empty); setError(e.message || 'Unable to load your workspace.'); }
    } finally { if (version===generation.current) setLoading(false); }
  },[]);
  useEffect(() => {
    if (!supabase) return;
    let alive=true;
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,next) => {
      if (!alive) return;
      setSession(next);
      if(event==='PASSWORD_RECOVERY') setRecovering(true);
      if(event==='SIGNED_OUT') setRecovering(false);
      const id=next?.user.id || null;
      if (id!==currentUser.current) {
        currentUser.current=id; generation.current++; setData(empty); setError('');
        if (id) setLoading(true); else setLoading(false);
        // Keep queries outside the synchronous auth callback.
        if (id) setTimeout(() => {if (alive && currentUser.current===id) refresh();},0);
      } else if (!id) setLoading(false);
    });
    supabase.auth.getSession().then(({error:e})=>{if(alive&&e){setError(e.message);setLoading(false);}});
    return () => {alive=false; subscription.unsubscribe(); generation.current++;};
  },[refresh]);
  useEffect(()=>{
    if(!session)return;
    const reload=()=>{if(document.visibilityState==='visible')refresh();};
    window.addEventListener('focus',reload);
    return ()=>window.removeEventListener('focus',reload);
  },[session?.user.id,refresh]);
  return {...data,session,loading,error,refresh,recovering,finishRecovery:()=>setRecovering(false)};
}
