import React,{useEffect,useRef,useState} from 'react'
export function useCopyText(){
 const [message,setMessage]=useState('')
 const timer=useRef(null)
 useEffect(()=>()=>clearTimeout(timer.current),[])
 async function copy(value){
  clearTimeout(timer.current)
  try{await navigator.clipboard.writeText(value);setMessage('Copied')}
  catch{setMessage('Unable to copy; select the text manually.')}
  clearTimeout(timer.current)
  timer.current=setTimeout(()=>setMessage(''),2500)
 }
 return {message,copy}
}
export function CompanyDetail({company:c,requested,loading,error,onBack,backHref,formatDate,money,Icon,selected,onSelect,limit}){
 const {message,copy}=useCopyText()
 const share=useCopyText()
 const heading=useRef(null)
 useEffect(()=>{heading.current?.focus()},[c?.company_number])
 function back(e){if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&e.button===0){e.preventDefault();onBack()}}
 return <section className="detail-view">
  <a className="back-link" href={backHref} onClick={back}><Icon name="left" size={18}/> Back to search results</a>
  {loading?<div className="empty"><p>Loading company record…</p></div>:error?<div className="empty"><h2>Could not load company record</h2><p>{error}</p></div>:!c?<div className="empty"><h2>Company not found</h2><p>No record matches {requested}.</p></div>:<>
   <div className="detail-header"><div className="company-icon"><Icon name="building" size={30}/></div><div><h1 ref={heading} tabIndex={-1}>{c.name}</h1><div className="detail-cin">{c.company_number}<button className="copy" onClick={()=>copy(c.company_number)} aria-label="Copy company number"><Icon name="copy" size={17}/></button><span role="status">{message}</span></div></div><span className={'status '+c.status.toLowerCase().replace(/\s+/g,'-')}><i/>{c.status}</span></div>
   <div className="detail-actions"><button className="primary" onClick={()=>onSelect(c)} disabled={limit&&!selected}>{selected?'Remove from comparison':'Add to compare'}</button><button className="secondary" onClick={()=>{const url=new URL(window.location.href);url.search='';url.searchParams.set('company',c.company_number);share.copy(url.href)}}>Copy company link</button><span role="status">{share.message}</span></div>
   <div className="detail-card"><h2>Registration details</h2><dl className="detail-data"><div><dt>Registered name</dt><dd>{c.name}</dd></div><div><dt>Corporate identification number (CIN)</dt><dd>{c.company_number}</dd></div><div><dt>Former name</dt><dd>{c.old_name||'Not listed'}</dd></div><div><dt>Registered state</dt><dd>{c.state}</dd></div><div><dt>Incorporation date</dt><dd>{formatDate(c.incorporated)}</dd></div><div><dt>Company status</dt><dd>{c.status}</dd></div><div><dt>Paid-up capital</dt><dd>{money(c.paid_up_capital_inr)}</dd></div></dl></div>
  </>}
 </section>
}
