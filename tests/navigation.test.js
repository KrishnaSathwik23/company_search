import test from 'node:test'
import assert from 'node:assert/strict'
import {DEFAULT_VIEW,parseView,viewSearch,sanitizeView,readList,writeList,addRecent,selectionIds,countBy} from '../src/navigation.js'

test('URL round-trip preserves query, filters, sort, page and company link',()=>{
 const view={query:'Chandika & Textiles',state:'Uttar Pradesh',status:'Strike Off',sort:'capital',page:2,company:'U63241UP2023PTC100000'}
 assert.deepEqual(parseView(viewSearch(view)),view)
 assert.equal(viewSearch(DEFAULT_VIEW),'')
 assert.equal(viewSearch({...DEFAULT_VIEW,company:view.company}),'?company=U63241UP2023PTC100000')
})
test('invalid sort and page use defaults; out-of-range page and unknown filters are sanitized',()=>{
 assert.equal(parseView('?sort=wrong&page=-9').sort,'relevance')
 assert.equal(parseView('?page=1.5').page,1)
 assert.equal(parseView('?page=Infinity').page,1)
 assert.deepEqual(sanitizeView(parseView('?state=unknown&status=Unknown&page=999'),['Delhi'],['Active'],12),{...DEFAULT_VIEW,page:12})
})
test('recent searches retain six unique nonblank case-insensitive queries',()=>{
 let history=['first','Second','third','fourth','fifth','sixth']
 history=addRecent(history,' SECOND ')
 assert.deepEqual(history,['SECOND','first','third','fourth','fifth','sixth'])
 history=addRecent(history,'new')
 assert.deepEqual(history,['new','SECOND','first','third','fourth','fifth'])
 assert.equal(addRecent(history,'   '),history)
})
test('comparison IDs are unique and limited to three',()=>{
 assert.deepEqual(selectionIds(['a','a','b','c','d','']),['a','b','c'])
})
test('local storage serializes lists and tolerates malformed or blocked values',()=>{
 const data=new Map();const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
 writeList(storage,'compare',['a','b'])
 assert.deepEqual(readList(storage,'compare'),['a','b'])
 data.set('compare','{broken')
 assert.deepEqual(readList(storage,'compare'),[])
 data.set('compare',JSON.stringify(['a',42,null]))
 assert.deepEqual(readList(storage,'compare'),['a'])
 assert.doesNotThrow(()=>writeList({setItem(){throw Error('blocked')}},'compare',['a']))
})
test('facet counts include separate same-name company records',()=>{
 const rows=[{company:{state:'Delhi',status:'Active'}},{company:{state:'Delhi',status:'Strike Off'}},{company:{state:'Kerala',status:'Active'}}]
 assert.equal(countBy(rows,'state').Delhi,2)
 assert.equal(countBy(rows,'status').Active,2)
 assert.equal(countBy(rows,'status')['Strike Off'],1)
})
