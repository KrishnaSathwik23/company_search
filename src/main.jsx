import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { parseCompanies } from './data.js'
import { createSearchEngine, MAX_QUERY_LENGTH } from './search.js'
import './styles.css'
import { SearchInput } from './SearchInput.jsx'
import { CompareDialog } from './CompareDialog.jsx'

const PAGE_SIZE = 12
const currency = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0})
const date = new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
const formatDate = value => Number.isNaN(Date.parse(value))?'—':date.format(new Date(value))
const money = value => value!=='' && Number.isFinite(Number(value)) ? currency.format(Number(value)) : '—'
const statusClass = status => status.toLowerCase().replace(/\s+/g,'-')
function Icon({name,size=20,...props}) {
 const paths = {
 search:<><circle cx="11" cy="11" r="7"/><path d="m16 16 4 4"/></>,
 x:<path d="m6 6 12 12M18 6 6 18"/>,
 building:<><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1M10 21v-3h4v3"/></>,
 chevron:<path d="m9 18 6-6-6-6"/>,
 left:<path d="m15 18-6-6 6-6"/>,
 filter:<><path d="M4 7h16M7 12h10m-7 5h4"/><circle cx="8" cy="7" r="1" fill="currentColor"/><circle cx="15" cy="12" r="1" fill="currentColor"/></>,
 copy:<><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></>,
 check:<path d="m5 12 4 4L19 6"/>,
 info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></>
 }
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name]}</svg>
}
function Highlight({value,query}){
 const terms=[...new Set(query.trim().split(/[^a-zA-Z0-9]+/).filter(word=>word.length>=2))].sort((a,b)=>b.length-a.length)
 if(!terms.length||query.length>MAX_QUERY_LENGTH)return value
 const pattern=new RegExp('('+terms.join('|')+')','gi')
 return value.split(pattern).map((part,i)=>i%2===1?<mark key={i}>{part}</mark>:part)
}
function CompanyCard({result,query,selected,onSelect,limit}) {
 const {company:c,match}=result
 const [copy,setCopy]=useState('')
 async function copyNumber(){
   try{await navigator.clipboard.writeText(c.company_number);setCopy('Copied')}
   catch{setCopy('Select number to copy')}
 }
 return <article className={'company-card '+(selected?'selected-card':'')}>
  <div className="card-top">
   <div className="company-icon"><Icon name="building" size={23}/></div>
   <div className="company-name"><h3><Highlight value={c.name} query={query}/></h3><div className="number-row"><span><Highlight value={c.company_number} query={query}/></span><button type="button" className="copy" onClick={copyNumber} aria-label={'Copy company number '+c.company_number} title="Copy company number"><Icon name={copy==='Copied'?'check':'copy'} size={14}/></button><span role="status" className="copy-feedback">{copy}</span></div></div>
   <span className={'status '+statusClass(c.status)}><i/>{c.status}</span>
  </div>
  {c.old_name&&<div className={'former '+(match?.field==='old_name'?'matched':'')}><span>Formerly</span> <Highlight value={c.old_name} query={query}/></div>}
  <dl className="details"><div><dt>Registered state</dt><dd>{c.state}</dd></div><div><dt>Incorporated</dt><dd>{formatDate(c.incorporated)}</dd></div><div><dt>Paid-up capital</dt><dd>{money(c.paid_up_capital_inr)}</dd></div></dl>
  {match&&(match.field==='old_name'||['fuzzy','spacing','acronym','phonetic'].includes(match.kind))&&<p className="match-note"><Icon name="info" size={14}/>{match.field==='old_name'?'Matched former name':match.field==='company_number'?'Similar company number':match.kind==='acronym'?'Matched company initials':match.kind==='spacing'?'Matched without spaces':match.kind==='phonetic'?'Matched similar pronunciation':'Similar company name'}{match.field==='old_name'&&match.kind==='fuzzy'?' · spelling variation':''}</p>}
  <div className="card-actions"><button type="button" className={'compare-select '+(selected?'is-selected':'')} aria-pressed={selected} aria-label={(selected?'Remove from comparison ':'Add to comparison ')+c.name+' '+c.company_number} disabled={!selected&&limit} onClick={()=>onSelect(c)}><span className="compare-checkbox">{selected&&<Icon name="check" size={12}/>}</span>{selected?'Selected for comparison':'Add to compare'}</button></div>
 </article>
}
function App(){
 const [companies,setCompanies]=useState(null),[error,setError]=useState(''),[reload,setReload]=useState(0)
 const [query,setQuery]=useState(''),[state,setState]=useState(''),[status,setStatus]=useState(''),[page,setPage]=useState(1)
 const [sort,setSort]=useState('relevance'),[selected,setSelected]=useState([]),[compareOpen,setCompareOpen]=useState(false)
 const input=useRef(null), resultHeading=useRef(null),compareButton=useRef(null)
 useEffect(()=>{let active=true;const controller=new AbortController()
  setError('')
  fetch(import.meta.env.BASE_URL+'companies.csv',{signal:controller.signal}).then(r=>{if(!r.ok)throw Error('Unable to load company directory.');return r.text()}).then(parseCompanies).then(rows=>{if(active)setCompanies(rows)}).catch(e=>{if(active&&e.name!=='AbortError')setError(e.message)})
  return()=>{active=false;controller.abort()}
 },[reload])
 const engine=useMemo(()=>companies?createSearchEngine(companies):null,[companies])
 const states=useMemo(()=>[...new Set((companies??[]).map(c=>c.state))].sort(),[companies])
 const statuses=useMemo(()=>[...new Set((companies??[]).map(c=>c.status))].sort(),[companies])
 const tooLong=query.trim().length>MAX_QUERY_LENGTH
 const ranked=useMemo(()=>engine?engine(query,state,status):[],[engine,query,state,status])
 const results=useMemo(()=>{
  if(sort==='relevance')return ranked
  return [...ranked].sort((a,b)=>sort==='name'?a.company.name.localeCompare(b.company.name):sort==='newest'?b.company.incorporated.localeCompare(a.company.incorporated):Number(b.company.paid_up_capital_inr)-Number(a.company.paid_up_capital_inr))
 },[ranked,sort])
 function toggleCompare(c){setSelected(prev=>prev.some(x=>x.company_number===c.company_number)?prev.filter(x=>x.company_number!==c.company_number):prev.length<3?[...prev,c]:prev)}
 function closeCompare(){setCompareOpen(false);requestAnimationFrame(()=>compareButton.current?.focus())}
 function showResults(){resultHeading.current?.focus();resultHeading.current?.scrollIntoView({block:'start',behavior:'smooth'})}

 const totalPages=Math.max(1,Math.ceil(results.length/PAGE_SIZE))
 const visible=results.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE)
 const filtered=Boolean(state||status)
 function changeQuery(value){setQuery(value);setPage(1)}
 function reset(){setQuery('');setState('');setStatus('');setSort('relevance');setPage(1);input.current?.focus()}
 function navigate(next){setPage(next);resultHeading.current?.focus();resultHeading.current?.scrollIntoView({block:'start',behavior:'instant'})}
 const examples=['Chandika Txtiles','Everline Foods','CTPL']
 return <>
 <header className="topbar"><div className="topbar-inner"><a className="brand" href={import.meta.env.BASE_URL} aria-label="FileSure directory home"><span className="brand-mark"><Icon name="building" size={22}/></span>FileSure<span className="brand-dot">.</span></a><span className="header-label">Company directory</span><span className="sample-label"><span/> Sample dataset</span></div></header>
 <main className={'container '+(selected.length?'has-comparison':'')}>
  <section className="hero" aria-labelledby="page-title"><div className="hero-text"><h1 id="page-title">Find the right company.</h1><p>Find registered companies by name, former name, initials or company number (CIN).</p></div>
   <div className="search-panel">
    <label htmlFor="company-search">Search companies</label>
    <SearchInput query={query} changeQuery={changeQuery} results={ranked} input={input} tooLong={tooLong} Icon={Icon} onChoose={company=>{changeQuery(company.company_number);showResults()}} onSubmit={showResults}/>
    <p id="search-help" className={tooLong?'error-text':'search-help'}>{tooLong?'Search is too long. Use 160 characters or fewer.':'Try a partial name, a typo, or initials. Suggestions update as you type.'}</p>
    <div className="examples"><span>Try</span>{examples.map(value=><button key={value} onClick={()=>{changeQuery(value);input.current?.focus()}}>{value}<Icon name="chevron" size={13}/></button>)}</div>
    <div className="filter-row"><div className="filter-title"><Icon name="filter" size={19}/> Filters</div><div className="filter-control"><label htmlFor="state">State</label><select id="state" value={state} onChange={e=>{setState(e.target.value);setPage(1)}}><option value="">All states</option>{states.map(s=><option key={s}>{s}</option>)}</select></div><div className="filter-control"><label htmlFor="status">Status</label><select id="status" value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></div><button className="text-button filter-clear" disabled={!filtered} onClick={()=>{setState('');setStatus('');setPage(1)}}>Clear filters</button></div>
   </div>
   {filtered&&<div className="filter-chips" aria-label="Active filters">{state&&<button onClick={()=>{setState('');setPage(1)}}>{state}<Icon name="x" size={14}/></button>}{status&&<button onClick={()=>{setStatus('');setPage(1)}}>{status}<Icon name="x" size={14}/></button>}</div>}
  </section>
  <section className="results"  aria-labelledby="results-heading">
   <div className="results-header"><div><h2 id="results-heading" ref={resultHeading} tabIndex={-1}>{query.trim()?'Search results':'Company directory'}</h2><p role="status" aria-live="polite">{error?'Directory unavailable':!companies?'Loading company records…':tooLong?'Shorten the search to see results':results.length===0?'No companies found':`${results.length} ${results.length===1?'company':'companies'} found${query.trim()?' · '+(sort==='relevance'?'best matches first':sort==='name'?'name A–Z':sort==='newest'?'newest first':'highest capital first'):''}`}</p></div>{companies&&results.length>0&&<div className="results-tools"><div className="range">Showing {(page-1)*PAGE_SIZE+1}–{Math.min(page*PAGE_SIZE,results.length)} of {results.length}</div><label className="sort-label">Sort <select value={sort} onChange={e=>{setSort(e.target.value);setPage(1)}} aria-label="Sort results"><option value="relevance">Best match</option><option value="name">Name A–Z</option><option value="newest">Newest incorporated</option><option value="capital">Highest paid-up capital</option></select></label></div>}</div>
   {error?<div className="empty"><Icon name="info" size={36}/><h3>Could not load the directory</h3><p>{error} Please try again.</p><button className="primary" onClick={()=>setReload(v=>v+1)}>Retry</button></div>:!companies?<div className="empty"><p>Loading the company directory…</p></div>:tooLong?<div className="empty"><Icon name="search" size={36}/><h3>Try a shorter search</h3><p>Enter part of a company name or its registration number.</p><button className="primary" onClick={reset}>Clear search</button></div>:results.length===0?<div className="empty"><Icon name="search" size={36}/><h3>No matching companies</h3><p>Try fewer words, check the registration number, or remove your filters.</p><button className="primary" onClick={reset}>Clear search and filters</button></div>:<>
   <div className="result-grid">{visible.map(result=><CompanyCard key={result.company.company_number} result={result} query={query} selected={selected.some(c=>c.company_number===result.company.company_number)} onSelect={toggleCompare} limit={selected.length>=3}/>)}</div>
   {totalPages>1&&<nav className="pagination" aria-label="Search results pages"><button disabled={page===1} onClick={()=>navigate(page-1)}><Icon name="left" size={16}/> Previous</button><span>Page {page} of {totalPages}</span><button disabled={page===totalPages} onClick={()=>navigate(page+1)}>Next <Icon name="chevron" size={16}/></button></nav>}
   </>}
  </section>
 </main>
 {selected.length>0&&<aside className="comparison-tray" aria-label="Company comparison selection"><div className="tray-inner"><div className="tray-info"><strong>Compare companies <span>{selected.length}/3</span></strong><small>{selected.length<2?'Select at least one more company.':'Ready to compare registration details.'}</small></div><div className="tray-items">{selected.map(c=><button title={'Remove '+c.name+' '+c.company_number} aria-label={'Remove '+c.company_number+' from comparison'} key={c.company_number} onClick={()=>toggleCompare(c)}><span>{c.name}<small>{c.state} · {c.company_number.slice(-6)}</small></span><Icon name="x" size={15}/></button>)}</div><div className="tray-actions"><button className="tray-clear" onClick={()=>setSelected([])}>Clear</button><button ref={compareButton} className="primary" disabled={selected.length<2} onClick={()=>setCompareOpen(true)}>Compare ({selected.length})</button></div></div></aside>}
 {compareOpen&&<CompareDialog companies={selected} onClose={closeCompare} formatDate={formatDate} money={money}/>}
 <footer><div className="footer-inner"><span>FileSure · Company search assignment</span><span>Fictional company records for demonstration only.</span></div></footer>
 </>
}
createRoot(document.getElementById('root')).render(<App/>)
