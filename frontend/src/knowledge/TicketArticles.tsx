import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { request } from '../api'
import type { ArticleList, ArticleSummary } from './api'
import './knowledge.css'

/** The ticket page's panel: the linked articles, and a search to link another. */
export default function TicketArticles({ number }: { number: number }) {
  const [linked, setLinked] = useState<ArticleSummary[]>()
  const [search, setSearch] = useState('')
  const [found, setFound] = useState<ArticleSummary[]>()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const q = search.trim()

  useEffect(() => {
    request<ArticleSummary[]>(`/tickets/${number}/articles`).then(setLinked, () =>
      setError('Couldn’t load the linked articles.'),
    )
  }, [number])

  useEffect(() => {
    setFound(undefined)
    if (!q) return
    const controller = new AbortController()
    request<ArticleList>(`/articles?${new URLSearchParams({ q })}`, {
      signal: controller.signal,
    }).then(
      (list) => setFound(list.articles),
      () => {
        if (!controller.signal.aborted) setError('Couldn’t search the articles. Try again.')
      },
    )
    return () => controller.abort()
  }, [q])

  async function change(method: 'PUT' | 'DELETE', id: number) {
    setSaving(true)
    setError('')
    try {
      setLinked(
        await request<ArticleSummary[]>(`/tickets/${number}/articles/${id}`, { method }),
      )
      if (method === 'PUT') setSearch('')
    } catch {
      setError('Couldn’t save that. Try again.')
    } finally {
      setSaving(false)
    }
  }

  const choices = found?.filter((article) => !linked?.some((other) => other.id === article.id))

  function row(article: ArticleSummary, action: 'Link' | 'Unlink') {
    return (
      <li key={article.id}>
        <Link to={`/knowledge/${article.id}`}>{article.title}</Link>
        <button
          type="button"
          className="quiet"
          aria-label={`${action} ${article.title}`}
          disabled={saving}
          onClick={() => change(action === 'Link' ? 'PUT' : 'DELETE', article.id)}
        >
          {action}
        </button>
      </li>
    )
  }

  return (
    <section className="panel ticket-articles" aria-label="Articles">
      <h2>Articles</h2>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {linked &&
        (linked.length === 0 ? (
          <p className="muted">No articles linked.</p>
        ) : (
          <ul aria-label="Linked articles">{linked.map((article) => row(article, 'Unlink'))}</ul>
        ))}
      {linked && (
        <label>
          Find an article to link
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      )}
      {choices &&
        (choices.length === 0 ? (
          <p className="muted">No other articles match.</p>
        ) : (
          <ul aria-label="Search results">{choices.map((article) => row(article, 'Link'))}</ul>
        ))}
    </section>
  )
}
