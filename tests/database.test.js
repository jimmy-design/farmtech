import {after, before, test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

let db;
const owner='00000000-0000-4000-8000-000000000001';
const stranger='00000000-0000-4000-8000-000000000002';
const admin='00000000-0000-4000-8000-000000000003';
let business,application,facility,repayment;
async function user(id,action) {
  await db.exec('set role authenticated');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
  try{return await action();}finally{await db.exec("reset role; reset request.jwt.claim.sub");}
}
const scalar=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
const apply=async(amount=4000)=>scalar("select public.submit_application($1::jsonb)",[JSON.stringify({product_id:'agri-credit-line',amount,purpose:'Buy seeds',partner_name:'Seed partner',term_days:30,authorized:true})]);

before(async()=>{
  db=new PGlite();
  // Emulate the Supabase-owned schemas/roles, then execute the actual migration unchanged.
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema storage;
    create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb not null default '{}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
    alter table storage.objects enable row level security;
    create function storage.foldername(text) returns text[] language sql immutable as $$ select (string_to_array($1,'/'))[1:cardinality(string_to_array($1,'/'))-1] $$;
    grant usage on schema auth,storage to anon,authenticated;
    grant select,insert,delete on storage.objects to authenticated;
  `);
  await db.exec(fs.readFileSync(new URL('../supabase/migrations/202612270001_farmtech.sql',import.meta.url),'utf8'));
  for(const [id,email] of [[owner,'owner@example.com'],[stranger,'stranger@example.com'],[admin,'admin@example.com']]){
    await db.query("insert into auth.users(id,email,raw_user_meta_data) values($1,$2,'{\"role\":\"admin\",\"full_name\":\"Test User\",\"business_name\":\"Seed Business\"}')",[id,email]);
  }
  await db.query("update public.profiles set role='admin' where id=$1",[admin]);
  business=await scalar('select id from public.businesses where owner_id=$1',[owner]);
});
after(async()=>{await db?.close();});

test('fresh accounts have zero credit; signup metadata cannot assign admin',async()=>{
  await user(owner,async()=>{
    assert.equal(await scalar('select role from public.profiles where id=auth.uid()'),'customer');
    assert.equal(Number(await scalar('select credit_limit from public.businesses')),0);
    assert.equal(Number(await scalar('select count(*) from public.transactions')),0);
    await assert.rejects(db.exec("update public.profiles set role='admin'"),/permission denied/);
    await assert.rejects(db.exec('update public.businesses set credit_limit=999999'),/permission denied/);
    await assert.rejects(db.query('select public.set_business_limit($1,10000,true)',[business]),/Administrator/);
    // Unknown fields are ignored by the allowlist in save_business.
    await db.exec(`select public.save_business('{"credit_limit":999999,"verified":true,"role":"admin"}')`);
    assert.equal(Number(await scalar('select credit_limit from public.businesses')),0);
    assert.equal(await scalar('select verified from public.businesses'),false);
  });
});
test('public visitors can read active products but not private data or mutation functions',async()=>{
  await db.exec('set role anon');
  try{
    assert.equal(Number(await scalar('select count(*) from public.products')),4);
    await assert.rejects(db.exec('select * from public.businesses'),/permission denied/);
    await assert.rejects(db.exec(`select public.submit_application('{}')`),/permission denied/);
  }finally{await db.exec('reset role');}
});
test('applications are persisted, validated, and isolated by owner',async()=>{
  application=await user(owner,()=>apply());
  await user(owner,async()=>{
    assert.equal(Number(await scalar('select count(*) from public.applications')),1);
    assert.equal(Number(await scalar('select count(*) from public.partners')),1);
    await assert.rejects(apply(600000),/product limit/);
    await assert.rejects(apply(-1000),/check constraint/);
    await assert.rejects(db.exec(`select public.submit_application('{"product_id":"agri-credit-line","amount":"NaN","purpose":"Invalid amount","term_days":30,"authorized":true}')`),/product limit|check constraint/);
  });
  await user(stranger,async()=>{
    assert.equal(Number(await scalar('select count(*) from public.applications')),0);
    assert.equal(Number(await scalar('select count(*) from public.partners')),0);
    assert.equal(Number(await scalar('select count(*) from public.businesses where id=$1',[business])),0);
    await assert.rejects(db.query('select public.review_application($1,true)',[application]),/Administrator/);
  });
});
test('approval requires verification and a limit; repeated approval cannot double book',async()=>{
  await user(admin,async()=>{
    await assert.rejects(db.query('select public.review_application($1,true)',[application]),/Verify/);
    await db.query('select public.set_business_limit($1,3000,true)',[business]);
    await assert.rejects(db.query('select public.review_application($1,true)',[application]),/limit/);
    assert.equal(Number(await scalar('select count(*) from public.facilities')),0);
    await db.query('select public.set_business_limit($1,10000,true)',[business]);
    await db.query('select public.review_application($1,true)',[application]);
    await assert.rejects(db.query('select public.review_application($1,true)',[application]),/already/);
    facility=await scalar('select id from public.facilities where application_id=$1',[application]);
    assert.equal(Number(await scalar('select outstanding from public.facilities where id=$1',[facility])),4000);
    assert.equal(Number(await scalar('select count(*) from public.transactions')),1);
    await assert.rejects(db.query('select public.set_business_limit($1,1000,true)',[business]),/outstanding/);
  });
});
test('unconfirmed payments cannot change balances and duplicate/foreign submissions fail',async()=>{
  await user(stranger,async()=>{
    await assert.rejects(db.query("select public.submit_repayment($1,1000,'OTHER001')",[facility]),/Facility not found/);
    assert.equal(Number(await scalar('select count(*) from public.facilities')),0);
  });
  repayment=await user(owner,async()=>{
    const id=await scalar("select public.submit_repayment($1,1500,'PAY001')",[facility]);
    assert.equal(Number(await scalar('select outstanding from public.facilities where id=$1',[facility])),4000);
    await assert.rejects(db.query("select public.submit_repayment($1,1000,'PAY001')",[facility]),/unique/);
    await assert.rejects(db.query("select public.submit_repayment($1,3000,'PAY002')",[facility]),/awaiting confirmation/);
    await assert.rejects(db.query('select public.review_repayment($1,true)',[id]),/Administrator/);
    return id;
  });
});
test('verified partial and full repayments update balances once and append immutable records',async()=>{
  await user(admin,async()=>{
    await db.query('select public.review_repayment($1,true)',[repayment]);
    await assert.rejects(db.query('select public.review_repayment($1,true)',[repayment]),/already/);
    assert.equal(Number(await scalar('select outstanding from public.facilities where id=$1',[facility])),2500);
    await assert.rejects(db.exec('delete from public.transactions'),/permission denied/);
    await assert.rejects(db.exec('update public.facilities set outstanding=0'),/permission denied/);
  });
  const final=await user(owner,()=>scalar("select public.submit_repayment($1,2500,'PAY003')",[facility]));
  await user(admin,async()=>{
    await db.query('select public.review_repayment($1,true)',[final]);
    assert.equal(await scalar('select status from public.facilities where id=$1',[facility]),'repaid');
    assert.equal(Number(await scalar('select outstanding from public.facilities where id=$1',[facility])),0);
    assert.equal(Number(await scalar("select sum(amount) from public.transactions where kind='repayment'")),4000);
  });
});
test('support replies and notifications are persisted without leaking to another user',async()=>{
  await user(owner,()=>db.exec("select public.create_support_ticket('Question','Please help')"));
  await user(stranger,async()=>{
    assert.equal(Number(await scalar('select count(*) from public.support_tickets')),0);
    assert.equal(Number(await scalar('select count(*) from public.notifications')),0);
  });
  await user(admin,async()=>{
    const ticket=await scalar('select id from public.support_tickets limit 1');
    await db.query("select public.resolve_support_ticket($1,'Here is your response')",[ticket]);
  });
  await user(owner,async()=>{
    assert.equal(await scalar('select response from public.support_tickets limit 1'),'Here is your response');
    await db.exec('select public.mark_notifications_read()');
    assert.equal(Number(await scalar('select count(*) from public.notifications where read_at is null')),0);
  });
});
test('private document paths and metadata reject cross-business access',async()=>{
  const path=`${owner}/document.pdf`;
  await user(owner,async()=>{
    await db.query("insert into storage.objects(bucket_id,name) values('business-documents',$1)",[path]);
    await db.query("insert into public.documents(business_id,uploaded_by,name,storage_path) values($1,$2,'Test document',$3)",[business,owner,path]);
  });
  await user(stranger,async()=>{
    assert.equal(Number(await scalar('select count(*) from storage.objects')),0);
    assert.equal(Number(await scalar('select count(*) from public.documents')),0);
    await assert.rejects(db.query("insert into storage.objects(bucket_id,name) values('business-documents',$1)",[`${owner}/forged.pdf`]),/row-level security/);
    await assert.rejects(db.query("insert into public.documents(business_id,uploaded_by,name,storage_path) values($1,$2,'Forged',$3)",[business,stranger,`${stranger}/fake.pdf`]),/row-level security/);
  });
  await user(admin,async()=>{
    assert.equal(Number(await scalar('select count(*) from public.documents')),1);
    assert.equal(Number(await scalar('select count(*) from storage.objects')),1);
  });
});

test('rejected requests never open a facility or change the transaction history',async()=>{
  const rejected=await user(owner,()=>apply(2000));
  const count=await scalar('select count(*) from public.transactions');
  await user(admin,()=>db.query("select public.review_application($1,false,null,'Not eligible')",[rejected]));
  assert.equal(Number(await scalar('select count(*) from public.facilities where application_id=$1',[rejected])),0);
  assert.equal(await scalar('select status from public.applications where id=$1',[rejected]),'rejected');
  assert.equal(await scalar('select count(*) from public.transactions'),count);
});

test('rejected repayments leave outstanding principal unchanged and release pending coverage',async()=>{
  const app=await user(owner,()=>apply(2000));
  await user(admin,()=>db.query('select public.review_application($1,true)',[app]));
  const target=await scalar('select id from public.facilities where application_id=$1',[app]);
  const pay=await user(owner,()=>scalar("select public.submit_repayment($1,2000,'REJECT001')",[target]));
  await user(admin,()=>db.query('select public.review_repayment($1,false)',[pay]));
  assert.equal(Number(await scalar('select outstanding from public.facilities where id=$1',[target])),2000);
  await user(owner,()=>scalar("select public.submit_repayment($1,2000,'REPLACE001')",[target]));
});

test('guidance applications require an explicit product and term at approval',async()=>{
  const app=await user(owner,()=>scalar("select public.submit_application($1::jsonb)",[JSON.stringify({amount:2000,purpose:'Need guidance',term_days:null,authorized:true})]));
  await user(admin,async()=>{
    await assert.rejects(db.query('select public.review_application($1,true)',[app]),/product/);
    await assert.rejects(db.query("select public.review_application($1,true,'agri-credit-line')",[app]),/repayment term/);
    await db.query("select public.review_application($1,true,'agri-credit-line','Reviewed',60)",[app]);
  });
  assert.equal(await scalar('select term_days from public.applications where id=$1',[app]),60);
});
