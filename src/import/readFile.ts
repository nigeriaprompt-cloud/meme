import type { Cell } from './parse'

const MAX_BYTES = 10 * 1024 * 1024

/** Reads the first sheet of a file. Errors carry a message that is safe to show. */
export async function readRows(file: File): Promise<Cell[][]> {
  const type = file.name.split('.').pop()?.toLowerCase()
  if (file.size === 0) throw new Error('This file is empty.')
  if (file.size > MAX_BYTES) throw new Error('This file is larger than 10 MB. Split it into smaller files.')
  if (type === 'xls') throw new Error('Old .xls files are not supported. Open it and save as .xlsx or CSV.')
  if (type === 'csv') {
    const { default: Papa } = await import('papaparse')
    return Papa.parse<string[]>(await file.text()).data
  }
  if (type === 'xlsx') {
    const { readSheet } = await import('read-excel-file/browser')
    try {
      return (await readSheet(file)) as Cell[][]
    } catch {
      throw new Error('This Excel file could not be read. It may be damaged or password protected.')
    }
  }
  throw new Error('Choose a .csv or .xlsx file.')
}
