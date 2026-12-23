import { Link } from 'react-router'
import type { Ticket } from './api'

/** A ticket's rating and comment, or the link to its satisfaction page. */
export default function Rating({ ticket }: { ticket: Ticket }) {
  const { rating_score: score, rating_comment: comment, rating_token: token } = ticket
  if (score !== null) {
    return (
      <>
        <span className="stars" role="img" aria-label={`Rated ${score} out of 5`}>
          {'★'.repeat(score)}
          <span>{'★'.repeat(5 - score)}</span>
        </span>
        {comment && <small>{comment}</small>}
      </>
    )
  }
  if (token) return <Link to={`/rate/${token}`}>Rating page</Link>
  return null
}
