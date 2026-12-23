import { NavLink, Outlet, Route, Routes, useLocation } from 'react-router'
import ArticleFormPage from './pages/ArticleFormPage'
import ArticlePage from './pages/ArticlePage'
import DashboardPage from './pages/DashboardPage'
import KnowledgePage from './pages/KnowledgePage'
import NewTicketPage from './pages/NewTicketPage'
import RatingPage from './pages/RatingPage'
import TicketPage from './pages/TicketPage'
import TicketsPage from './pages/TicketsPage'

const NAV = [
  { to: '/', label: 'Tickets' },
  { to: '/knowledge', label: 'Knowledge base' },
  { to: '/dashboard', label: 'Dashboard' },
]

function Layout() {
  // Ticket pages belong to Tickets, whose own address is just "/".
  const onTicket = useLocation().pathname.startsWith('/tickets/')
  return (
    <div className="app">
      <nav className="sidebar" aria-label="Main">
        <div className="logo">
          Accountable <span>Support</span>
        </div>
        {NAV.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              isActive || (to === '/' && onTicket) ? 'active' : ''
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <main>
        <Outlet />
      </main>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      {/* The customer's page, with no way into the team's screens. */}
      <Route path="/rate/:token" element={<RatingPage />} />
      {/* Pages inside this route have the sidebar. */}
      <Route element={<Layout />}>
        <Route path="/" element={<TicketsPage />} />
        <Route path="/tickets/new" element={<NewTicketPage />} />
        <Route path="/tickets/:number" element={<TicketPage />} />
        <Route path="/knowledge" element={<KnowledgePage />} />
        <Route path="/knowledge/new" element={<ArticleFormPage />} />
        <Route path="/knowledge/:id" element={<ArticlePage />} />
        <Route path="/knowledge/:id/edit" element={<ArticleFormPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="*" element={<h1>Page not found</h1>} />
      </Route>
    </Routes>
  )
}
