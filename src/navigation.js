export const DEFAULT_VIEW={query:'',state:'',status:'',sort:'relevance',page:1,company:''}
export const SORTS=['relevance','name','newest','capital']
export function parseView(search=''){
 const p=new URLSearchParams(search)
 const page=Number(p.get('page')||1)
 return {
  query:p.get('q')||'',state:p.get('state')||'',status:p.get('status')||'',
  sort:SORTS.includes(p.get('sort'))?p.get('sort'):'relevance',
  page:Number.isSafeInteger(page)&&page>=1?page:1,company:p.get('company')||''
 }
}
export function viewSearch(view){
 const p=new URLSearchParams()
 if(view.query)p.set('q',view.query)
 if(view.state)p.set('state',view.state)
 if(view.status)p.set('status',view.status)
 if(view.sort!=='relevance'&&SORTS.includes(view.sort))p.set('sort',view.sort)
 if(view.page>1)p.set('page',String(view.page))
 if(view.company)p.set('company',view.company)
 const s=p.toString()
 return s?'?'+s:''
}
export function sanitizeView(view,states,statuses,maxPage){
 return {...view,state:states.includes(view.state)?view.state:'',status:statuses.includes(view.status)?view.status:'',page:Math.max(1,Math.min(view.page,maxPage))}
}
export function readList(storage,key){
 try{const value=JSON.parse(storage?.getItem(key)||'[]');return Array.isArray(value)?value.filter(x=>typeof x==='string'):[]}catch{return []}
}
export function writeList(storage,key,list){
 try{storage?.setItem(key,JSON.stringify(list))}catch{/* private mode or storage quota */}
}
export function addRecent(list,query){
 const text=query.trim()
 if(!text||text.length>160)return list
 return [text,...list.filter(q=>q.toLowerCase()!==text.toLowerCase())].slice(0,6)
}
export function selectionIds(list){return [...new Set(list.filter(x=>typeof x==='string'&&x.length>0))].slice(0,3)}
export function countBy(results,key){return results.reduce((counts,{company})=>{counts[company[key]]=(counts[company[key]]||0)+1;return counts},Object.create(null))}
