import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {parseCompanies} from '../src/data.js'
import {createSearchEngine,normalize,MAX_QUERY_LENGTH} from '../src/search.js'

const companies=parseCompanies(fs.readFileSync(new URL('../public/companies.csv',import.meta.url),'utf8'))
const search=createSearchEngine(companies)
const first=companies[0]
test('all 600 original records and unique CINs',()=>{
 assert.equal(companies.length,600)
 assert.equal(new Set(companies.map(c=>c.company_number)).size,600)
})
test('empty or whitespace searches browse all records',()=>{
 assert.equal(search('').length,600)
 assert.equal(search('   ').length,600)
})
test('all 600 exact CINs return only their own record',()=>{
 for(const company of companies) {
  const result=search(company.company_number.toLowerCase())
  assert.equal(result.length,1,company.company_number)
  assert.equal(result[0].company.company_number,company.company_number)
 }
})
test('CIN accepts spacing, dashes, partial numbers and a typo',()=>{
 assert.equal(search('u63241-up 2023-ptc100000')[0].company.company_number,first.company_number)
 assert.ok(search('100000').some(r=>r.company===first))
 const typo=search('U63241UP2023PTC100001')
 assert.equal(typo[0].company,first)
 assert.equal(typo[0].match.kind,'fuzzy')
})
test('every full current name has a top tier exact match for its record',()=>{
 for(const company of companies) {
  const result=search(company.name)
  assert.ok(result.some(r=>r.company===company&&r.score===0),company.name)
 }
})
test('former names including abbreviations point to the current record',()=>{
 for(const company of companies.filter(c=>c.old_name)) assert.ok(search(company.old_name).some(r=>r.company===company),company.old_name)
 assert.equal(search('Everline Foods Pvt. Ltd.')[0].company.name,'Quillon Agro India Private Limited')
 assert.equal(search('Everlne Foods')[0].match.field,'old_name')
})
test('normalization ignores punctuation case and common legal suffix abbreviations',()=>{
 assert.equal(normalize('  CHANDIKA   Textiles Pvt. Ltd.  '),'chandika textiles private limited')
 assert.equal(search('CHANDIKA TEXTILES PVT. LTD.')[0].company.name,'Chandika Textiles Private Limited')
})
test('name typo and adjacent swap preserve closer near-twins first',()=>{
 for(const q of ['Chandika Txtiles','Chandkia Textiles']) {
  const result=search(q)
  assert.equal(result[0].company.name,'Chandika Textiles Private Limited')
  assert.ok(result.some(r=>r.company===first))
  assert.equal(result[0].match.kind,'fuzzy')
 }
})
test('near twins and repeated names remain separate, exact name first',()=>{
 const result=search('Chandika Textiles')
 assert.equal(result.length,5)
 assert.equal(result[0].company.name,'Chandika Textiles Private Limited')
 assert.equal(new Set(result.map(r=>r.company.company_number)).size,result.length)
 assert.ok(result.some(r=>r.company.name==='Chandika Textiles India Private Limited'))
})
test('filters combine with each other and with search',()=>{
 const expected=companies.filter(c=>c.state==='Rajasthan'&&c.status==='Active')
 assert.equal(search('','Rajasthan','Active').length,expected.length)
 const combined=search('Bluepeak','Rajasthan','Active')
 assert.ok(combined.length>0)
 assert.ok(combined.every(r=>r.company.state==='Rajasthan'&&r.company.status==='Active'))
 assert.equal(search(first.company_number,'Rajasthan','').length,0)
})
test('nonsense, punctuation-only and long inputs do not yield false matches',()=>{
 for(const q of ['zzzzzzzzzz','**!!!','a'.repeat(MAX_QUERY_LENGTH+1),'nonexistent spaceship']) assert.equal(search(q).length,0)
})
test('bad CSV is rejected instead of silently showing an empty directory',()=>{
 assert.throws(()=>parseCompanies('wrong,columns\nhello,world'))
})
test('initials and dotted initials find exact company acronyms',()=>{
 for(const query of ['CTPL','C.T.P.L.']){
  const r=search(query)
  assert.equal(r[0].company.name,'Chandika Textiles Private Limited')
  assert.equal(r[0].match.kind,'acronym')
  assert.ok(r.some(x=>x.company===first))
 }
})
test('missing spaces match both current and former names',()=>{
 const r=search('ChandikaTextiles')
 assert.equal(r[0].match.kind,'spacing')
 assert.equal(r[0].company.name,'Chandika Textiles Private Limited')
 assert.equal(search('EverlineFoods')[0].company.name,'Quillon Agro India Private Limited')
 assert.equal(search('KaveriyaTradingIndia')[0].company.name,'Kaveriya Trading India Private Limited')
})
test('phonetic fallback tolerates two related spelling edits without replacing exact matching',()=>{
 const r=search('Kavria Trading')
 assert.equal(r[0].company.name,'Kaveriya Trading Private Limited')
 assert.equal(r[0].match.kind,'phonetic')
 assert.equal(search('Kaveriya Trading')[0].match.kind,'exact')
 assert.equal(search('zzzzzzzz').length,0)
})
test('new matching strategies honor both filters',()=>{
 const r=search('CTPL','Uttar Pradesh','Strike Off')
 assert.equal(r.length,1)
 assert.equal(r[0].company,first)
})
