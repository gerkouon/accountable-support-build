import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { request } from '../api'
import { formatDate, ticketCount } from '../knowledge/format'
import type { ArticleList } from '../knowledge/api'
import '../knowledge/knowledge.css'

export default function KnowledgePage() {
  // The search lives in the address, so a refresh keeps it.
  const [params, setParams] = useSearchParams()
  const [list, setList] = useState<ArticleList>()
  const [failed, setFailed] = useState(false)
  const query = params.toString()

  useEffect(() => {
    const controller = new AbortController()
    request<ArticleList>(`/articles?${query}`, { signal: controller.signal }).then(
      (result) => {
        setList(result)
        setFailed(false)
      },
      () => {
        if (!controller.signal.aborted) setFailed(true)
      },
    )
    return () => controller.abort()
  }, [query])

  function change(name: string, value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(name, value)
        else next.delete(name)
        return next
      },
      { replace: true },
    )
  }

  return (
    <>
      <header className="page-header">
        <h1>Knowledge base</h1>
        <Link className="button" to="/knowledge/new">
          New article
        </Link>
      </header>

      <div className="panel filters">
        <label className="search">
          Search
          <input
            type="search"
            placeholder="Title, category or words in the article"
            value={params.get('q') ?? ''}
            onChange={(e) => change('q', e.target.value)}
          />
        </label>
        <label>
          Category
          <select
            value={params.get('category') ?? ''}
            onChange={(e) => change('category', e.target.value)}
          >
            <option value="">All</option>
            {list?.categories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </label>
      </div>

      {failed && (
        <p className="notice error" role="alert">
          Couldn’t load articles. Check that Support is running, then refresh.
        </p>
      )}

      {list && (
        <>
          <p className="count">
            Showing {list.articles.length} of {list.total} articles
          </p>
          {list.articles.length === 0 ? (
            <p className="panel empty">No articles match.</p>
          ) : (
            <ul className="articles">
              {list.articles.map((article) => (
                <li key={article.id}>
                  <Link className="panel" to={`/knowledge/${article.id}`}>
                    <span className="tag">{article.category}</span>
                    <h2>{article.title}</h2>
                    <p>{article.body}</p>
                    <small>
                      {ticketCount(article.ticket_count)} · Updated {formatDate(article.updated_at)}
                    </small>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  )
}
