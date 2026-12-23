const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export function formatDate(iso: string): string {
  return date.format(new Date(iso))
}

export function ticketCount(count: number): string {
  return `${count} linked ${count === 1 ? 'ticket' : 'tickets'}`
}
