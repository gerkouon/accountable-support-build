import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { request } from '../api'
import { STATUS_LABELS } from '../format'
import type { ArticleWithTickets } from '../knowledge/api'
import { formatDate, ticketCount } from '../knowledge/format'
import '../knowledge/knowledge.css'

export default function ArticlePage() {
  const { id } = useParams()
  const saved = (useLocation().state as { saved?: boolean } | null)?.saved
  const [article, setArticle] = useState<ArticleWithTickets>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    request<ArticleWithTickets>(`/articles/${id}`).then(setArticle, () => setFailed(true))
  }, [id])

  return (
    <>
      <p>
        <Link to="/knowledge">Back to the knowledge base</Link>
      </p>

      {failed && (
        <p className="notice error" role="alert">
          Couldn’t load this article. It may not exist.
        </p>
      )}

      {article && (
        <div className="article">
          {saved && (
            <p className="notice" role="status">
              Article saved.
            </p>
          )}
          <header className="page-header">
            <h1>{article.title}</h1>
            <Link className="button" to={`/knowledge/${article.id}/edit`}>
              Edit
            </Link>
          </header>
          <p className="count">
            <span className="tag">{article.category}</span> Updated {formatDate(article.updated_at)}
          </p>
          <div className="panel article-body">{article.body}</div>

          <h2>{ticketCount(article.tickets.length)}</h2>
          {article.tickets.length > 0 && (
            <div className="panel table-panel">
              <table>
                <tbody>
                  {article.tickets.map((ticket) => (
                    <tr key={ticket.number}>
                      <td className="mono">#{ticket.number}</td>
                      <td className="subject">
                        <Link to={`/tickets/${ticket.number}`}>{ticket.subject}</Link>
                      </td>
                      <td>{ticket.organization_name}</td>
                      <td>
                        <span className={`tag status-${ticket.status}`}>
                          {STATUS_LABELS[ticket.status]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </>
  )
}
