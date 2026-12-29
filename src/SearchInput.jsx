import React,{useEffect,useRef,useState} from 'react'
export function SearchInput({query,changeQuery,results,input,tooLong,Icon,onChoose,onSubmit,onCommit}){
 const [open,setOpen]=useState(false),[active,setActive]=useState(-1)
 const shell=useRef(null)
 const suggestions=query.trim().length>=2&&!tooLong?results.slice(0,6):[]
 const expanded=open&&suggestions.length>0
 useEffect(()=>{setActive(-1)},[query])
 useEffect(()=>{const close=e=>{if(!shell.current?.contains(e.target))setOpen(false)};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close)},[])
 useEffect(()=>{if(expanded&&active>=0)document.getElementById('suggestion-'+active)?.scrollIntoView({block:'nearest'})},[active,expanded])
 function select(result){onChoose(result.company);setOpen(false);setActive(-1)}
 function keyDown(e){
  if(e.key==='ArrowDown'&&suggestions.length){e.preventDefault();setOpen(true);setActive(i=>(i+1)%suggestions.length)}
  if(e.key==='ArrowUp'&&suggestions.length){e.preventDefault();setOpen(true);setActive(i=>i<=0?suggestions.length-1:i-1)}
  if(e.key==='Escape'){setOpen(false);setActive(-1)}
  if(e.key==='Enter'){e.preventDefault();if(expanded&&active>=0&&suggestions[active])select(suggestions[active]);else{setOpen(false);onSubmit()}}
  if(e.key==='Tab')setOpen(false)
 }
 return <div className="search-shell" ref={shell}>
  <div className={'search-field '+(tooLong?'invalid':'')}><Icon name="search" size={23}/>
   <input id="company-search" ref={input} role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls="company-suggestions" aria-activedescendant={expanded&&active>=0&&suggestions[active]?'suggestion-'+active:undefined} value={query} onChange={e=>{changeQuery(e.target.value);setOpen(true)}} onFocus={()=>setOpen(true)} onBlur={()=>{setOpen(false);onCommit(query)}} onKeyDown={keyDown} placeholder="Company name, former name, or CIN" autoComplete="off" spellCheck={false} aria-invalid={tooLong} aria-describedby="search-help"/>
   {query&&<button className="clear-input" type="button" aria-label="Clear search" onClick={()=>{changeQuery('');setOpen(false);input.current?.focus()}}><Icon name="x"/></button>}
   <button className="search-submit" type="button" onClick={()=>{setOpen(false);onSubmit()}}>Search</button>
  </div>
  {expanded&&<div className="suggestion-popover"><div className="suggestion-label">Suggested companies <span>↑ ↓ to navigate · Enter to select</span></div><ul role="listbox" id="company-suggestions" aria-label="Suggested companies">{suggestions.map((r,i)=><li key={r.company.company_number} role="option" id={'suggestion-'+i} aria-selected={active===i} className={active===i?'active-option':''} onPointerDown={e=>e.preventDefault()} onClick={()=>select(r)}><span className="suggestion-icon"><Icon name="building" size={18}/></span><span className="suggestion-main"><strong>{r.company.name}</strong><small>{r.company.state} · {r.company.company_number}</small>{r.match?.field==='old_name'&&<small>Formerly {r.company.old_name}</small>}</span><Icon name="chevron" size={16}/></li>)}</ul><button type="button" className="all-results" onPointerDown={e=>e.preventDefault()} onClick={()=>{setOpen(false);onSubmit()}}>View all {results.length} results</button></div>}
 </div>
}
