import { useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { postJson, request, RequestError, type RatingPageData } from '../api'

const SCORES = [
  { score: 1, label: 'Very poor' },
  { score: 2, label: 'Poor' },
  { score: 3, label: 'Okay' },
  { score: 4, label: 'Good' },
  { score: 5, label: 'Very good' },
]

export default function RatingPage() {
  const { token = '' } = useParams()
  const url = `/rate/${encodeURIComponent(token)}`
  const [page, setPage] = useState<RatingPageData>()
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    request<RatingPageData>(url).then(setPage, (reason) =>
      setLoadError(
        reason instanceof RequestError && reason.status === 404
          ? 'We couldn’t find that rating page. Check the link and try again.'
          : 'We couldn’t load this page. Please refresh.',
      ),
    )
  }, [url])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const score = Number(form.get('score'))
    if (!score) {
      setError('Choose a rating from 1 to 5.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const comment = String(form.get('comment') ?? '')
      setPage(await postJson<RatingPageData>(url, { score, comment }))
    } catch (reason) {
      // Rated or reopened since the page loaded: show where the ticket is now.
      if (reason instanceof RequestError && reason.status === 409) {
        request<RatingPageData>(url).then(setPage, () => undefined)
      } else {
        setError('We couldn’t send your rating. Please try again.')
      }
      setSaving(false)
    }
  }

  return (
    <main className="rating-page">
      <div className="logo">
        Accountable <span>Support</span>
      </div>
      {loadError && (
        <p className="panel" role="alert">
          {loadError}
        </p>
      )}
      {page && (
        <div className="panel rating-card">
          <p className="ticket-ref">
            <span className="mono">#{page.number}</span> {page.subject}
          </p>
          {page.score !== null ? (
            <div role="status">
              <h1>Thank you, {page.contact_name}</h1>
              <p>
                You rated our answer <strong>{page.score} out of 5</strong>.
              </p>
              {page.comment && <blockquote>{page.comment}</blockquote>}
            </div>
          ) : !page.solved ? (
            <p>This ticket isn’t solved yet. You can rate our answer once it is.</p>
          ) : (
            <form className="form" onSubmit={submit} noValidate>
              <h1>How did we do, {page.contact_name}?</h1>
              <fieldset>
                <legend>Rate our answer from 1 to 5</legend>
                {SCORES.map(({ score, label }) => (
                  <label key={score}>
                    <input type="radio" name="score" value={score} />
                    <span className="mono">{score}</span>
                    {label}
                  </label>
                ))}
              </fieldset>
              <label>
                Comment (optional)
                <textarea name="comment" rows={4} maxLength={2000} />
              </label>
              {error && (
                <p className="notice error" role="alert">
                  {error}
                </p>
              )}
              <button type="submit" className="button" disabled={saving}>
                Send rating
              </button>
            </form>
          )}
        </div>
      )}
    </main>
  )
}
