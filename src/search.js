import Fuse from 'fuse.js'

export const MAX_QUERY_LENGTH = 160
export function normalize(value) {
  return String(value ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/\bp\.?\s*v\.?\s*t\.?\b/g, 'private')
    .replace(/\bl\.?\s*t\.?\s*d\.?\b/g, 'limited')
    .replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ')
}
const coreName = name => name.replace(/\s+(?:private\s+limited|limited|llp)$/, '')
const compactName = name => name.replace(/\s+/g, '')
const initials = name => name.split(' ').map(word=>word[0]).join('')
// Conservative phonetic key for spelling variants such as Kaveria/Kaveriya.
// Only used as a fallback for longer words; edit distance limits collisions.
const phonetic = word => word.replace(/ph/g,'f').replace(/ck/g,'k').replace(/qu/g,'k')
  .replace(/c(?=[iey])/g,'s').replace(/c/g,'k').replace(/w/g,'v')
  .replace(/y(?=[aeiou])/g,'').replace(/[aeiou]/g,'').replace(/(.)\1+/g,'$1')
const compactNumber = value => String(value).toUpperCase().replace(/[\s-]/g, '')
const isNumber = value => /^[A-Z0-9]{4,}$/.test(value) && /\d{4}/.test(value)
const alphabetic = (a,b) => a.name.localeCompare(b.name,'en') || a.company_number.localeCompare(b.company_number)
const distance = (a,b) => {
  // Optimal-string-alignment distance: insertion, deletion, substitution, adjacent swap.
  const d = Array.from({length:a.length+1}, (_,i) => [i])
  for (let j=0;j<=b.length;j++) d[0][j]=j
  for (let i=1;i<=a.length;i++) for (let j=1;j<=b.length;j++) {
    d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1))
    if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]) d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)
  }
  return d[a.length][b.length]
}

export function createSearchEngine(companies) {
  const names = companies.flatMap(company => [
    { company, field: 'name', normalized: normalize(company.name) },
    ...(company.old_name ? [{ company, field: 'old_name', normalized: normalize(company.old_name) }] : [])
  ]).map(entry=>({...entry, core: coreName(entry.normalized)}))
  // Index individual words so every query word must match the same name, not
  // unrelated words split across current and former names.
  const words = [...new Set(names.flatMap(entry=>entry.normalized.split(' ')))]
  const fuse = new Fuse(words,{includeScore:true,threshold:0.42,ignoreLocation:true,minMatchCharLength:2})
  const sorted = [...companies].sort(alphabetic)
  const cache = new Map()
  function wordMatches(token) {
    if(cache.has(token)) return cache.get(token)
    const matches = new Map()
    for (const word of words) {
      if(word===token) matches.set(word,0)
      else if(token.length>=2 && word.startsWith(token)) matches.set(word,0.08)
    }
    if(token.length>=3) {
      for(const {item:word,score} of fuse.search(token)) {
        const edits=distance(token,word)
        if(edits <= (token.length>=8 ? 2 : 1)) {
          matches.set(word,Math.min(matches.get(word)??1,0.24+(score??0)*0.3))
        }
      }
      // Fuse's Bitap does not always return short adjacent transpositions.
      for(const word of words) if(Math.abs(word.length-token.length)<=1 && distance(token,word)===1) {
        matches.set(word,Math.min(matches.get(word)??1,0.27))
      }
    }
    if(token.length>=5 && phonetic(token).length>=3) {
      for(const word of words) if(word.length>=5 && phonetic(word)===phonetic(token) && Math.abs(word.length-token.length)<=2 && distance(token,word)<=2) {
        matches.set(word,Math.min(matches.get(word)??1,0.42))
      }
    }
    if(cache.size>=256) cache.clear()
    cache.set(token,matches)
    return matches
  }
  return function search(raw = '', state = '', status = '') {
    const query=String(raw).trim()
    const allowed = company => (!state||company.state===state)&&(!status||company.status===status)
    if(query.length>MAX_QUERY_LENGTH) return []
    if(!query) return sorted.filter(allowed).map(company=>({company,match:null,score:0}))
    const norm=normalize(query)
    if(!norm) return []
    const numbers=compactNumber(query)
    if(isNumber(numbers)) {
      const exact = companies.find(company => compactNumber(company.company_number) === numbers)
      if(exact) return allowed(exact) ? [{company:exact,match:{field:'company_number',kind:'exact'},score:0}] : []
      return companies.filter(allowed).flatMap(company=>{
        const id=compactNumber(company.company_number)
        const score=id===numbers?0:id.includes(numbers)?1:numbers.length>=15&&distance(id,numbers)===1?2:null
        return score===null?[]:[{company,match:{field:'company_number',kind:score===2?'fuzzy':score===1?'partial':'exact'},score}]
      }).sort((a,b)=>a.score-b.score||alphabetic(a.company,b.company))
    }
    const compact=compactName(norm)
    const acronymCandidate=compact.length>=2&&compact.length<=7&&/^[a-z]+$/.test(compact)
    const tokens=norm.split(' ')
    const tokenMatches=tokens.map(wordMatches)
    const best=new Map()
    for(const entry of names) {
      if(!allowed(entry.company)) continue
      const {normalized,core,field,company}=entry
      let score,kind
      if(normalized===norm){score=0;kind='exact'}
      else if(core===norm){score=1;kind='exact'}
      else if(compact.length>=5&&compactName(normalized)===compact){score=1.1;kind='spacing'}
      else if(compact.length>=5&&compactName(core)===compact){score=1.2;kind='spacing'}
      else if(acronymCandidate&&(initials(normalized)===compact||initials(core)===compact)){score=3.2;kind='acronym'}
      else if(normalized.startsWith(norm+' ')){score=2;kind='partial'}
      else if(normalized.includes(norm)){score=3;kind='partial'}
      else if(compact.length>=6&&compactName(core).startsWith(compact)){score=3.4;kind='spacing'}
      else {
        const nameWords=normalized.split(' ')
        const costs=tokenMatches.map(matches=>Math.min(...nameWords.map(word=>matches.get(word)??Infinity)))
        if(costs.some(cost=>!Number.isFinite(cost))) continue
        const fuzzy=costs.some(cost=>cost>=0.24)
        const phoneticMatch=costs.some(cost=>cost>=0.42)
        // Prefer a closer name length over near-twins with extra words.
        const queryCoreCount=coreName(norm).split(' ').length
        const extraWords=Math.abs(core.split(' ').length-queryCoreCount)
        score=(fuzzy?5:4)+costs.reduce((sum,cost)=>sum+cost,0)/costs.length+Math.min(extraWords,8)*0.035
        kind=phoneticMatch?'phonetic':fuzzy?'fuzzy':'partial'
      }
      // A former-name exact match should beat a current-name fuzzy match.
      if(field==='old_name') score+=0.15
      const previous=best.get(company.company_number)
      if(!previous||score<previous.score) best.set(company.company_number,{company,match:{field,kind},score})
    }
    return [...best.values()].sort((a,b)=>a.score-b.score||alphabetic(a.company,b.company))
  }
}
