import React, {useState} from 'react';
import {Building2} from 'lucide-react';
import {reviewRepayment,resolveTicket} from './lib/farmtech';

const money=n=>'KES '+Number(n).toLocaleString('en-KE');
export function BusinessPanel({workspace,openModal}) {
  const admin=workspace.profile?.role==='admin';
  const items=admin?workspace.businesses:workspace.partners;
  return <div className="partner-grid">{items.map(item=><section className="partner-card" key={item.id}>
    <span className="stat-icon mint"><Building2/></span><h3>{item.name}</h3>
    <span className={'badge '+(item.verified?'active':'pending')}>{item.verified?'Verified business':'Not yet verified'}</span>
    {admin&&<><p>{item.email}</p><p>Credit limit: {money(item.credit_limit)}</p><button className="outline" onClick={()=>openModal({business:item})}>Review business & limit</button></>}
  </section>)}{!items.length&&<p className="empty">{admin?'No businesses registered yet.':'Partners appear here when you submit a financing request with a supplier or buyer.'}</p>}</div>;
}
export function RepaymentPanel({workspace}) {
  const [busy,setBusy]=useState(null),[error,setError]=useState('');
  const admin=workspace.profile?.role==='admin';
  async function review(id,confirm) {
    setBusy(id);setError('');
    try {await reviewRepayment(id,confirm);await workspace.refresh();}catch(e){setError(e.message);}finally{setBusy(null);}
  }
  return <section className="transactions-section"><div className="section-heading"><h2>Repayment confirmations</h2></div>{error&&<p role="alert" className="form-error">{error}</p>}
    <div className="table-wrap"><table><thead><tr><th>PAYMENT REFERENCE</th><th>BUSINESS</th><th>AMOUNT</th><th>STATUS</th>{admin&&<th>REVIEW</th>}</tr></thead><tbody>{workspace.repayments.map(r=><tr key={r.id}><td>{r.payment_reference}</td><td>{r.businesses?.name}</td><td>{money(r.amount)}</td><td>{r.status}</td>{admin&&<td>{r.status==='pending'&&<div className="review-actions"><button className="approve" disabled={busy!==null} onClick={()=>review(r.id,true)}>{busy===r.id?'Saving…':'Confirm receipt'}</button><button className="outline" disabled={busy!==null} onClick={()=>review(r.id,false)}>Reject</button></div>}</td>}</tr>)}</tbody></table></div>{!workspace.repayments.length&&<p className="empty">No repayments submitted.</p>}
  </section>;
}
export function SupportPanel({workspace}) {
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function submit(e,id) {
    e.preventDefault();const reply=new FormData(e.currentTarget).get('reply');setBusy(true);setError('');
    try{await resolveTicket(id,reply);await workspace.refresh();}catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <section className="transactions-section"><div className="section-heading"><h2>Support requests</h2></div>{error&&<p role="alert" className="form-error">{error}</p>}{workspace.tickets.map(t=><div className="support-item" key={t.id}><strong>{t.subject}</strong><p>{t.message}</p><span className="muted">{t.status}</span>{t.status==='open'?<form onSubmit={e=>submit(e,t.id)}><label>Response<textarea name="reply" required maxLength={5000}/></label><button className="primary" disabled={busy}>Send response & close</button></form>:<p>{t.response}</p>}</div>)}{!workspace.tickets.length&&<p className="empty">No support requests.</p>}</section>;
}
