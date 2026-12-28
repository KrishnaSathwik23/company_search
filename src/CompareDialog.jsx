import React,{useEffect,useRef,useState} from 'react'

const fields=[
 ['Company number','company_number'],['Status','status'],['Former name','old_name'],
 ['Registered state','state'],['Incorporated','incorporated'],['Paid-up capital','paid_up_capital_inr']
]
export function CompareDialog({companies,onClose,formatDate,money}){
 const dialog=useRef(null)
 const [differences,setDifferences]=useState(false)
 useEffect(()=>{const node=dialog.current;node.showModal();return()=>{if(node.open)node.close()}},[])
 const shown=fields.filter(([,key])=>!differences||new Set(companies.map(c=>c[key])).size>1)
 const value=(c,key)=>key==='incorporated'?formatDate(c[key]):key==='paid_up_capital_inr'?money(c[key]):c[key]||'—'
 return <dialog ref={dialog} className="compare-dialog" onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget)onClose()}} aria-labelledby="compare-title">
  <div className="dialog-content">
   <div className="dialog-head"><div><h2 id="compare-title">Compare companies</h2><p>Review the registration details side by side.</p></div><button className="close-dialog" autoFocus onClick={onClose} aria-label="Close comparison">×</button></div>
   <label className="difference-toggle"><input type="checkbox" checked={differences} onChange={e=>setDifferences(e.target.checked)}/> Show differences only</label>
   <div className="comparison-scroll"><table className="comparison-table"><thead><tr><th scope="col">Company details</th>{companies.map(c=><th scope="col" key={c.company_number}>{c.name}</th>)}</tr></thead><tbody>{shown.map(([label,key])=>{const different=new Set(companies.map(c=>c[key])).size>1;return <tr key={key} className={different?'different':''}><th scope="row">{label}{different&&<span className="diff-marker">Differs</span>}</th>{companies.map(c=><td key={c.company_number}>{value(c,key)}</td>)}</tr>})}</tbody></table></div>
   <div className="dialog-footer"><span>Differences are highlighted. Verify the CIN before selecting a company.</span><button className="primary" onClick={onClose}>Done</button></div>
  </div>
 </dialog>
}
