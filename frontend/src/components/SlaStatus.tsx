import type { SlaTarget } from '../api'
import { formatDateTime, formatDuration } from '../format'

/** Where a ticket stands against one target: time left, met, or breached. */
export default function SlaStatus({ target }: { target: SlaTarget }) {
  const { state, due_at, met_at } = target
  const left = Date.parse(due_at) - (met_at ? Date.parse(met_at) : Date.now())
  const text =
    state === 'met'
      ? 'Met'
      : state === 'breached'
        ? `Breached by ${formatDuration(left)}`
        : `${formatDuration(left)} left`
  return (
    <span className={`tag sla-${state}`} title={`Due ${formatDateTime(due_at)}`}>
      {text}
    </span>
  )
}
