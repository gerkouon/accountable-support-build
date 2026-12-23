import { useEffect, useState, type ReactNode } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { request, type Priority } from '../api'
import { PRIORITY_LABELS } from '../format'
import './dashboard.css'

export interface Week {
  week: string
  created: number
  solved: number
  satisfaction: number | null
  ratings: number
}

export interface PriorityFigures {
  priority: Priority
  median_reply_hours: number | null
  median_solve_hours: number | null
  reply_target_hours: number
  solve_target_hours: number
  reply_breaches: number
  solve_breaches: number
}

export interface Dashboard {
  totals: {
    open: number
    overdue: number
    median_reply_hours: number | null
    satisfaction: number | null
    ratings: number
  }
  weeks: Week[]
  priorities: PriorityFigures[]
}

// Brand colours, checked to stay apart for colour-blind readers.
const BLUE = '#118ab2'
const CORAL = '#f78c6b'
const RASPBERRY = '#ef476f'

export function formatHours(hours: number | null): string {
  if (hours === null) return '–'
  if (hours < 1) return `${Math.round(hours * 60)} min`
  if (hours < 48) return `${Number(hours.toFixed(1))} h`
  return `${Number((hours / 24).toFixed(1))} days`
}

const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const formatWeek = (week: string) => shortDate.format(new Date(week))

const axis = { tickLine: false, stroke: '#c5d3d7', tick: { fill: '#4f6f7b', fontSize: 12 } }
const legend = (
  <Legend
    verticalAlign="top"
    align="right"
    height={28}
    iconType="circle"
    iconSize={9}
    formatter={(name: string) => <span className="legend-name">{name}</span>}
  />
)
const tooltipStyle = { contentStyle: { borderRadius: 8, border: 0, boxShadow: '0 4px 16px #073b4c26' } }

function ChartPanel(props: {
  title: string
  note: string
  wide?: boolean
  columns: string[]
  rows: (string | number)[][]
  children: ReactNode
}) {
  return (
    <section className={props.wide ? 'panel chart wide' : 'panel chart'} aria-label={props.title}>
      <h2>{props.title}</h2>
      <p className="count">{props.note}</p>
      <ResponsiveContainer width="100%" height={260} initialDimension={{ width: 520, height: 260 }}>
        {props.children}
      </ResponsiveContainer>
      <details>
        <summary>Show as table</summary>
        <table>
          <thead>
            <tr>
              {props.columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {props.rows.map((row) => (
              <tr key={row[0]}>
                {row.map((cell, i) => (
                  <td key={i}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}

function MedianChart(props: {
  title: string
  priorities: PriorityFigures[]
  value: 'median_reply_hours' | 'median_solve_hours'
  target: 'reply_target_hours' | 'solve_target_hours'
}) {
  const { title, priorities, value, target } = props
  const data = priorities.map((p) => ({
    name: PRIORITY_LABELS[p.priority],
    hours: p[value],
    target: p[target],
  }))
  return (
    <ChartPanel
      title={title}
      note="From when the ticket was created, in calendar hours"
      columns={['Priority', 'Median', 'Target']}
      rows={data.map((d) => [d.name, formatHours(d.hours), formatHours(d.target)])}
    >
      <BarChart data={data} layout="vertical" margin={{ right: 64 }}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="name" width={64} {...axis} />
        <Tooltip
          {...tooltipStyle}
          cursor={{ fill: '#f0f4f5' }}
          formatter={(hours, _name, item) => [
            `${formatHours(Number(hours))} (target ${formatHours(item.payload.target)})`,
            'Median',
          ]}
        />
        <Bar dataKey="hours" fill={BLUE} barSize={22} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          <LabelList
            dataKey="hours"
            position="right"
            fill="#073b4c"
            fontSize={12}
            formatter={(hours) => formatHours(Number(hours))}
          />
        </Bar>
      </BarChart>
    </ChartPanel>
  )
}

function Charts({ totals, weeks, priorities }: Dashboard) {
  const breaches = priorities.map((p) => ({
    name: PRIORITY_LABELS[p.priority],
    reply: p.reply_breaches,
    solve: p.solve_breaches,
  }))
  const tiles = [
    { label: 'Unsolved tickets', value: totals.open, tone: 'green' },
    { label: 'Unsolved and past target', value: totals.overdue, tone: 'coral' },
    { label: 'Median first reply', value: formatHours(totals.median_reply_hours), tone: 'marigold' },
    {
      label: `Satisfaction from ${totals.ratings} ratings`,
      value: totals.satisfaction === null ? '–' : `${totals.satisfaction.toFixed(1)} / 5`,
      tone: 'midnight',
    },
  ]
  return (
    <>
      <dl className="tiles">
        {tiles.map((tile) => (
          <div key={tile.label} className={`tile tile-${tile.tone}`}>
            <dt>{tile.label}</dt>
            <dd>{tile.value}</dd>
          </div>
        ))}
      </dl>
      <div className="charts">
        <ChartPanel
          wide
          title="Ticket volume by week"
          note="Weeks start on Monday. The latest week is still in progress."
          columns={['Week of', 'Created', 'Solved']}
          rows={weeks.map((w) => [formatWeek(w.week), w.created, w.solved])}
        >
          <LineChart data={weeks} margin={{ left: -20, right: 16 }}>
            <CartesianGrid vertical={false} stroke="#e3eaec" />
            <XAxis dataKey="week" tickFormatter={formatWeek} {...axis} />
            <YAxis allowDecimals={false} {...axis} axisLine={false} />
            <Tooltip {...tooltipStyle} labelFormatter={(week) => `Week of ${formatWeek(String(week))}`} />
            {legend}
            <Line name="Created" dataKey="created" stroke={BLUE} strokeWidth={2.5} isAnimationActive={false} />
            <Line name="Solved" dataKey="solved" stroke={CORAL} strokeWidth={2.5} isAnimationActive={false} />
          </LineChart>
        </ChartPanel>
        <MedianChart
          title="Median time to first reply"
          priorities={priorities}
          value="median_reply_hours"
          target="reply_target_hours"
        />
        <MedianChart
          title="Median time to solve"
          priorities={priorities}
          value="median_solve_hours"
          target="solve_target_hours"
        />
        <ChartPanel
          title="SLA breaches by priority"
          note="Targets met late or now overdue, across all tickets"
          columns={['Priority', 'First reply', 'Solve']}
          rows={breaches.map((b) => [b.name, b.reply, b.solve])}
        >
          <BarChart data={breaches} margin={{ left: -20 }} barGap={2}>
            <CartesianGrid vertical={false} stroke="#e3eaec" />
            <XAxis dataKey="name" {...axis} />
            <YAxis allowDecimals={false} {...axis} axisLine={false} />
            <Tooltip {...tooltipStyle} cursor={{ fill: '#f0f4f5' }} />
            {legend}
            <Bar name="First reply" dataKey="reply" fill={BLUE} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            <Bar name="Solve" dataKey="solve" fill={RASPBERRY} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ChartPanel>
        <ChartPanel
          title="Satisfaction score over time"
          note="Average rating out of 5, by the week it was given"
          columns={['Week of', 'Average', 'Ratings']}
          rows={weeks.map((w) => [formatWeek(w.week), w.satisfaction?.toFixed(1) ?? '–', w.ratings])}
        >
          <LineChart data={weeks} margin={{ left: -20, right: 16 }}>
            <CartesianGrid vertical={false} stroke="#e3eaec" />
            <XAxis dataKey="week" tickFormatter={formatWeek} {...axis} />
            <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} {...axis} axisLine={false} />
            <Tooltip {...tooltipStyle} labelFormatter={(week) => `Week of ${formatWeek(String(week))}`} />
            <Line
              name="Average rating"
              dataKey="satisfaction"
              stroke={BLUE}
              strokeWidth={2.5}
              connectNulls
              isAnimationActive={false}
            />
          </LineChart>
        </ChartPanel>
      </div>
    </>
  )
}

export default function DashboardPage() {
  const [data, setData] = useState<Dashboard>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    request<Dashboard>('/dashboard').then(setData, () => setFailed(true))
  }, [])

  return (
    <>
      <h1>Dashboard</h1>
      {failed && (
        <p className="notice error" role="alert">
          The dashboard could not be loaded. Refresh the page to try again.
        </p>
      )}
      {data && <Charts {...data} />}
    </>
  )
}
