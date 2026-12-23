import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import App from '../App'
import type { Options, TicketDetail } from '../api'

const ticket: TicketDetail = {
  number: 1150,
  subject: 'Front desk printer is offline',
  priority: 'high',
  status: 'open',
  created_at: '2026-01-05T09:30:00Z',
  first_replied_at: null,
  solved_at: null,
  contact_id: 1,
  contact_name: 'Sam Carter',
  contact_email: 'sam@harborpine.example',
  contact_job_title: 'Owner',
  organization_id: 1,
  organization_name: 'Harbor & Pine',
  assignee_id: 2,
  assignee_name: 'Jordan Ellis',
  reply_sla: { due_at: '2026-01-05T13:30:00Z', met_at: '2026-01-05T10:00:00Z', state: 'met' },
  solve_sla: { due_at: '2026-01-06T09:30:00Z', met_at: null, state: 'breached' },
  breached: true,
  rating_score: null,
  rating_comment: null,
  rating_token: null,
  entries: [
    entry(1, 'customer', { body: 'The printer is offline.' }),
    entry(2, 'assignee', { new_value: 'Jordan Ellis' }),
    entry(3, 'note', { body: 'Check the cable.', author_name: 'Jordan Ellis' }),
    entry(4, 'status', { old_value: 'new', new_value: 'open' }),
  ],
}

function entry(
  id: number,
  kind: TicketDetail['entries'][number]['kind'],
  values: Partial<TicketDetail['entries'][number]>,
): TicketDetail['entries'][number] {
  return {
    id,
    kind,
    body: null,
    old_value: null,
    new_value: null,
    author_name: null,
    created_at: '2026-01-05T09:30:00Z',
    ...values,
  }
}

const options: Options = {
  organizations: [],
  team: [{ id: 2, name: 'Jordan Ellis' }],
  priorities: ['low', 'normal', 'high', 'urgent'],
  statuses: ['new', 'open', 'waiting', 'solved'],
}

let current = ticket
const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
  let body: unknown = url === '/api/options' ? options : current
  if (url.endsWith('/articles')) body = []
  return new Response(JSON.stringify(body))
})

beforeEach(() => {
  current = ticket
  fetchMock.mockClear()
  vi.stubGlobal('fetch', fetchMock)
})

function open() {
  render(
    <MemoryRouter initialEntries={['/tickets/1150']}>
      <App />
    </MemoryRouter>,
  )
  return userEvent.setup()
}

const sent = (method: string) => {
  const [url, init] = fetchMock.mock.calls.find(([, init]) => init?.method === method)!
  return [url, JSON.parse(String(init!.body))]
}

test('shows the conversation and changes in order', async () => {
  open()
  const items = await screen.findAllByRole('listitem')
  expect(items.map((item) => item.textContent)).toEqual([
    expect.stringContaining('The printer is offline.'),
    expect.stringContaining('Assigned to Jordan Ellis'),
    expect.stringContaining('Internal note, only the team sees this'),
    expect.stringContaining('Status changed from New to Open'),
  ])
})

test('adds a note and clears the box', async () => {
  const user = open()
  await user.click(await screen.findByRole('radio', { name: 'Internal note' }))
  await user.type(screen.getByRole('textbox', { name: 'Note for the team' }), 'Ordered a cable.')
  await user.click(screen.getByRole('button', { name: 'Add note' }))
  expect(sent('POST')).toEqual([
    '/api/tickets/1150/entries',
    { kind: 'note', body: 'Ordered a cable.' },
  ])
  expect(screen.getByRole('textbox')).toHaveValue('')
})

test('changes the status and assignee', async () => {
  const user = open()
  await user.selectOptions(await screen.findByLabelText('Status'), 'solved')
  expect(sent('PATCH')).toEqual(['/api/tickets/1150', { status: 'solved' }])
  fetchMock.mockClear()
  await user.selectOptions(screen.getByLabelText('Assignee'), '')
  expect(sent('PATCH')).toEqual(['/api/tickets/1150', { assignee_id: null }])
})

test('only takes the customer’s answer on an unassigned ticket', async () => {
  current = { ...ticket, assignee_id: null, assignee_name: null }
  open()
  expect(await screen.findByRole('radio', { name: 'Reply' })).toBeDisabled()
  expect(screen.getByRole('radio', { name: 'Customer’s answer' })).toBeChecked()
  expect(screen.getByRole('button', { name: 'Record answer' })).toBeDisabled()
})

test('shows where the ticket stands against its targets', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-06T11:30:00Z'))
  render(
    <MemoryRouter initialEntries={['/tickets/1150']}>
      <App />
    </MemoryRouter>,
  )
  expect(await screen.findByText('Met')).toHaveClass('sla-met')
  expect(screen.getByText('Breached by 2h')).toHaveClass('sla-breached')
  vi.restoreAllMocks()
})
