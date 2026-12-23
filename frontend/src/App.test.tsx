import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import App from './App'
import type { Options, Ticket } from './api'

const ticket: Ticket = {
  number: 1150,
  subject: 'Front desk printer is offline',
  priority: 'high',
  status: 'open',
  created_at: '2026-01-05T09:30:00Z',
  first_replied_at: null,
  solved_at: null,
  contact_id: 1,
  contact_name: 'Sam Carter',
  organization_id: 1,
  organization_name: 'Harbor & Pine',
  assignee_id: null,
  assignee_name: null,
  reply_sla: { due_at: '2026-01-05T13:30:00Z', met_at: null, state: 'breached' },
  solve_sla: { due_at: '2026-01-06T09:30:00Z', met_at: null, state: 'close' },
  breached: true,
  rating_score: null,
  rating_comment: null,
  rating_token: null,
}

const options: Options = {
  organizations: [{ id: 1, name: 'Harbor & Pine', contacts: [{ id: 1, name: 'Sam Carter' }] }],
  team: [{ id: 2, name: 'Jordan Ellis' }],
  priorities: ['low', 'normal', 'high', 'urgent'],
  statuses: ['new', 'open', 'waiting', 'solved'],
}

const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  let body: unknown = { tickets: [ticket], total: 1 }
  if (url === '/api/options') body = options
  if (init?.method === 'POST') body = { ...ticket, number: 1151 }
  return new Response(JSON.stringify(body))
})

beforeEach(() => {
  fetchMock.mockClear()
  vi.stubGlobal('fetch', fetchMock)
})

function open(path = '/') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
  return userEvent.setup()
}

const lastUrl = () => fetchMock.mock.calls.at(-1)![0]

test('lands on the ticket list', async () => {
  open()
  expect(await screen.findByText('Front desk printer is offline')).toBeInTheDocument()
  expect(screen.getByRole('cell', { name: 'Unassigned' })).toBeInTheDocument()
  expect(screen.getByText('Showing 1 of 1 tickets')).toBeInTheDocument()
})

test('shows the time left and flags a breach', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-06T07:00:00Z'))
  open()
  expect(await screen.findByText('Breached by 17h 30m')).toHaveClass('sla-breached')
  expect(screen.getByText('2h 30m left')).toHaveClass('sla-close')
  vi.restoreAllMocks()
})

test('puts each cell under its own column heading', async () => {
  open()
  await screen.findByText('Front desk printer is offline')
  const cells = screen.getAllByRole('row')[1].querySelectorAll('td')
  const headings = screen.getAllByRole('columnheader').map((heading) => heading.textContent)
  expect(cells).toHaveLength(headings.length)
  expect(cells[headings.indexOf('SLA targets')]).toHaveTextContent('Reply')
})

test('filters to breached tickets', async () => {
  const user = open()
  await user.selectOptions(await screen.findByLabelText('SLA'), 'breached')
  await waitFor(() => expect(lastUrl()).toBe('/api/tickets?sla=breached'))
})

test('sends the search, filters and sort to the API', async () => {
  const user = open()
  await user.selectOptions(await screen.findByLabelText('Status'), 'open')
  await user.type(screen.getByLabelText('Search'), 'printer')
  await user.click(screen.getByRole('button', { name: 'Priority' }))
  await waitFor(() =>
    expect(lastUrl()).toBe('/api/tickets?status=open&q=printer&sort=priority&order=desc'),
  )
  await user.click(screen.getByRole('button', { name: 'Priority' }))
  await waitFor(() => expect(lastUrl()).toContain('order=asc'))
})

test('adds a ticket and returns to the list', async () => {
  const user = open('/tickets/new')
  await user.selectOptions(await screen.findByLabelText('Customer'), '1')
  await user.type(screen.getByLabelText('Subject'), 'Till will not open')
  await user.type(screen.getByLabelText('What the customer said'), 'It is stuck.')
  await user.click(screen.getByRole('button', { name: 'Add ticket' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Ticket #1151 added.')
  const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
  expect(JSON.parse(String(post[1]!.body))).toEqual({
    subject: 'Till will not open',
    contact_id: 1,
    priority: 'normal',
    assignee_id: null,
    message: 'It is stuck.',
  })
})

test('asks for the missing details before adding', async () => {
  const user = open('/tickets/new')
  await user.click(await screen.findByRole('button', { name: 'Add ticket' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Add a customer')
  expect(fetchMock.mock.calls.every(([, init]) => init?.method !== 'POST')).toBe(true)
})
