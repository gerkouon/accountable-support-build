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
  rating_score: number | null
  rating_comment: string | null
  /** For the satisfaction page's link. Only solved tickets have one. */
  rating_token: string | null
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

/** What the customer sees on the satisfaction page. */
export interface RatingPageData {
  number: number
  subject: string
  contact_name: string
  solved: boolean
  score: number | null
  comment: string | null
}

export class RequestError extends Error {
  status: number

  constructor(status: number) {
    super(`Request failed (${status})`)
    this.status = status
  }
}

export type EntryKind = 'customer' | 'reply' | 'note' | 'status' | 'priority' | 'assignee'

export interface Entry {
  id: number
  kind: EntryKind
  body: string | null
  // For changes: status or priority codes, or the assignee's name. null = nobody.
  old_value: string | null
  new_value: string | null
  created_at: string
  author_name: string | null
}

export interface TicketDetail extends Ticket {
  contact_email: string
  contact_job_title: string
  entries: Entry[]
}

export interface TicketChanges {
  status?: Status
  priority?: Priority
  assignee_id?: number | null
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, init)
  if (!response.ok) throw new RequestError(response.status)
  return response.json() as Promise<T>
}

function sendJson<T>(method: string, path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function postJson<T>(path: string, body: unknown): Promise<T> {
  return sendJson<T>('POST', path, body)
}

export function patchJson<T>(path: string, body: unknown): Promise<T> {
  return sendJson<T>('PATCH', path, body)
}
