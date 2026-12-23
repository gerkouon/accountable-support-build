import { NavLink, Outlet, Route, Routes } from 'react-router'
import DashboardPage from './pages/DashboardPage'
import KnowledgePage from './pages/KnowledgePage'
import NewTicketPage from './pages/NewTicketPage'
import RatingPage from './pages/RatingPage'
import TicketsPage from './pages/TicketsPage'

const NAV = [
  { to: '/', label: 'Tickets' },
  { to: '/knowledge', label: 'Knowledge base' },
  { to: '/dashboard', label: 'Dashboard' },
]

function Layout() {
  return (
    <div className="app">
      <nav className="sidebar" aria-label="Main">
        <div className="logo">
          Accountable <span>Support</span>
        </div>
        {NAV.map(({ to, label }) => (
          <NavLink key={to} to={to} end={to === '/'}>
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
        <Route path="/knowledge" element={<KnowledgePage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="*" element={<h1>Page not found</h1>} />
      </Route>
    </Routes>
  )
}
