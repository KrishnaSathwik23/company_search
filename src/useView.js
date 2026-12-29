import {useEffect,useRef,useState} from 'react'
import {parseView,viewSearch} from './navigation.js'
export function useView(){
 const [view,setView]=useState(()=>parseView(window.location.search))
 const latest=useRef(view),typing=useRef(false)
 useEffect(()=>{
  const restore=()=>{typing.current=false;latest.current=parseView(window.location.search);setView(latest.current)}
  window.addEventListener('popstate',restore)
  return()=>window.removeEventListener('popstate',restore)
 },[])
 function update(patch,mode='push'){
  const next={...latest.current,...patch}
  const url=window.location.pathname+viewSearch(next)+window.location.hash
  const current=window.location.pathname+window.location.search+window.location.hash
  if(url!==current){
   const replace=mode==='replace'||(mode==='typing'&&typing.current)
   window.history[replace?'replaceState':'pushState'](null,'',url)
  }
  typing.current=mode==='typing'
  latest.current=next;setView(next)
 }
 return {view,update,finishTyping:()=>{typing.current=false}}
}
