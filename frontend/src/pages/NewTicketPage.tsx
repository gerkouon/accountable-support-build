import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { postJson, request, type NewTicket, type Options, type Priority, type Ticket } from '../api'
import { PRIORITY_LABELS } from '../format'

export default function NewTicketPage() {
  const navigate = useNavigate()
  const [options, setOptions] = useState<Options>()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    request<Options>('/options').then(setOptions, () =>
      setError('Couldn’t load the form. Check that Support is running, then refresh.'),
    )
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '').trim()
    const ticket: NewTicket = {
      subject: text('subject'),
      contact_id: Number(text('contact')),
      priority: text('priority') as Priority,
      assignee_id: text('assignee') ? Number(text('assignee')) : null,
      message: text('message'),
    }
    if (!ticket.subject || !ticket.contact_id || !ticket.message) {
      setError('Add a customer, a subject and what the customer said.')
      return
    }
    setSaving(true)
    try {
      const added = await postJson<Ticket>('/tickets', ticket)
      navigate('/', { state: { added: added.number } })
    } catch {
      setError('Couldn’t add the ticket. Try again.')
      setSaving(false)
    }
  }

  return (
    <>
      <h1>New ticket</h1>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {options && (
        <form className="panel form" onSubmit={submit} noValidate>
          <label>
            Customer
            <select name="contact" defaultValue="">
              <option value="" disabled>
                Choose who got in touch
              </option>
              {options.organizations.map((organization) => (
                <optgroup key={organization.id} label={organization.name}>
                  {organization.contacts.map((contact) => (
                    <option key={contact.id} value={contact.id}>
                      {contact.name}, {organization.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label>
            Subject
            <input name="subject" />
          </label>
          <label>
            What the customer said
            <textarea name="message" rows={6} />
          </label>
          <div className="row">
            <label>
              Priority
              <select name="priority" defaultValue="normal">
                {options.priorities.map((priority) => (
                  <option key={priority} value={priority}>
                    {PRIORITY_LABELS[priority]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Assignee
              <select name="assignee" defaultValue="">
                <option value="">Unassigned</option>
                {options.team.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="row actions">
            <button type="submit" className="button" disabled={saving}>
              Add ticket
            </button>
            <Link to="/">Cancel</Link>
          </div>
        </form>
      )}
    </>
  )
}
