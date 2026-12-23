import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import {
  patchJson,
  postJson,
  request,
  type Entry,
  type Options,
  type Priority,
  type Status,
  type TicketChanges,
  type TicketDetail,
} from '../api'
import SlaStatus from '../components/SlaStatus'
import { formatDateTime, PRIORITY_LABELS, STATUS_LABELS } from '../format'
import TicketArticles from '../knowledge/TicketArticles'
import Rating from '../Rating'

const WRITE = [
  { kind: 'reply', label: 'Reply', button: 'Add reply', field: 'Your reply to the customer' },
  { kind: 'note', label: 'Internal note', button: 'Add note', field: 'Note for the team' },
  {
    kind: 'customer',
    label: 'Customer’s answer',
    button: 'Record answer',
    field: 'What the customer said',
  },
] as const

type WriteKind = (typeof WRITE)[number]['kind']

// Time left moves on, so the ticket is fetched again this often.
const REFRESH_MS = 60_000

export default function TicketPage() {
  const { number } = useParams()
  // The key starts each ticket with a clean page.
  return <Ticket key={number} number={number!} />
}

function Ticket({ number }: { number: string }) {
  // The list's search, filters and sort, so going back keeps them.
  const list = (useLocation().state as { list?: string } | null)?.list ?? ''
  const [ticket, setTicket] = useState<TicketDetail>()
  const [options, setOptions] = useState<Options>()
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  // Counts saves, so a refresh that started before one can't undo it.
  const saves = useRef(0)

  useEffect(() => {
    const timer = setInterval(() => {
      const before = saves.current
      request<TicketDetail>(`/tickets/${number}`).then(
        (fresh) => {
          if (saves.current === before) setTicket(fresh)
        },
        () => {}, // The ticket on screen stays until the next try.
      )
    }, REFRESH_MS)
    return () => clearInterval(timer)
  }, [number])

  useEffect(() => {
    const failed = (error: Error) =>
      setLoadError(
        error.message.includes('404')
          ? `There is no ticket #${number}.`
          : 'Couldn’t load the ticket. Check that Support is running, then refresh.',
      )
    request<TicketDetail>(`/tickets/${number}`).then(setTicket, failed)
    request<Options>('/options').then(setOptions, failed)
  }, [number])

  // Sends a change and shows the ticket as saved. Returns whether it worked.
  async function save(send: () => Promise<TicketDetail>) {
    setSaving(true)
    setSaveError('')
    saves.current += 1
    try {
      const saved = await send()
      saves.current += 1
      setTicket(saved)
      return true
    } catch {
      setSaveError('Couldn’t save that. Try again.')
      return false
    } finally {
      setSaving(false)
    }
  }

  const back = (
    <Link className="back" to={`/${list}`}>
      ← Tickets
    </Link>
  )

  if (loadError || !ticket || !options) {
    return (
      <>
        {back}
        {loadError && (
          <p className="notice error" role="alert">
            {loadError}
          </p>
        )}
      </>
    )
  }

  const change = (changes: TicketChanges) =>
    save(() => patchJson<TicketDetail>(`/tickets/${number}`, changes))

  return (
    <>
      {back}
      <h1>
        <span className="mono number">#{ticket.number}</span> {ticket.subject}
      </h1>

      <div className="ticket">
        <section aria-label="Conversation">
          <ol className="conversation">
            {ticket.entries.map((entry) => (
              <ConversationEntry key={entry.id} entry={entry} customer={ticket.contact_name} />
            ))}
          </ol>
          {saveError && (
            <p className="notice error" role="alert">
              {saveError}
            </p>
          )}
          <Composer
            assigned={ticket.assignee_id !== null}
            saving={saving}
            add={(kind, body) =>
              save(() => postJson<TicketDetail>(`/tickets/${number}/entries`, { kind, body }))
            }
          />
        </section>

        {/* Later features add their panels to this column. */}
        <aside>
          <div className="panel details">
            <label>
              Status
              <select
                value={ticket.status}
                disabled={saving}
                onChange={(e) => change({ status: e.target.value as Status })}
              >
                {options.statuses.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Priority
              <select
                value={ticket.priority}
                disabled={saving}
                onChange={(e) => change({ priority: e.target.value as Priority })}
              >
                {options.priorities.map((priority) => (
                  <option key={priority} value={priority}>
                    {PRIORITY_LABELS[priority]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Assignee
              <select
                value={ticket.assignee_id ?? ''}
                disabled={saving}
                onChange={(e) =>
                  change({ assignee_id: e.target.value ? Number(e.target.value) : null })
                }
              >
                <option value="">Unassigned</option>
                {options.team.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="panel">
            <h2>SLA targets</h2>
            <dl>
              <dt>First reply</dt>
              <dd>
                <SlaStatus target={ticket.reply_sla} />
              </dd>
              <dt>Solve</dt>
              <dd>
                <SlaStatus target={ticket.solve_sla} />
              </dd>
            </dl>
          </div>

          <div className="panel">
            <h2>Customer</h2>
            <p>
              <strong>{ticket.contact_name}</strong>
              <br />
              {ticket.contact_job_title}, {ticket.organization_name}
              <br />
              <span className="muted">{ticket.contact_email}</span>
            </p>
          </div>

          <div className="panel">
            <h2>Dates</h2>
            <dl>
              <dt>Created</dt>
              <dd className="mono">{formatDateTime(ticket.created_at)}</dd>
              <dt>First answered</dt>
              <dd className="mono">
                {ticket.first_replied_at ? formatDateTime(ticket.first_replied_at) : 'Not yet'}
              </dd>
              <dt>Solved</dt>
              <dd className="mono">
                {ticket.solved_at ? formatDateTime(ticket.solved_at) : 'Not yet'}
              </dd>
            </dl>
          </div>

          {(ticket.rating_score !== null || ticket.rating_token) && (
            <div className="panel rating-panel">
              <h2>Customer rating</h2>
              <Rating ticket={ticket} />
            </div>
          )}

          <TicketArticles number={ticket.number} />
        </aside>
      </div>
    </>
  )
}

function describeChange({ kind, old_value, new_value }: Entry): string {
  if (kind === 'status') {
    return `Status changed from ${STATUS_LABELS[old_value as Status]} to ${STATUS_LABELS[new_value as Status]}`
  }
  if (kind === 'priority') {
    return `Priority changed from ${PRIORITY_LABELS[old_value as Priority]} to ${PRIORITY_LABELS[new_value as Priority]}`
  }
  if (!new_value) return `Unassigned from ${old_value}`
  return old_value ? `Reassigned from ${old_value} to ${new_value}` : `Assigned to ${new_value}`
}

function ConversationEntry({ entry, customer }: { entry: Entry; customer: string }) {
  const time = (
    <time className="mono" dateTime={entry.created_at}>
      {formatDateTime(entry.created_at)}
    </time>
  )
  if (entry.body === null) {
    return (
      <li className="change">
        <span>{describeChange(entry)}</span> {time}
      </li>
    )
  }
  return (
    <li className={`message message-${entry.kind}`}>
      <header>
        <strong>{entry.kind === 'customer' ? customer : entry.author_name}</strong>
        <span>
          {entry.kind === 'customer' && 'Customer'}
          {entry.kind === 'reply' && 'Reply to customer'}
          {entry.kind === 'note' && 'Internal note, only the team sees this'}
        </span>
        {time}
      </header>
      <p>{entry.body}</p>
    </li>
  )
}

function Composer({
  assigned,
  saving,
  add,
}: {
  assigned: boolean
  saving: boolean
  add: (kind: WriteKind, body: string) => Promise<boolean>
}) {
  const [chosen, setChosen] = useState<WriteKind>('reply')
  const [body, setBody] = useState('')
  // Without an assignee there is nobody to write a reply or note as.
  const kind = assigned ? chosen : 'customer'
  const current = WRITE.find((option) => option.kind === kind)!

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (await add(kind, body.trim())) setBody('')
  }

  return (
    <form className={`panel composer composer-${kind}`} onSubmit={submit}>
      <fieldset>
        <legend className="visually-hidden">What to add</legend>
        {WRITE.map((option) => (
          <label key={option.kind}>
            <input
              type="radio"
              name="kind"
              checked={kind === option.kind}
              disabled={!assigned && option.kind !== 'customer'}
              onChange={() => setChosen(option.kind)}
            />
            {option.label}
          </label>
        ))}
      </fieldset>
      {!assigned && <p className="muted">Choose an assignee to reply or add a note.</p>}
      <textarea
        aria-label={current.field}
        placeholder={current.field}
        rows={5}
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      <div>
        <button type="submit" className="button" disabled={saving || !body.trim()}>
          {current.button}
        </button>
      </div>
    </form>
  )
}
