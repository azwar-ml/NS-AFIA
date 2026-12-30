'use client';
import Link from 'next/link';
import { useState } from 'react';
import { formatPrice, plans } from './plans';


export function Pricing() {
 const [annual,setAnnual]=useState(false);
 return <>
  <div className="pricing-tabs" aria-label="Billing period">{['Monthly','Annual'].map((label,i)=><button className="site-button" aria-pressed={annual===Boolean(i)} onClick={()=>setAnnual(Boolean(i))} key={label}>{label}</button>)}</div>
  <div className="inner-grid pricing-grid">{plans.map(plan=><article className="inner-card" key={plan.name}><span className="section-label">{plan.price===0?'AVAILABLE':'PROVISIONAL'}</span><h2>{plan.name}</h2><div className="price-value">{formatPrice(plan.price===null?null:plan.price*(annual?12:1))}</div>{plan.price!==null&&<p>{annual?'per year':'per month'}</p>}<p>{plan.description}</p><Link href={plan.href}>{plan.action} →</Link></article>)}</div>
  <div className="price-table-wrapper"><table className="price-table"><caption className="sr-only">Planned plan comparison</caption><thead><tr><th scope="col">Plan</th>{[1,2,3].map(i=><th scope="col" key={i}>Capability {i}</th>)}</tr></thead><tbody>{plans.map(plan=><tr key={plan.name}><th scope="row">{plan.name}</th>{plan.features.map(feature=><td key={feature}>{feature}</td>)}</tr>)}</tbody></table></div>
  <p className="price-disclaimer">Annual estimates are twelve times the proposed monthly price. Paid tiers and payments are not available. Features and prices may change.</p>
 </>;
}
