import { useEffect, useState } from 'react'
import { Eye } from 'lucide-react'
import { getResults } from '../api'
import { EmptyState, Notice, Spinner } from '../components/UI'
import Review from './Review'
import { celebrate, gradeFor, Sparkline, useCountUp } from '../components/Fx'

const R = 88
const C = 2 * Math.PI * R

function ScoreHero({ result, onReview }) {
  const pct = Math.round(result.percentage || 0)
  const shown = useCountUp(pct, 1100)

  useEffect(() => {
    if (pct >= 70 && result.result_id) celebrate(`result-${result.result_id}`)
  }, [pct, result.result_id])

  const verdict = pct >= 80 ? 'Outstanding work.'
    : pct >= 70 ? 'Well earned.'
      : pct >= 50 ? 'Solid effort.'
        : 'Review, reflect, retry.'

  return (
    <section className="score-hero spot">
      <div className="score-ring-wrap">
        <svg className="score-ring" viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r={R} className="ring-track" />
          <circle
            cx="100"
            cy="100"
            r={R}
            className="ring-bar"
            style={{ strokeDasharray: `${C}`, strokeDashoffset: `${C * (1 - shown / 100)}` }}
          />
        </svg>
        <div className="score-ring-center">
          <strong>{shown}%</strong>
          <small>{result.score}/{result.total}</small>
        </div>
      </div>
      <div className="score-copy">
        <p className="eyebrow-text">Latest attempt</p>
        <h2>{verdict}</h2>
        <div className="grade-row"><span className="grade-badge">{gradeFor(pct)}</span><span>Grade</span></div>
        {result.result_id && (
          <button type="button" className="btn btn-primary" onClick={onReview}><Eye size={15} /> Review answers</button>
        )}
      </div>
    </section>
  )
}

function CountStat({ label, value, suffix = '' }) {
  const n = useCountUp(value)
  return (
    <div className="perf-stat">
      <span>{label}</span>
      <strong>{n}{suffix}</strong>
    </div>
  )
}

export default function Results({ user, highlight, clearHighlight }) {
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reviewId, setReviewId] = useState(null)

  useEffect(() => {
    getResults(user.user_id)
      .then((d) => setResults(Array.isArray(d) ? d : []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [user.user_id])

  if (reviewId) {
    return <Review resultId={reviewId} user={user} onBack={() => setReviewId(null)} />
  }

  const latest = highlight?.result
  const chrono = [...results].reverse()
  const percents = chrono.map((r) => Math.round(r.percentage || 0))
  const average = percents.length ? Math.round(percents.reduce((a, b) => a + b, 0) / percents.length) : 0
  const best = percents.length ? Math.max(...percents) : 0

  return (
    <div className="page-enter">
      <header className="sh-hero">
        <p className="eyebrow-text">Performance</p>
        <h1>Your <span className="gradient-text">results</span></h1>
        <p className="sh-sub">Every attempt, scored instantly. Open any paper to see which answers passed, failed or were left blank.</p>
      </header>

      {latest && (
        <ScoreHero
          result={latest}
          onReview={() => {
            setReviewId(latest.result_id)
            clearHighlight?.()
          }}
        />
      )}

      <Notice>{error}</Notice>
      {loading ? <Spinner /> : results.length ? (
        <>
          <div className="perf-grid">
            <div className="perf-card">
              <h3>Score trend</h3>
              <Sparkline values={percents} />
            </div>
            <div className="perf-card">
              <h3>At a glance</h3>
              <div className="perf-stats">
                <CountStat label="Attempts" value={results.length} />
                <CountStat label="Average" value={average} suffix="%" />
                <CountStat label="Best" value={best} suffix="%" />
              </div>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Exam</th><th>Score</th><th>Result</th><th>Date</th><th></th></tr>
              </thead>
              <tbody>
                {results.map((r) => {
                  const p = Math.round(r.percentage || 0)
                  return (
                    <tr key={r.id}>
                      <td><strong>{r.exam_title}</strong></td>
                      <td>{r.score}/{r.total_questions}</td>
                      <td>
                        <span className={`score-pill ${p >= 70 ? 'good' : p >= 50 ? 'mid' : 'low'}`}>{p}%</span>
                        <div className="bar"><span className="bar-fill" style={{ width: `${p}%` }} /></div>
                      </td>
                      <td>{r.submitted_at ? new Date(r.submitted_at).toLocaleString() : '—'}</td>
                      <td>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setReviewId(r.id)}>
                          <Eye size={14} /> Review
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <EmptyState title="No attempts yet" text="Submit an exam to unlock scores, your trend line and answer review." />
      )}
    </div>
  )
}