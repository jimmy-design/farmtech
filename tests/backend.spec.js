import {test,expect} from '@playwright/test';

const uid='00000000-0000-4000-8000-000000000001';
const bid='00000000-0000-4000-8000-000000000002';
const products=[{id:'agri-credit-line',name:'Agri credit line',description:'Working capital',max_amount:500000,active:true,sort_order:1}];

async function backend(page,{role='customer',pending=false,failLoad=false,failTrade=false}={}) {
  const calls=[];
  const business={id:bid,owner_id:uid,name:'Real Seed Business',email:'owner@example.com',credit_limit:10000,verified:true};
  const applications=pending?[{id:'application-1',reference:'FT-2026-000001',business_id:bid,product_id:'agri-credit-line',amount:4000,purpose:'Seeds order',partner_name:'Supplier',term_days:30,status:'pending',details:{county:'Nairobi'},products:{name:'Agri credit line'},businesses:{name:business.name},facilities:null}]:[];
  const repayments=[];const transactions=[];
  const user={id:uid,aud:'authenticated',role:'authenticated',email:'owner@example.com',user_metadata:{full_name:'Seed Owner'},created_at:new Date().toISOString()};
  const token=[{alg:'HS256',typ:'JWT'},{sub:uid,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600,iss:'http://127.0.0.1:54329/auth/v1'}].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url')).join('.')+'.mock-signature';
  await page.route('http://127.0.0.1:54329/**',async route=>{
    const request=route.request(),url=new URL(request.url()),path=url.pathname;
    const body=request.postData()?JSON.parse(request.postData()):null;
    const reply=(data,status=200)=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(data)});
    if(request.method()==='OPTIONS')return reply({});
    if(path==='/auth/v1/token')return reply({access_token:token,refresh_token:'test-refresh',expires_in:3600,token_type:'bearer',user});
    if(path==='/auth/v1/user')return reply(user);
    if(path==='/auth/v1/logout')return reply({});
    if(path.includes('/rpc/')){
      const name=path.split('/').at(-1);calls.push({name,body});
      if(name==='create_support_ticket'&&failTrade)return reply({message:'Unable to save introduction request',code:'P0001'},400);
      if(name==='submit_application'){
        if(body.payload.amount>500000)return reply({message:'Amount exceeds this product limit',code:'P0001'},400);
        applications.unshift({id:'application-2',reference:'FT-2026-000002',business_id:bid,product_id:'agri-credit-line',amount:body.payload.amount,purpose:body.payload.purpose,partner_name:body.payload.partner_name,status:'pending',details:{},products:{name:'Agri credit line'},businesses:{name:business.name},facilities:null});
      }
      if(name==='set_business_limit'){business.credit_limit=body.new_limit;business.verified=body.is_verified;}
      if(name==='save_business')Object.assign(business,body.payload);
      if(name==='review_application'){
        const a=applications.find(a=>a.id===body.target);a.status=body.approve?'approved':'rejected';
        if(body.approve)a.facilities={id:'facility-1',outstanding:a.amount,due_date:'2027-01-27',status:'active'};
      }
      return reply(null);
    }
    const table=path.split('/').at(-1);
    if(table==='profiles')return failLoad?reply({message:'Workspace unavailable'},503):reply({id:uid,full_name:'Seed Owner',role});
    const data={businesses:[business],products,applications,repayments,transactions,partners:[],notifications:[],support_tickets:[],documents:[]};
    if(table in data)return reply(data[table]);
    throw new Error('Unmocked backend request: '+request.url());
  });
  return {calls,applications,business};
}
async function signIn(page) {
  await page.goto('/');
  await page.getByRole('button',{name:'Members login',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Account access'});
  await dialog.getByLabel('Email address').fill('owner@example.com');
  await dialog.getByLabel('Password',{exact:true}).fill('test-password');
  await dialog.getByRole('button',{name:'Sign in',exact:true}).click();
}

test('connected customer uses saved business and database requests, with no demo role switch',async({page})=>{
  const state=await backend(page);
  await signIn(page);
  await expect(page.locator('.workspace strong')).toHaveText('Real Seed Business');
  await expect(page.locator('.balance')).toContainText('10,000');
  await expect(page.locator('.transaction')).toHaveCount(0);
  await page.getByRole('button',{name:'Request financing',exact:true}).click();
  const modal=page.getByRole('dialog',{name:'Workspace action'});
  await modal.getByLabel('Amount (KES)').fill('4000');
  await modal.getByLabel('Business purpose').fill('Seeds order');
  await modal.getByLabel('Supplier or buyer').fill('Supplier');
  await modal.getByRole('button',{name:'Submit for review'}).click();
  await expect(modal).toHaveCount(0);
  await expect(page.locator('.transaction strong')).toHaveText('Seeds order');
  expect(state.calls.find(c=>c.name==='submit_application').body.payload.amount).toBe(4000);
  await page.reload();
  await page.getByRole('button',{name:'Open workspace',exact:true}).click();
  await expect(page.locator('.transaction strong')).toHaveText('Seeds order');
  await page.locator('.account').click();
  await expect(page.getByRole('dialog')).not.toContainText('Demo workspace');
  await expect(page.getByRole('dialog')).toContainText('Access: customer');
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await expect(page.getByRole('button',{name:'Members login',exact:true})).toBeVisible();
  await expect(page.locator('.sidebar')).toHaveCount(0);
});
test('failed financing submission stays open and reports the database error',async({page})=>{
  await backend(page);await signIn(page);
  await page.getByRole('button',{name:'Request financing',exact:true}).click();
  const modal=page.getByRole('dialog');
  await modal.getByLabel('Amount (KES)').fill('600000');
  await modal.getByLabel('Business purpose').fill('Large order');
  await modal.getByRole('button',{name:'Submit for review'}).click();
  await expect(modal.getByRole('alert')).toContainText('product limit');
  await expect(modal).toBeVisible();
  await expect(page.locator('.transaction')).toHaveCount(0);
});
test('saved administrator can set business credit and review applications',async({page})=>{
  const state=await backend(page,{role:'admin',pending:true});await signIn(page);
  await page.getByRole('button',{name:'Businesses',exact:true}).click();
  await page.getByRole('button',{name:'Review business & limit'}).click();
  await page.getByLabel('Approved credit limit (KES)').fill('20000');
  await page.getByRole('button',{name:'Save information',exact:true}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(state.calls.find(c=>c.name==='set_business_limit').body.new_limit).toBe(20000);
  await page.getByRole('button',{name:'Applications',exact:true}).click();
  await page.getByRole('button',{name:'Approve',exact:true}).click();
  const modal=page.getByRole('dialog');
  await expect(modal).toContainText('Nairobi');
  await modal.getByRole('button',{name:'Save review'}).click();
  await expect(modal).toHaveCount(0);
  await expect(page.locator('.badge.active')).toContainText('Active');
  expect(state.calls.find(c=>c.name==='review_application').body).toMatchObject({target:'application-1',approve:true,selected_product:'agri-credit-line'});
});
test('connection failures show retry and never reveal demo records',async({page})=>{
  await backend(page,{failLoad:true});await signIn(page);
  await expect(page.getByRole('alert')).toContainText('Workspace unavailable',{timeout:15000});
  await expect(page.getByRole('button',{name:'Retry',exact:true})).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Greenfield Agri Supplies');
  await expect(page.locator('body')).not.toContainText('995,000');
});

test('a trade request preserves its intent through sign-in and reaches the admin support API',async({page})=>{
  const state=await backend(page);
  await page.goto('/');
  await page.getByRole('navigation',{name:'Website navigation'}).getByRole('link',{name:'Meet buyers and sellers',exact:true}).click();
  await page.getByRole('button',{name:'Find buyers',exact:true}).click();
  const login=page.getByRole('dialog',{name:'Account access'});
  await login.getByLabel('Email address').fill('owner@example.com');
  await login.getByLabel('Password',{exact:true}).fill('test-password');
  await login.getByRole('button',{name:'Sign in',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Find buyers for your products'});
  await expect(dialog).toBeVisible();
  for(const [name,value] of Object.entries({business:'Real Seed Business',contact:'Seed Owner',email:'owner@example.com',phone:'+254700000000',location:'Nakuru',products:'Certified maize seed',quantity:'100 bags weekly'}))await dialog.locator(`[name="${name}"]`).fill(value);
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button',{name:'Request introduction'}).click();
  await expect(dialog).toHaveCount(0);
  const request=state.calls.find(c=>c.name==='create_support_ticket');
  expect(request.body.subject).toBe('Trade introduction: looking for buyers');
  expect(request.body.message).toContain('Certified maize seed');
  expect(request.body.message).toContain('Nakuru');
  expect(await page.evaluate(()=>localStorage.getItem('farmtech-introductions'))).toBeNull();
});

test('an introduction submission error keeps the filled form open',async({page})=>{
  await backend(page,{failTrade:true});await signIn(page);
  await page.getByRole('button',{name:'Visit website',exact:true}).click();
  await page.getByRole('navigation',{name:'Website navigation'}).getByRole('link',{name:'Meet buyers and sellers',exact:true}).click();
  await page.getByRole('button',{name:'Find sellers',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Find sellers for your business'});
  for(const [name,value] of Object.entries({business:'Real Seed Business',contact:'Seed Owner',email:'owner@example.com',phone:'+254700000000',location:'Nairobi',products:'Fertilizer',quantity:'50 bags'}))await dialog.locator(`[name="${name}"]`).fill(value);
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button',{name:'Request introduction'}).click();
  await expect(dialog.getByRole('alert')).toContainText('Unable to save introduction request');
  await expect(dialog.locator('[name="products"]')).toHaveValue('Fertilizer');
});
