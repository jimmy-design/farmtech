import {createServer} from 'vite';

// Isolated fake API origin. Browser tests intercept every request; no hosted data is used.
process.env.VITE_SUPABASE_URL='http://127.0.0.1:54329';
process.env.VITE_SUPABASE_PUBLISHABLE_KEY='sb_publishable_farmtech_browser_tests';
process.env.VITE_ENABLE_DEMO='false';
const server=await createServer({server:{host:'127.0.0.1',port:5174,strictPort:true}});
await server.listen();
