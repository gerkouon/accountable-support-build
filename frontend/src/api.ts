export type Priority = 'low' | 'normal' | 'high' | 'urgent'
export type Status = 'new' | 'open' | 'waiting' | 'solved'

export interface SlaTarget {
  due_at: string
  met_at: string | null
  state: 'ok' | 'close' | 'met' | 'breached'
}

export interface Ticket {
  number: number
  subject: string
  priority: Priority
  status: Status
  created_at: string
  first_replied_at: string | null
  solved_at: string | null
  contact_id: number
  contact_name: string
  organization_id: number
  organization_name: string
  assignee_id: number | null
  assignee_name: string | null
  reply_sla: SlaTarget
  solve_sla: SlaTarget
  breached: boolean
}

export interface Named {
  id: number
  name: string
}

export interface Options {
  organizations: (Named & { contacts: Named[] })[]
  team: Named[]
  priorities: Priority[]
  statuses: Status[]
}

export interface TicketList {
  tickets: Ticket[]
  total: number
}

export interface NewTicket {
  subject: string
  contact_id: number
  priority: Priority
  assignee_id: number | null
  message: string
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, init)
  if (!response.ok) throw new Error(`Request failed (${response.status})`)
  return response.json() as Promise<T>
}

export function postJson<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}
