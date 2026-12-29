import React, {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Handshake,ShoppingBasket,Store,X} from 'lucide-react';
import './trade-network.css';

export default function TradeNetwork({openModal,standalone=false}) {
  const Heading=standalone?'h1':'h2';
  return <section id="buyers-and-sellers" className={'site-section trade-network'+(standalone?' standalone':'')} aria-labelledby="trade-network-title">
    <div className="site-section-heading"><div><span className="site-kicker">GROW YOUR TRADING NETWORK</span><Heading id="trade-network-title">Meet buyers<br/><em>and sellers.</em></Heading></div><p>Find your next trading relationship across the agricultural value chain. Tell us what you buy or sell and where you trade.</p></div>
    <div className="trade-network-options">
      <article><span className="trade-network-icon"><ShoppingBasket size={30}/></span><h3>I’m looking for sellers</h3><p>Source produce, agricultural inputs, or stock for your business. Share your requirements to request an introduction to potential suppliers.</p><button className="site-link-button" onClick={()=>openModal({trade:'buyer'})}>Find sellers <ArrowUpRight size={18}/></button></article>
      <article><span className="trade-network-icon"><Store size={30}/></span><h3>I’m looking for buyers</h3><p>Reach traders, distributors, processors, and institutional buyers. Share what you supply and the areas you serve.</p><button className="site-link-button" onClick={()=>openModal({trade:'seller'})}>Find buyers <ArrowUpRight size={18}/></button></article>
    </div>
    <p className="trade-network-note"><Handshake size={20}/><span>Introductions are by request. Our team reviews your requirements; matches and trading terms are agreed separately.</span></p>
  </section>;
}

export function TradeIntroductionModal({side,onClose,onSubmit,businessName='',email='',demo=false}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const dialog=useRef(null),saving=useRef(false);
  useEffect(()=>{
    const previous=document.activeElement,overflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    const node=dialog.current;node.querySelector('input')?.focus();
    const keydown=e=>{
      if(e.key==='Escape'&&!saving.current){e.preventDefault();onClose();}
      if(e.key==='Tab'){
        const controls=[...node.querySelectorAll('button,input,select,textarea')].filter(c=>!c.disabled&&c.getClientRects().length);
        const first=controls[0],last=controls.at(-1);
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
      }
    };
    node.addEventListener('keydown',keydown);
    return ()=>{node.removeEventListener('keydown',keydown);document.body.style.overflow=overflow;previous?.focus();};
  },[]);
  async function submit(e){
    e.preventDefault();if(saving.current)return;
    const values=Object.fromEntries(new FormData(e.currentTarget));
    saving.current=true;setBusy(true);setError('');
    try{await onSubmit(values);}catch(e){setError(e.message||'Unable to send your request. Please try again.');}
    finally{saving.current=false;setBusy(false);}
  }
  return <div className="modal-backdrop"><div className="modal trade-introduction-modal" role="dialog" aria-modal="true" aria-labelledby="trade-introduction-title" ref={dialog}>
    <button className="close icon-btn" onClick={onClose} disabled={busy} aria-label="Close introduction request"><X/></button>
    <span className="eyebrow">MEET BUYERS AND SELLERS</span><h2 id="trade-introduction-title">{side==='buyer'?'Find sellers for your business':'Find buyers for your products'}</h2>
    <p className="muted">{demo?'Demo requests are saved only in this browser.':'Share your requirements. Our team will review your request and contact you about possible introductions.'}</p>
    {error&&<p className="form-error" role="alert">{error}</p>}
    <form onSubmit={submit}>
      <label>Business name<input name="business" autoComplete="organization" defaultValue={businessName} maxLength={180} required/></label>
      <label>Contact name<input name="contact" autoComplete="name" maxLength={120} required/></label>
      <label>Email address<input name="email" type="email" autoComplete="email" defaultValue={email} maxLength={254} required/></label>
      <label>Phone number<input name="phone" type="tel" autoComplete="tel" maxLength={30} required/></label>
      <label>County / trading location<input name="location" maxLength={100} required placeholder="e.g. Nairobi or Nakuru"/></label>
      <label>{side==='buyer'?'What would you like to buy?':'What do you sell?'}<textarea name="products" maxLength={1400} required placeholder="Products, quality requirements, or varieties"/></label>
      <label>Quantity / supply capacity<input name="quantity" maxLength={200} required placeholder="e.g. 500 kg weekly"/></label>
      <label className="trade-consent"><input name="consent" type="checkbox" required/><span>I agree to be contacted about this trade introduction request.</span></label>
      <button className="primary full" disabled={busy}>{busy?'Sending…':'Request introduction'}<ArrowUpRight size={17}/></button>
    </form>
  </div></div>;
}
