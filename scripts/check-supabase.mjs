import {loadEnv} from 'vite';

const env={...loadEnv('development',process.cwd(),'VITE_'),...process.env};
const url=env.VITE_SUPABASE_URL?.trim();
const key=env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
if(!url||!key){
  console.error('Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local first.');
  process.exitCode=1;
}else{
  try{
    const endpoint=new URL('/rest/v1/products?select=id,name&active=eq.true',url);
    const response=await fetch(endpoint,{headers:{apikey:key},signal:AbortSignal.timeout(15000)});
    if(!response.ok){
      const error=await response.json().catch(()=>({}));
      if(error.code==='PGRST205')throw new Error('Supabase is reachable, but the Farmtech tables are missing. Run supabase/migrations/202612270001_farmtech.sql in the project SQL Editor.');
      throw new Error(`Supabase returned HTTP ${response.status}. Check the public key and apply the initial migration.`);
    }
    const products=await response.json();
    if(!Array.isArray(products)||!products.length)throw new Error('No active financing products found. Apply the initial migration.');
    console.log(`Supabase API connected. ${products.length} active financing products found.`);
    console.log('Next: verify signup, email confirmation, admin review, and private uploads in the hosted project.');
  }catch(e){console.error(e.message);process.exitCode=1;}
}
