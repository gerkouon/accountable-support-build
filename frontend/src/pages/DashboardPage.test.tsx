import { render, screen, within } from '@testing-library/react'
import DashboardPage, { formatHours, type Dashboard } from './DashboardPage'

const data: Dashboard = {
  totals: { open: 45, overdue: 9, median_reply_hours: 3.25, satisfaction: 4.1, ratings: 80 },
  weeks: [{ week: '2026-03-02', created: 12, solved: 7, satisfaction: 4.5, ratings: 6 }],
  priorities: [
    {
      priority: 'urgent',
      median_reply_hours: 0.75,
      median_solve_hours: 72,
      reply_target_hours: 1,
      solve_target_hours: 4,
      reply_breaches: 2,
      solve_breaches: 3,
    },
  ],
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(data))))
})

const rowsOf = (title: string) =>
  within(screen.getByRole('region', { name: title }))
    .getAllByRole('row', { hidden: true })
    .map((row) => row.textContent)

test('shows the totals and the figures behind each chart', async () => {
  render(<DashboardPage />)
  expect(await screen.findByText('Unsolved and past target')).toBeInTheDocument()
  expect(screen.getByText('4.1 / 5')).toBeInTheDocument()
  expect(rowsOf('Ticket volume by week')).toContain('2 Mar127')
  expect(rowsOf('Median time to first reply')).toContain('Urgent45 min1 h')
  expect(rowsOf('Median time to solve')).toContain('Urgent3 days4 h')
  expect(rowsOf('SLA breaches by priority')).toContain('Urgent23')
  expect(rowsOf('Satisfaction score over time')).toContain('2 Mar4.56')
})

test('says when the dashboard cannot be loaded', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })))
  render(<DashboardPage />)
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded')
})

test('writes durations in the unit that reads best', () => {
  expect([null, 0.5, 4, 36, 60].map(formatHours)).toEqual(['–', '30 min', '4 h', '36 h', '2.5 days'])
})
