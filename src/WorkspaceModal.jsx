import React, {useState} from 'react';
import {X, ArrowRight} from 'lucide-react';
import {openDocument, uploadDocument} from './lib/farmtech';

const money=n=>'KES '+Number(n).toLocaleString('en-KE');
export default function WorkspaceModal({modal,onClose,onSubmit,workspace,rows}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const business=workspace.businesses.find(b=>b.owner_id===workspace.session.user.id);
  const detail=modal?.detail, review=modal?.review, targetBusiness=modal?.business;
  const titles={request:'Let’s fund your next move.',repay:'Submit a repayment',settings:'Business settings',support:'How can we help?',account:'Your account'};
  async function submit(e) {
    e.preventDefault(); if(busy)return;
    setBusy(true);setError('');
    try {await onSubmit(modal,Object.fromEntries(new FormData(e.currentTarget)));onClose();}
    catch(e){setError(e.message || 'Unable to save. Please try again.');}
    finally{setBusy(false);}
  }
  async function upload(e) {
    const file=e.target.files[0]; if(!file)return;
    setBusy(true);setError('');
    try{await uploadDocument(file,business,workspace.session.user.id);await workspace.refresh();}
    catch(e){setError(e.message || 'Upload failed.');}
    finally{setBusy(false);e.target.value='';}
  }
  const docs=workspace.documents.filter(d=>review ? d.business_id===review.businessId : d.business_id===business?.id);
  return <div className="modal-backdrop"><div className="modal workspace-modal" role="dialog" aria-modal="true" aria-label="Workspace action">
    <button className="close icon-btn" onClick={onClose} disabled={busy} aria-label="Close dialog"><X/></button>
    <span className="eyebrow">FARMTECH BUSINESS</span><h2>{review?'Review financing application':targetBusiness?'Business credit approval':detail?'Transaction details':titles[modal]||'Your workspace'}</h2>
    {error&&<p className="form-error" role="alert">{error}</p>}
    {detail?<>{Object.entries(detail).filter(([k])=>!['applicationId','facilityId','businessId'].includes(k)).map(([k,v])=><div className="detail" key={k}><span>{k}</span><strong>{typeof v==='object'?JSON.stringify(v):String(v??'—')}</strong></div>)}</>:
    <form onSubmit={submit}>
      {review?<>
        <p><strong>{review.businessName}</strong></p><p className="muted">{review.name}</p><p>{money(review.amount)} · {review.type}</p>
        {Object.entries(review.details||{}).map(([k,v])=><div className="detail" key={k}><span>{k}</span><strong>{String(v)}</strong></div>)}
        <label>Decision<select name="decision"><option value="approve">Approve facility</option><option value="reject">Reject application</option></select></label>
        <label>Financing product<select name="product" defaultValue={review.productId||''}><option value="">Choose a product</option>{workspace.products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>Repayment term<select name="term" defaultValue={review.termDays||''}><option value="">Choose a repayment term</option>{[30,60,90].map(d=><option key={d} value={d}>{d} days</option>)}</select></label>
        <label>Review note<textarea name="note" maxLength={2000}/></label>
        <p className="muted">Verify the business and set its credit limit under Businesses before approving. Approval records a facility; it does not transfer money.</p>
      </>:targetBusiness?<>
        <p><strong>{targetBusiness.name}</strong></p><p className="muted">{targetBusiness.email} · {targetBusiness.county || 'County not supplied'}</p>
        <label>Approved credit limit (KES)<input type="number" name="limit" min="0" step="0.01" required defaultValue={targetBusiness.credit_limit}/></label>
        <label className="checkbox-label"><input type="checkbox" name="verified" defaultChecked={targetBusiness.verified}/> Business verification completed</label>
      </>:modal==='account'?<>
        <p><strong>{workspace.profile?.full_name || workspace.session.user.email}</strong></p><p className="muted">{workspace.session.user.email}</p><p>Access: {workspace.profile?.role || 'customer'}</p>
      </>:modal==='request'?<>
        <label>Financing product<select name="product">{workspace.products.map(p=><option key={p.id}>{p.name}</option>)}</select></label>
        <label>Amount (KES)<input type="number" name="amount" min="1000" step="0.01" required/></label>
        <label>Business purpose<textarea name="purpose" required maxLength={2000}/></label>
        <label>Supplier or buyer<input name="partner" maxLength={180}/></label>
        <label>Repayment term<select name="term"><option>30 days</option><option>60 days</option><option>90 days</option></select></label>
        <p className="muted">Your request will be reviewed against your approved limit and product eligibility.</p>
      </>:modal==='repay'?<>
        <label>Active facility<select name="facility" required><option value="">Choose a facility</option>{rows.filter(r=>r.status==='Active').map(r=><option key={r.facilityId} value={r.facilityId}>{r.name} — {money(r.outstanding)} outstanding</option>)}</select></label>
        <label>Amount paid (KES)<input name="amount" type="number" min="0.01" step="0.01" required/></label>
        <label>Payment reference<input name="reference" minLength={3} maxLength={100} required placeholder="Bank or M-PESA transaction reference"/></label>
        <p className="muted">Submit a payment you have already made. Your balance updates after an administrator confirms receipt. This form does not transfer money.</p>
      </>:modal==='settings'?<>
        <label>Full name<input name="full_name" defaultValue={workspace.profile?.full_name} maxLength={120} required/></label>
        <label>Business name<input name="name" defaultValue={business?.name} maxLength={180} required/></label>
        <label>Business email<input type="email" name="email" defaultValue={business?.email} required/></label>
        <label>Phone<input type="tel" name="phone" defaultValue={business?.phone}/></label>
        <label>County<input name="county" defaultValue={business?.county}/></label>
        <label>Town / location<input name="location" defaultValue={business?.location}/></label>
      </>:modal==='support'?<>
        <label>Subject<input name="subject" required maxLength={180}/></label>
        <label>Your message<textarea name="message" required maxLength={5000}/></label>
        {workspace.tickets.filter(t=>t.user_id===workspace.session.user.id).map(t=><div className="detail" key={t.id}><span>{t.subject} · {t.status}</span><strong>{t.response || 'Awaiting a response'}</strong></div>)}
      </>:null}
      <button className="primary full" disabled={busy}>{busy?'Saving…':modal==='account'?'Sign out':review?'Save review':modal==='repay'?'Submit for confirmation':modal==='request'?'Submit for review':modal==='support'?'Send support request':'Save information'}<ArrowRight size={17}/></button>
    </form>}
    {(modal==='settings'||review)&&<div className="document-list"><h3>Business documents</h3>{docs.map(d=><button className="text-btn" key={d.id} onClick={async()=>{try{await openDocument(d)}catch(e){setError(e.message)}}}>{d.name}</button>)}{!docs.length&&<p className="muted">No documents uploaded.</p>}{modal==='settings'&&<label>Upload PDF, JPG, or PNG (up to 10 MB)<input type="file" accept="application/pdf,image/jpeg,image/png" onChange={upload} disabled={busy}/></label>}</div>}
  </div></div>;
}
