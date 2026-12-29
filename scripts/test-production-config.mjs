import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname,basename,resolve} from 'node:path';
import {build,preview,loadEnv} from 'vite';
import {chromium} from 'playwright';

// Reproduce a hosting build with no local/private env files or injected settings.
const workspace=await fs.mkdtemp(join(tmpdir(),'farmtech-production-check-'));
const output=join(workspace,'dist');
let server,browser;
try {
  for(const key of ['VITE_SUPABASE_URL','VITE_SUPABASE_PUBLISHABLE_KEY','VITE_ENABLE_DEMO']) delete process.env[key];
  await fs.copyFile('.env.production',join(workspace,'.env.production'));
  const env=loadEnv('production',workspace,'VITE_');
  assert.match(env.VITE_SUPABASE_URL,/^https:\/\//);
  assert.match(env.VITE_SUPABASE_PUBLISHABLE_KEY,/^sb_publishable_/);
  await build({configFile:false,envDir:workspace,mode:'production',build:{outDir:output}});
  server=await preview({configFile:false,envDir:workspace,mode:'production',build:{outDir:output},preview:{host:'127.0.0.1',port:5175,strictPort:true}});
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  let authRequested=false;
  await page.route(`${env.VITE_SUPABASE_URL}/auth/v1/**`,async route=>{
    const request=route.request();
    if(request.method()==='OPTIONS')return route.fulfill({status:204});
    assert.equal(new URL(request.url()).pathname,'/auth/v1/token');
    assert.equal(request.headers().apikey,env.VITE_SUPABASE_PUBLISHABLE_KEY);
    authRequested=true;
    await route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({code:'invalid_credentials',msg:'Invalid login credentials'})});
  });
  await page.goto('http://127.0.0.1:5175/buyers-and-sellers');
  assert.equal(await page.locator('.trade-network-page').count(),1);
  assert.equal(await page.locator('.site-banner-hero').count(),0);
  await page.reload();
  await page.getByRole('button',{name:'Find buyers',exact:true}).waitFor();
  await page.getByRole('navigation',{name:'Breadcrumb'}).getByRole('link',{name:'Home',exact:true}).click();
  await page.locator('.site-banner-hero').waitFor();
  await page.getByRole('button',{name:'Members login',exact:true}).click();
  await page.getByLabel('Email address').fill('test@example.com');
  await page.getByLabel('Password',{exact:true}).fill('test-password');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  const alert=page.getByRole('alert');
  await alert.waitFor();
  assert.match(await alert.textContent(),/Invalid login credentials/);
  assert.equal(authRequested,true);
  assert.equal(await page.getByText('The workspace is being set up. Please try again later.',{exact:true}).count(),0);
  console.log('Production configuration regression passed: a build without .env.local sends sign-in to the configured Supabase project.');
} finally {
  await browser?.close();
  if(server)await new Promise(resolveClose=>server.httpServer.close(resolveClose));
  // Restrict recursive cleanup to the temporary directory created above.
  assert.equal(dirname(workspace),resolve(tmpdir()));
  assert.ok(basename(workspace).startsWith('farmtech-production-check-'));
  await fs.rm(workspace,{recursive:true,force:true});
}
