import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { request, type Options, type TicketList } from '../api'
import SlaStatus from '../components/SlaStatus'
import Rating from '../Rating'
import { formatDateTime, PRIORITY_LABELS, STATUS_LABELS } from '../format'

const COLUMNS = [
  { key: 'number', label: 'Number' },
  { key: 'subject', label: 'Subject' },
  { key: 'customer', label: 'Customer' },
  { key: 'priority', label: 'Priority' },
  { key: 'status', label: 'Status' },
  { key: 'assignee', label: 'Assignee' },
  { key: 'created', label: 'Created' },
  { key: 'rating', label: 'Rating' },
]

// Both targets share one column, after the sortable ones.
const TARGETS = [
  { key: 'reply_sla', label: 'Reply' },
  { key: 'solve_sla', label: 'Solve' },
] as const

// Time left moves on, so the list is fetched again this often.
const REFRESH_MS = 60_000

// Columns where the first click shows the largest or newest first.
const DESCENDING_FIRST = ['number', 'priority', 'created', 'rating']

const FILTERS = ['q', 'status', 'priority', 'organization', 'assignee', 'sla']

export default function TicketsPage() {
  // Search, filters and sort live in the address, so a refresh keeps them.
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const added = (location.state as { added?: number } | null)?.added
  const [options, setOptions] = useState<Options>()
  const [list, setList] = useState<TicketList>()
  const [failed, setFailed] = useState(false)

  const sort = params.get('sort') ?? 'created'
  const order = params.get('order') ?? 'desc'
  const query = params.toString()
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setTick((count) => count + 1), REFRESH_MS)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    request<Options>('/options').then(setOptions, () => setFailed(true))
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    request<TicketList>(`/tickets?${query}`, { signal: controller.signal }).then(
      (result) => {
        setList(result)
        setFailed(false)
      },
      () => {
        if (!controller.signal.aborted) setFailed(true)
      },
    )
    return () => controller.abort()
  }, [query, tick])

  function change(values: Record<string, string>) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(values)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace: true },
    )
  }

  function sortBy(column: string) {
    const first = DESCENDING_FIRST.includes(column) ? 'desc' : 'asc'
    const flipped = order === 'asc' ? 'desc' : 'asc'
    change({ sort: column, order: column === sort ? flipped : first })
  }

  function filter(name: string, label: string, choices: [string, string][]) {
    return (
      <label>
        {label}
        <select value={params.get(name) ?? ''} onChange={(e) => change({ [name]: e.target.value })}>
          <option value="">All</option>
          {choices.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </label>
    )
  }

  const filtered = FILTERS.some((name) => params.has(name))

  return (
    <>
      <header className="page-header">
        <h1>Tickets</h1>
        <Link className="button" to="/tickets/new">
          New ticket
        </Link>
      </header>

      {added && (
        <p className="notice" role="status">
          Ticket #{added} added.
        </p>
      )}

      <div className="panel filters">
        <label className="search">
          Search
          <input
            type="search"
            placeholder="Subject or customer"
            value={params.get('q') ?? ''}
            onChange={(e) => change({ q: e.target.value })}
          />
        </label>
        {options && (
          <>
            {filter('status', 'Status', options.statuses.map((s) => [s, STATUS_LABELS[s]]))}
            {filter('priority', 'Priority', options.priorities.map((p) => [p, PRIORITY_LABELS[p]]))}
            {filter(
              'organization',
              'Customer',
              options.organizations.map((o) => [String(o.id), o.name]),
            )}
            {filter('assignee', 'Assignee', [
              ['none', 'Unassigned'],
              ...options.team.map((m): [string, string] => [String(m.id), m.name]),
            ])}
            {filter('sla', 'SLA', [['breached', 'Breached']])}
          </>
        )}
        {filtered && (
          <button
            type="button"
            className="quiet"
            onClick={() => change(Object.fromEntries(FILTERS.map((name) => [name, ''])))}
          >
            Clear filters
          </button>
        )}
      </div>

      {failed && (
        <p className="notice error" role="alert">
          Couldn’t load tickets. Check that Support is running, then refresh.
        </p>
      )}

      {list && (
        <>
          <p className="count">
            Showing {list.tickets.length} of {list.total} tickets
          </p>
          <div className="panel table-panel">
            <table>
              <thead>
                <tr>
                  {COLUMNS.map(({ key, label }) => (
                    <th
                      key={key}
                      aria-sort={
                        key !== sort ? undefined : order === 'asc' ? 'ascending' : 'descending'
                      }
                    >
                      <button type="button" onClick={() => sortBy(key)}>
                        {label}
                        <span aria-hidden="true">
                          {key !== sort ? '' : order === 'asc' ? ' ↑' : ' ↓'}
                        </span>
                      </button>
                    </th>
                  ))}
                  <th className="targets">SLA targets</th>
                </tr>
              </thead>
              <tbody>
                {list.tickets.map((ticket) => (
                  <tr key={ticket.number}>
                    <td className="mono">#{ticket.number}</td>
                    <td className="subject">
                      <Link to={`/tickets/${ticket.number}`} state={{ list: location.search }}>
                        {ticket.subject}
                      </Link>
                    </td>
                    <td>
                      {ticket.organization_name}
                      <small>{ticket.contact_name}</small>
                    </td>
                    <td>
                      <span className={`tag priority-${ticket.priority}`}>
                        {PRIORITY_LABELS[ticket.priority]}
                      </span>
                    </td>
                    <td>
                      <span className={`tag status-${ticket.status}`}>
                        {STATUS_LABELS[ticket.status]}
                      </span>
                    </td>
                    <td>{ticket.assignee_name ?? <span className="muted">Unassigned</span>}</td>
                    <td className="mono created">{formatDateTime(ticket.created_at)}</td>
                    <td className="rating">
                      <Rating ticket={ticket} />
                    </td>
                    <td className="targets">
                      {TARGETS.map(({ key, label }) => (
                        <div key={key}>
                          <span>{label}</span>
                          <SlaStatus target={ticket[key]} />
                        </div>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {list.tickets.length === 0 && <p className="empty">No tickets match.</p>}
          </div>
        </>
      )}
    </>
  )
}
