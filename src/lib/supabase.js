import {createClient} from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
let client = null;
let configurationError = '';
if (url || key) {
  if (!url || !key) configurationError = 'Both the Supabase project URL and publishable key are required.';
  else {
    try {
      client = createClient(url, key, {auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: true}});
    } catch {
      configurationError = 'The Supabase configuration is invalid. Check the project URL and publishable key.';
    }
  }
}
export const supabase = client;
// Browser-only demo is isolated from the live database and unavailable in production.
export const demoEnabled = import.meta.env.DEV && !url && !key && import.meta.env.VITE_ENABLE_DEMO !== 'false';
export const setupError = configurationError || (!client ? 'The workspace is being set up. Please try again later.' : '');

export async function checked(request) {
  const {data, error} = await request;
  if (error) throw error;
  return data;
}
