'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import api from '@/lib/api';
import { useHydrated } from '@/hooks/useHydrated';

const options=['General','Enterprise','Investor','Professional'];

export function Contact() {
 const [busy,setBusy]=useState(false), [status,setStatus]=useState(''), [error,setError]=useState(''), ready=useHydrated();
 const typeField=useRef<HTMLSelectElement>(null);
 // Links such as /contact?type=Investor choose the type. Read here so the page itself can be built ahead of time.
 useEffect(()=>{
  const type=new URLSearchParams(window.location.search).get('type');
  if(type&&options.includes(type)&&typeField.current)typeField.current.value=type;
 },[]);
 async function onSubmit(event:FormEvent<HTMLFormElement>) {
  event.preventDefault(); setBusy(true); setError(''); setStatus('');
  const form=event.currentTarget, data=new FormData(form);
  try {
   await api.post('/public/inquiries', { name:data.get('name'), email:data.get('email'), organization:data.get('organization'), type:data.get('type'), message:data.get('message'), consent:data.get('consent')==='on', website:data.get('website') });
   setStatus('Your message was sent. We will reply to the email address you gave.'); form.reset();
  } catch(e) { setError(isAxiosError(e) && e.response?.status===429?'Your message was not sent: too many messages came from this connection. Please try again later.':'Your message was not sent. Please try again in a few minutes.'); }
  finally {setBusy(false);}
 }
 // POST keeps the message and email out of the address if the browser submits this before scripts load.
 return <form className="public-form" method="post" onSubmit={onSubmit}>
  <noscript><p>This form needs JavaScript. Turn it on in your browser, then reload the page.</p></noscript>
  <label>Name<input name="name" required minLength={2} maxLength={100} autoComplete="name"/></label>
  <label>Email<input name="email" required type="email" maxLength={254} autoComplete="email"/></label>
  <label>Organization<input name="organization" maxLength={120} autoComplete="organization"/></label>
  <label>Inquiry type<select name="type" ref={typeField}>{options.map(x=><option key={x}>{x}</option>)}</select></label>
  <label>Message<textarea name="message" required rows={5} minLength={10} maxLength={2000}/></label>
  <label hidden className="sr-only">Website<input name="website" tabIndex={-1} autoComplete="off"/></label>
  <label className="inline-field"><input type="checkbox" name="consent" required/> I agree to be contacted about this inquiry.</label>
  {error&&<p role="alert">{error}</p>}{status&&<p role="status">{status}</p>}
  <button className="site-button" type="submit" disabled={busy||!ready}>{busy?'Sending…':'Send inquiry'}</button>
 </form>;
}
