import React, {useEffect, useRef} from 'react';
import {ArrowRight, Building2, UserRound, Wallet, X} from 'lucide-react';
import BrandLogo from './BrandLogo';
import './application-modal.css';

const counties = ['Baringo','Bomet','Bungoma','Busia','Elgeyo-Marakwet','Embu','Garissa','Homa Bay','Isiolo','Kajiado','Kakamega','Kericho','Kiambu','Kilifi','Kirinyaga','Kisii','Kisumu','Kitui','Kwale','Laikipia','Lamu','Machakos','Makueni','Mandera','Marsabit','Meru','Migori','Mombasa','Murang’a','Nairobi','Nakuru','Nandi','Narok','Nyamira','Nyandarua','Nyeri','Samburu','Siaya','Taita Taveta','Tana River','Tharaka Nithi','Trans Nzoia','Turkana','Uasin Gishu','Vihiga','Wajir','West Pokot'];

export default function ApplicationModal({onClose, onSubmit, busy=false, error=''}) {
  const dialog = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const node = dialog.current;
    node.querySelector('input')?.focus();
    const handleKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
      if (e.key === 'Tab') {
        const controls = [...node.querySelectorAll('button,input,select,textarea,a[href]')].filter(el => !el.disabled && el.getClientRects().length);
        const first = controls[0], last = controls[controls.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    node.addEventListener('keydown', handleKey);
    return () => {
      node.removeEventListener('keydown', handleKey);
      document.body.style.overflow = previousOverflow;
      previous?.focus();
    };
  }, []);

  return <div className="modal-backdrop application-backdrop" onClick={onClose}>
    <div className="modal application-modal" role="dialog" aria-modal="true" aria-label="Business financing application" ref={dialog} onClick={e => e.stopPropagation()}>
      <header className="application-header"><BrandLogo/><span>BUSINESS APPLICATION</span><button className="icon-btn" type="button" onClick={onClose} aria-label="Close application"><X size={22}/></button></header>
      <form className="application-form" onSubmit={onSubmit}>
        <div className="application-body">
          {error&&<p className="form-error" role="alert">{error}</p>}
          <section className="application-section" aria-labelledby="application-contact">
            <div className="application-section-heading"><span><UserRound size={19}/></span><div><h2 id="application-contact">Your contact details</h2><p>Who should we contact about this application?</p></div><small>01</small></div>
            <div className="application-fields">
              <label>Full name <span className="required-mark">*</span><input name="contactName" autoComplete="name" required maxLength={120} placeholder="First and last name"/></label>
              <label>Role in the business <span className="required-mark">*</span><select name="contactRole" required defaultValue=""><option value="" disabled>Select your role</option><option>Business owner</option><option>Director</option><option>Finance manager</option><option>Authorized representative</option></select></label>
              <label>Email address <span className="required-mark">*</span><input name="email" type="email" autoComplete="email" required placeholder="you@business.co.ke"/></label>
              <label>Phone number <span className="required-mark">*</span><input name="phone" type="tel" autoComplete="tel" required pattern="[+0-9 ()-]{9,20}" title="Enter a phone number with 9 to 20 characters, including the country code if applicable." placeholder="+254 7XX XXX XXX"/></label>
            </div>
          </section>
          <section className="application-section" aria-labelledby="application-business">
            <div className="application-section-heading"><span><Building2 size={19}/></span><div><h2 id="application-business">About your business</h2><p>A little context about your operations and trade.</p></div><small>02</small></div>
            <div className="application-fields">
              <label>Business name <span className="required-mark">*</span><input name="business" autoComplete="organization" required maxLength={180} placeholder="Your registered business name"/></label>
              <label>Business structure <span className="required-mark">*</span><select name="businessStructure" required defaultValue=""><option value="" disabled>Select business structure</option><option>Sole proprietorship</option><option>Partnership</option><option>Limited company</option><option>Cooperative</option><option>Institution</option><option>Other</option></select></label>
              <label>Trade sector <span className="required-mark">*</span><select name="sector" required defaultValue=""><option value="" disabled>Select your main sector</option>{['Grains & cereals','Fresh produce','Dairy & animal products','Livestock & feeds','Agri-inputs & stockists','Food processing','Institutional procurement','Other agricultural trade'].map(s => <option key={s}>{s}</option>)}</select></label>
              <label>County <span className="required-mark">*</span><select name="county" required defaultValue=""><option value="" disabled>Select your county</option>{counties.map(c => <option key={c}>{c}</option>)}</select></label>
              <label>Town / trading location <span className="required-mark">*</span><input name="location" autoComplete="address-level2" required maxLength={160} placeholder="Town and business location"/></label>
              <label>Registration or permit status <span className="required-mark">*</span><select name="registrationStatus" required defaultValue=""><option value="" disabled>Select registration status</option><option>Business registration</option><option>Valid county permit</option><option>Both registration and permit</option><option>Registration in progress</option></select></label>
              <label>Time in business <span className="required-mark">*</span><select name="timeInBusiness" required defaultValue=""><option value="" disabled>Select trading history</option><option>Less than 12 months</option><option>12–24 months</option><option>2–5 years</option><option>More than 5 years</option></select></label>
              <label>Average monthly turnover (KES) <span className="required-mark">*</span><input name="monthlyTurnover" type="number" min="0" step="1" required placeholder="e.g. 500000"/></label>
            </div>
          </section>
          <section className="application-section" aria-labelledby="application-financing">
            <div className="application-section-heading"><span><Wallet size={19}/></span><div><h2 id="application-financing">Your financing needs</h2><p>Tell us what your next business move looks like.</p></div><small>03</small></div>
            <div className="application-fields">
              <label>Preferred solution <span className="required-mark">*</span><select name="product" required defaultValue=""><option value="" disabled>Select a financing option</option>{['Agri credit line','Buyer financing','Supplier financing','Stockist financing','Help me choose'].map(p => <option key={p}>{p}</option>)}</select></label>
              <label>Amount requested (KES) <span className="required-mark">*</span><input name="amountRequested" type="number" min="1000" step="1" required placeholder="e.g. 250000"/></label>
              <label>Preferred repayment term <span className="required-mark">*</span><select name="preferredTerm" required defaultValue=""><option value="" disabled>Select preferred term</option><option>30 days</option><option>60 days</option><option>90 days</option><option>I need guidance</option></select></label>
              <label>Supplier or buyer <small className="optional-label">Optional</small><input name="tradingPartner" maxLength={180} placeholder="Business you plan to trade with"/></label>
              <label className="application-wide">How will you use the financing? <span className="required-mark">*</span><textarea name="purpose" required maxLength={2000} rows={3} placeholder="Tell us about the stock, invoice, or order you want to finance."/></label>
              <label className="application-wide">Anything else we should know? <small className="optional-label">Optional</small><textarea name="additionalDetails" maxLength={2000} rows={2} placeholder="Upcoming orders, seasonal demand, or questions for our team."/></label>
            </div>
          </section>
          <label className="application-consent"><input name="authorized" type="checkbox" required/><span>I confirm I am authorized to apply on behalf of this business and the information provided is accurate.</span></label>
        </div>
        <footer className="application-footer"><span>Fields marked <b>*</b> are required.</span><div><button type="button" className="application-cancel" onClick={onClose} disabled={busy}>Cancel</button><button type="submit" className="primary" disabled={busy}>{busy?'Submitting…':'Submit application'} <ArrowRight size={18}/></button></div></footer>
      </form>
    </div>
  </div>;
}
