import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import TicketArticles from './TicketArticles'

const article = { id: 7, title: 'Unlocking a locked account' }

const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  let body: unknown = []
  if (url.startsWith('/api/articles?')) body = { articles: [article] }
  if (init?.method === 'PUT') body = [article]
  return new Response(JSON.stringify(body))
})

beforeEach(() => {
  fetchMock.mockClear()
  vi.stubGlobal('fetch', fetchMock)
})

test('searches for an article, links it and unlinks it', async () => {
  const user = userEvent.setup()
  render(
    <MemoryRouter>
      <TicketArticles number={1001} />
    </MemoryRouter>,
  )
  expect(await screen.findByText('No articles linked.')).toBeInTheDocument()

  await user.type(screen.getByLabelText('Find an article to link'), 'lock')
  await user.click(await screen.findByRole('button', { name: `Link ${article.title}` }))
  const linked = await screen.findByRole('list', { name: 'Linked articles' })
  expect(within(linked).getByRole('link', { name: article.title })).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: `Unlink ${article.title}` }))
  await waitFor(() => expect(screen.getByText('No articles linked.')).toBeInTheDocument())
  expect(fetchMock).toHaveBeenCalledWith('/api/tickets/1001/articles/7', { method: 'DELETE' })
})
