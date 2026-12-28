import Papa from 'papaparse'

export function parseCompanies(csv) {
  const parsed = Papa.parse(csv, { header: true, skipEmptyLines: 'greedy', transformHeader: h => h.trim() })
  const fields = ['company_number', 'name', 'old_name', 'state', 'incorporated', 'status', 'paid_up_capital_inr']
  if (parsed.errors.length || !fields.every(field => parsed.meta.fields?.includes(field))) {
    throw new Error('The company directory could not be read.')
  }
  const rows = parsed.data.map(row => Object.fromEntries(fields.map(field => [field, String(row[field] ?? '').trim()])))
  if (!rows.length || rows.some(row => !row.company_number || !row.name)) throw new Error('Company records are missing.')
  return rows
}
