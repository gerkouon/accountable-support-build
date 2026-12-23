import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import App from '../App'
import type { ArticleSummary } from './api'

const article: ArticleSummary = {
  id: 7,
  title: 'Unlocking a locked account',
  category: 'Accounts',
  body: 'Accounts lock after five failed sign-ins.',
  created_at: '2026-01-05T09:30:00Z',
  updated_at: '2026-01-05T09:30:00Z',
  ticket_count: 1,
}

const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  let body: unknown = { articles: [article], total: 1, categories: ['Accounts'] }
  if (url === '/api/articles/7') {
    const ticket = {
      number: 1042,
      subject: 'Account locked',
      status: 'solved',
      organization_name: 'Harbor & Pine',
    }
    body = { ...article, tickets: [ticket] }
  }
  if (init?.method) body = article
  return new Response(JSON.stringify(body))
})

beforeEach(() => {
  fetchMock.mockClear()
  vi.stubGlobal('fetch', fetchMock)
})

function open(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
  return userEvent.setup()
}

const sent = (method: string) => fetchMock.mock.calls.find(([, init]) => init?.method === method)

test('lists the articles and searches them', async () => {
  const user = open('/knowledge')
  expect(await screen.findByText('Unlocking a locked account')).toBeInTheDocument()
  await user.selectOptions(screen.getByLabelText('Category'), 'Accounts')
  await user.type(screen.getByLabelText('Search'), 'lock')
  await waitFor(() =>
    expect(fetchMock.mock.calls.at(-1)![0]).toBe('/api/articles?category=Accounts&q=lock'),
  )
})

test('shows an article with its linked tickets', async () => {
  open('/knowledge/7')
  expect(await screen.findByRole('cell', { name: 'Account locked' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '1 linked ticket' })).toBeInTheDocument()
})

test('writes a new article', async () => {
  const user = open('/knowledge/new')
  await user.click(screen.getByRole('button', { name: 'Save article' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Add a title')
  expect(sent('POST')).toBeUndefined()

  await user.type(screen.getByLabelText('Title'), ' Resetting a till ')
  await user.type(screen.getByRole('combobox', { name: 'Category' }), 'Payments')
  await user.type(screen.getByLabelText('Article'), 'Hold the power button.')
  await user.click(screen.getByRole('button', { name: 'Save article' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Article saved.')
  expect(JSON.parse(String(sent('POST')![1]!.body))).toEqual({
    title: 'Resetting a till',
    category: 'Payments',
    body: 'Hold the power button.',
  })
})

test('edits an article', async () => {
  const user = open('/knowledge/7/edit')
  const title = await screen.findByLabelText('Title')
  expect(title).toHaveValue('Unlocking a locked account')
  await user.type(title, ' today')
  await user.click(screen.getByRole('button', { name: 'Save article' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Article saved.')
  expect(sent('PUT')![0]).toBe('/api/articles/7')
})
