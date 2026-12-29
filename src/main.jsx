import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { parseCompanies } from './data.js'
import { createSearchEngine, MAX_QUERY_LENGTH } from './search.js'
import './styles.css'
import { SearchInput } from './SearchInput.jsx'
import { CompareDialog } from './CompareDialog.jsx'
import { CompanyDetail,useCopyText } from './CompanyDetail.jsx'
import { useView } from './useView.js'
import { DEFAULT_VIEW,viewSearch,sanitizeView,readList,writeList,addRecent,selectionIds,countBy } from './navigation.js'

const PAGE_SIZE = 12
const storage=(()=>{try{return window.localStorage}catch{return null}})()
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
function CompanyCard({result,query,selected,onSelect,limit,detailHref,onDetail}) {
 const {company:c,match}=result
 const {message:copy,copy:copyText}=useCopyText()
 const copyNumber=()=>copyText(c.company_number)
 const openDetail=e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&e.button===0){e.preventDefault();onDetail(c)}}
 return <article className={'company-card '+(selected?'selected-card':'')}>
  <div className="card-top">
   <div className="company-icon"><Icon name="building" size={23}/></div>
   <div className="company-name"><h3><a className="company-title-link" href={detailHref} onClick={openDetail}><Highlight value={c.name} query={query}/></a></h3><div className="number-row"><span><Highlight value={c.company_number} query={query}/></span><button type="button" className="copy" onClick={copyNumber} aria-label={'Copy company number '+c.company_number} title="Copy company number"><Icon name={copy==='Copied'?'check':'copy'} size={14}/></button><span role="status" className="copy-feedback">{copy}</span></div></div>
   <span className={'status '+statusClass(c.status)}><i/>{c.status}</span>
  </div>
  {c.old_name&&<div className={'former '+(match?.field==='old_name'?'matched':'')}><span>Formerly</span> <Highlight value={c.old_name} query={query}/></div>}
  <dl className="details"><div><dt>Registered state</dt><dd>{c.state}</dd></div><div><dt>Incorporated</dt><dd>{formatDate(c.incorporated)}</dd></div><div><dt>Paid-up capital</dt><dd>{money(c.paid_up_capital_inr)}</dd></div></dl>
  {match&&(match.field==='old_name'||['fuzzy','spacing','acronym','phonetic'].includes(match.kind))&&<p className="match-note"><Icon name="info" size={14}/>{match.field==='old_name'?'Matched former name':match.field==='company_number'?'Similar company number':match.kind==='acronym'?'Matched company initials':match.kind==='spacing'?'Matched without spaces':match.kind==='phonetic'?'Matched similar pronunciation':'Similar company name'}{match.field==='old_name'&&match.kind==='fuzzy'?' · spelling variation':''}</p>}
  <div className="card-actions"><a className="detail-link" href={detailHref} onClick={openDetail}>View details <Icon name="chevron" size={14}/></a><button type="button" className={'compare-select '+(selected?'is-selected':'')} aria-pressed={selected} aria-label={(selected?'Remove from comparison ':'Add to comparison ')+c.name+' '+c.company_number} disabled={!selected&&limit} onClick={()=>onSelect(c)}><span className="compare-checkbox">{selected&&<Icon name="check" size={12}/>}</span>{selected?'Selected for comparison':'Add to compare'}</button></div>
 </article>
}
function App(){
 const [companies,setCompanies]=useState(null),[error,setError]=useState(''),[reload,setReload]=useState(0)
 const {view,update,finishTyping}=useView()
 const {query,state,status,sort,company:detailId}=view
 const [storedIds,setStoredIds]=useState(()=>selectionIds(readList(storage,'filesure:compare')))
 const [recent,setRecent]=useState(()=>readList(storage,'filesure:recent').filter(x=>x.trim()&&x.length<=160).slice(0,6))
 const [compareOpen,setCompareOpen]=useState(false)
 const selected=useMemo(()=>storedIds.map(id=>companies?.find(c=>c.company_number===id)).filter(Boolean),[companies,storedIds])
 const recentTimer=useRef(null)
 const recordSearch=value=>{clearTimeout(recentTimer.current);setRecent(prev=>addRecent(prev,value))}
 useEffect(()=>{const stop=()=>clearTimeout(recentTimer.current);window.addEventListener('popstate',stop);return()=>{stop();window.removeEventListener('popstate',stop)}},[])
 useEffect(()=>{writeList(storage,'filesure:compare',storedIds)},[storedIds])
 useEffect(()=>{if(companies)setStoredIds(prev=>{const valid=prev.filter(id=>companies.some(c=>c.company_number===id));return valid.length===prev.length?prev:valid})},[companies])
 useEffect(()=>{writeList(storage,'filesure:recent',recent)},[recent])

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
 const validState=states.includes(state)?state:'',validStatus=statuses.includes(status)?status:''
 const ranked=useMemo(()=>engine?engine(query,validState,validStatus):[],[engine,query,validState,validStatus])
 const stateCandidates=useMemo(()=>engine?engine(query,'',validStatus):[],[engine,query,validStatus])
 const statusCandidates=useMemo(()=>engine?engine(query,validState,''):[],[engine,query,validState])
 const stateCounts=useMemo(()=>countBy(stateCandidates,'state'),[stateCandidates])
 const statusCounts=useMemo(()=>countBy(statusCandidates,'status'),[statusCandidates])
 const detailCompany=useMemo(()=>companies?.find(c=>c.company_number===detailId),[companies,detailId])

 const results=useMemo(()=>{
  if(sort==='relevance')return ranked
  return [...ranked].sort((a,b)=>sort==='name'?a.company.name.localeCompare(b.company.name):sort==='newest'?b.company.incorporated.localeCompare(a.company.incorporated):Number(b.company.paid_up_capital_inr)-Number(a.company.paid_up_capital_inr))
 },[ranked,sort])
 function toggleCompare(c){setStoredIds(prev=>prev.includes(c.company_number)?prev.filter(x=>x!==c.company_number):prev.length<3?[...prev,c.company_number]:prev)}
 function setSelected(){setStoredIds([])}
 function hrefFor(patch){return window.location.pathname+viewSearch({...view,...patch})}
 function openDetail(c){recordSearch(query);update({company:c.company_number});window.scrollTo(0,0)}
 function closeDetail(){update({company:''});requestAnimationFrame(()=>resultHeading.current?.focus())}
 function closeCompare(){setCompareOpen(false);requestAnimationFrame(()=>compareButton.current?.focus())}
 function showResults(){resultHeading.current?.focus();resultHeading.current?.scrollIntoView({block:'start',behavior:'smooth'})}

 const totalPages=Math.max(1,Math.ceil(results.length/PAGE_SIZE))
 const page=Math.max(1,Math.min(view.page,totalPages))
 useEffect(()=>{if(!companies)return;const clean=sanitizeView(view,states,statuses,totalPages);if(clean.state!==state||clean.status!==status||clean.page!==view.page)update(clean,'replace')},[companies,view,states,statuses,totalPages])
 const visible=results.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE)
 const filtered=Boolean(state||status)
 function changeQuery(value){update({query:value,page:1,company:''},'typing');clearTimeout(recentTimer.current);recentTimer.current=setTimeout(()=>recordSearch(value),1200)}
 function commitQuery(value){finishTyping();recordSearch(value)}
 function applyQuery(value){recordSearch(value);update({query:value,page:1,company:''});input.current?.focus()}
 function reset(){clearTimeout(recentTimer.current);update(DEFAULT_VIEW);input.current?.focus()}
 function navigate(next){update({page:next});resultHeading.current?.focus();resultHeading.current?.scrollIntoView({block:'start',behavior:'instant'})}
 const examples=['Chandika Txtiles','Everline Foods','CTPL']
 return <>
 <header className="topbar"><div className="topbar-inner"><a className="brand" href={import.meta.env.BASE_URL} aria-label="FileSure directory home"><span className="brand-mark"><Icon name="building" size={22}/></span>FileSure<span className="brand-dot">.</span></a><span className="header-label">Company directory</span></div></header>
 <main className={'container '+(selected.length?'has-comparison':'')}>
  {detailId?<CompanyDetail company={detailCompany} requested={detailId} loading={!companies&&!error} error={error} onBack={closeDetail} backHref={hrefFor({company:''})} formatDate={formatDate} money={money} Icon={Icon} selected={storedIds.includes(detailId)} onSelect={toggleCompare} limit={storedIds.length>=3}/>:<>
  <section className="hero" aria-labelledby="page-title"><div className="hero-text"><h1 id="page-title">Find the right company.</h1><p>Find registered companies by name, former name, initials or company number (CIN).</p></div>
   <div className="search-panel">
    <label htmlFor="company-search">Search companies</label>
    <SearchInput query={query} changeQuery={changeQuery} results={ranked} input={input} tooLong={tooLong} Icon={Icon} onChoose={company=>{commitQuery(query);update({query:company.company_number,page:1});showResults()}} onSubmit={()=>{commitQuery(query);showResults()}} onCommit={commitQuery}/>
    <p id="search-help" className={tooLong?'error-text':'search-help'}>{tooLong?'Search is too long. Use 160 characters or fewer.':'Try a partial name, a typo, or initials. Suggestions update as you type.'}</p>
    <div className="examples"><span>Try</span>{examples.map(value=><button key={value} onClick={()=>applyQuery(value)}>{value}<Icon name="chevron" size={13}/></button>)}</div>
    {recent.length>0&&<div className="recent-searches"><span>Recent searches</span>{recent.map(value=><button key={value} onClick={()=>applyQuery(value)}>{value}</button>)}<button className="clear-recent" onClick={()=>{clearTimeout(recentTimer.current);setRecent([])}}>Clear history</button></div>}
    <div className="filter-row"><div className="filter-title"><Icon name="filter" size={19}/> Filters</div><div className="filter-control"><label htmlFor="state">State</label><select id="state" value={state} onChange={e=>update({state:e.target.value,page:1})}><option value="">All states ({stateCandidates.length})</option>{states.map(s=><option key={s} value={s}>{s} ({stateCounts[s]||0})</option>)}</select></div><div className="filter-control"><label htmlFor="status">Status</label><select id="status" value={status} onChange={e=>update({status:e.target.value,page:1})}><option value="">All statuses ({statusCandidates.length})</option>{statuses.map(s=><option key={s} value={s}>{s} ({statusCounts[s]||0})</option>)}</select></div><button className="text-button filter-clear" disabled={!filtered} onClick={()=>update({state:'',status:'',page:1})}>Clear filters</button></div>
   </div>
   {filtered&&<div className="filter-chips" aria-label="Active filters">{state&&<button onClick={()=>update({state:'',page:1})}>{state}<Icon name="x" size={14}/></button>}{status&&<button onClick={()=>update({status:'',page:1})}>{status}<Icon name="x" size={14}/></button>}</div>}
  </section>
  <section className="results"  aria-labelledby="results-heading">
   <div className="results-header"><div><h2 id="results-heading" ref={resultHeading} tabIndex={-1}>{query.trim()?'Search results':'Company directory'}</h2><p role="status" aria-live="polite">{error?'Directory unavailable':!companies?'Loading company records…':tooLong?'Shorten the search to see results':results.length===0?'No companies found':`${results.length} ${results.length===1?'company':'companies'} found${query.trim()?' · '+(sort==='relevance'?'best matches first':sort==='name'?'name A–Z':sort==='newest'?'newest first':'highest capital first'):''}`}</p></div>{companies&&results.length>0&&<div className="results-tools"><div className="range">Showing {(page-1)*PAGE_SIZE+1}–{Math.min(page*PAGE_SIZE,results.length)} of {results.length}</div><label className="sort-label">Sort <select value={sort} onChange={e=>update({sort:e.target.value,page:1})} aria-label="Sort results">{query.trim()?<><option value="relevance">Best match</option><option value="name">Name A–Z</option></>:<option value={sort==='name'?'name':'relevance'}>Name A–Z</option>}<option value="newest">Newest incorporated</option><option value="capital">Highest paid-up capital</option></select></label></div>}</div>
   {error?<div className="empty"><Icon name="info" size={36}/><h3>Could not load the directory</h3><p>{error} Please try again.</p><button className="primary" onClick={()=>setReload(v=>v+1)}>Retry</button></div>:!companies?<div className="empty"><p>Loading the company directory…</p></div>:tooLong?<div className="empty"><Icon name="search" size={36}/><h3>Try a shorter search</h3><p>Enter part of a company name or its registration number.</p><button className="primary" onClick={reset}>Clear search</button></div>:results.length===0?<div className="empty"><Icon name="search" size={36}/><h3>No matching companies</h3><p>Try fewer words, check the registration number, or remove your filters.</p><button className="primary" onClick={reset}>Clear search and filters</button></div>:<>
   <div className="result-grid">{visible.map(result=><CompanyCard key={result.company.company_number} result={result} query={query} selected={selected.some(c=>c.company_number===result.company.company_number)} onSelect={toggleCompare} limit={selected.length>=3} detailHref={hrefFor({company:result.company.company_number})} onDetail={openDetail}/>)}</div>
   {totalPages>1&&<nav className="pagination" aria-label="Search results pages"><button disabled={page===1} onClick={()=>navigate(page-1)}><Icon name="left" size={16}/> Previous</button><span>Page {page} of {totalPages}</span><button disabled={page===totalPages} onClick={()=>navigate(page+1)}>Next <Icon name="chevron" size={16}/></button></nav>}
   </>}
  </section>
 </>}
 </main>
 {selected.length>0&&<aside className="comparison-tray" aria-label="Company comparison selection"><div className="tray-inner"><div className="tray-info"><strong>Compare companies <span>{selected.length}/3</span></strong><small>{selected.length<2?'Select at least one more company.':'Ready to compare registration details.'}</small></div><div className="tray-items">{selected.map(c=><button title={'Remove '+c.name+' '+c.company_number} aria-label={'Remove '+c.company_number+' from comparison'} key={c.company_number} onClick={()=>toggleCompare(c)}><span>{c.name}<small>{c.state} · {c.company_number.slice(-6)}</small></span><Icon name="x" size={15}/></button>)}</div><div className="tray-actions"><button className="tray-clear" onClick={()=>setSelected([])}>Clear</button><button ref={compareButton} className="primary" disabled={selected.length<2} onClick={()=>setCompareOpen(true)}>Compare ({selected.length})</button></div></div></aside>}
 {compareOpen&&<CompareDialog companies={selected} onClose={closeCompare} formatDate={formatDate} money={money}/>}
 <footer><div className="footer-inner"><span>FileSure · Company search assignment</span><span>Fictional company records for demonstration only.</span></div></footer>
 </>
}
createRoot(document.getElementById('root')).render(<App/>)
