import React from 'react';
import './brand.css';

export default function BrandLogo({className = ''}) {
  return <span className={`brand-artwork ${className}`}><img src="/brand/farmtech-logo.png" alt="Farmtech" width="2172" height="724" draggable="false"/></span>;
}
