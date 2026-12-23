export type Priority = 'low' | 'normal' | 'high' | 'urgent'
export type Status = 'new' | 'open' | 'waiting' | 'solved'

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

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, init)
  if (!response.ok) throw new RequestError(response.status)
  return response.json() as Promise<T>
}

export function postJson<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}
