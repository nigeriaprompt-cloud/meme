/** Dates are stored as YYYY-MM-DD and always shown with the month's name. */
const format = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' })

/** "3 August 2026" */
export const formatDate = (date: string) => format(date, { day: 'numeric', month: 'long', year: 'numeric' })
/** "August 2026" */
export const formatMonth = (month: string) => format(`${month}-01`, { month: 'long', year: 'numeric' })
