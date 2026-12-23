import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import App from './App'
import type { RatingPageData, Ticket } from './api'
import Rating from './Rating'

const unrated: RatingPageData = {
  number: 1150,
  subject: 'Front desk printer is offline',
  contact_name: 'Sam Carter',
  solved: true,
  score: null,
  comment: null,
}

/** Serves the page, then the rating once it is posted. */
function serve(page: RatingPageData, status = 200) {
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
    const body = init?.method === 'POST' ? { ...page, ...JSON.parse(String(init.body)) } : page
    return new Response(JSON.stringify(body), { status })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function open() {
  render(
    <MemoryRouter initialEntries={['/rate/abc']}>
      <App />
    </MemoryRouter>,
  )
  return userEvent.setup()
}

test('takes a rating and a comment, without the team’s navigation', async () => {
  const fetchMock = serve(unrated)
  const user = open()
  await user.click(await screen.findByRole('radio', { name: /Good$/ , checked: false }))
  await user.type(screen.getByLabelText('Comment (optional)'), 'All sorted.')
  await user.click(screen.getByRole('button', { name: 'Send rating' }))
  expect(await screen.findByRole('status')).toHaveTextContent('You rated our answer 4 out of 5.')
  expect(screen.getByText('All sorted.')).toBeInTheDocument()
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  const [url, init] = fetchMock.mock.calls.at(-1)!
  expect(url).toBe('/api/rate/abc')
  expect(JSON.parse(String(init!.body))).toEqual({ score: 4, comment: 'All sorted.' })
})

test('asks for a score before sending', async () => {
  const fetchMock = serve(unrated)
  const user = open()
  await user.click(await screen.findByRole('button', { name: 'Send rating' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Choose a rating')
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

test('does not offer a rating before the ticket is solved', async () => {
  serve({ ...unrated, solved: false })
  open()
  expect(await screen.findByText(/isn’t solved yet/)).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

test('says when the link is wrong', async () => {
  serve(unrated, 404)
  open()
  expect(await screen.findByRole('alert')).toHaveTextContent('couldn’t find that rating page')
})

test('shows a rating and comment, or the link to the page', () => {
  const show = (changes: Partial<Ticket>) => {
    const ticket = { rating_score: null, rating_comment: null, rating_token: null, ...changes }
    return render(
      <MemoryRouter>
        <Rating ticket={ticket as Ticket} />
      </MemoryRouter>,
    )
  }
  show({ rating_score: 2, rating_comment: 'Slow.', rating_token: 'abc' })
  expect(screen.getByRole('img', { name: 'Rated 2 out of 5' })).toBeInTheDocument()
  expect(screen.getByText('Slow.')).toBeInTheDocument()
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
  show({ rating_token: 'def' })
  expect(screen.getByRole('link', { name: 'Rating page' })).toHaveAttribute('href', '/rate/def')
})

test.each([
  [{ rating_score: 5, rating_comment: 'Great.' }, 'Great.'],
  [{ rating_token: 'abc' }, 'Rating page'],
])('the ticket page shows the rating or the link', async (rating, text) => {
  const ticket = { number: 1150, subject: 'Printer', priority: 'high', status: 'solved' }
  const target = { due_at: '2026-01-05T13:30:00Z', met_at: null, state: 'ok' }
  const detail = {
    ...ticket,
    created_at: '2026-01-05T09:30:00Z',
    entries: [],
    assignee_id: null,
    reply_sla: target,
    solve_sla: target,
  }
  const options = { team: [], priorities: [], statuses: [], organizations: [] }
  vi.stubGlobal('fetch', async (url: string) => {
    const none = { rating_score: null, rating_comment: null, rating_token: null }
    let body: unknown = url === '/api/options' ? options : { ...detail, ...none, ...rating }
    if (url.endsWith('/articles')) body = []
    return new Response(JSON.stringify(body))
  })
  render(
    <MemoryRouter initialEntries={['/tickets/1150']}>
      <App />
    </MemoryRouter>,
  )
  expect(await screen.findByRole('heading', { name: 'Customer rating' })).toBeInTheDocument()
  expect(screen.getByText(text)).toBeInTheDocument()
})
