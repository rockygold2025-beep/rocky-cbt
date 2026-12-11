import { useEffect, useState } from 'react'
import { ArrowLeft, CheckCircle2, XCircle, MinusCircle } from 'lucide-react'
import { getResultDetail } from '../api'
import { Notice, Spinner } from '../components/UI'

const OPT = ['A', 'B', 'C', 'D']
const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'correct', label: 'Passed' },
  { id: 'wrong', label: 'Failed' },
  { id: 'unanswered', label: 'Blank' },
]

export default function Review({ resultId, user, onBack }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    getResultDetail(resultId, user.user_id)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [resultId, user.user_id])

  if (loading) return <Spinner label="Loading review…" />
  if (error) {
    return (
      <div>
        <Notice>{error}</Notice>
        <button className="btn btn-outline" onClick={onBack}>Back</button>
      </div>
    )
  }
  if (!data) return null

  const counts = {
    all: (data.answers || []).length,
    correct: data.passed_count,
    wrong: data.failed_count,
    unanswered: data.unanswered_count,
  }
  const numbered = (data.answers || []).map((a, i) => ({ ...a, _n: i + 1 }))
  const visible = filter === 'all' ? numbered : numbered.filter((a) => a.status === filter)

  return (
    <div className="page-enter review-page">
      <button type="button" className="back-button" onClick={onBack}><ArrowLeft size={16} /> Back</button>
      <header className="sh-hero">
        <p className="eyebrow-text">Answer review</p>
        <h1>{data.exam_title}</h1>
        <p className="sh-sub">
          {data.username ? `${data.username} · ` : ''}
          {data.score}/{data.total_questions} · {data.percentage}%
        </p>
      </header>

      <div className="review-summary-bar">
        <div className="rs-item correct"><CheckCircle2 size={16} /><span>Passed</span><strong>{data.passed_count}</strong></div>
        <div className="rs-item wrong"><XCircle size={16} /><span>Failed</span><strong>{data.failed_count}</strong></div>
        <div className="rs-item open"><MinusCircle size={16} /><span>Blank</span><strong>{data.unanswered_count}</strong></div>
      </div>

      <div className="filter-tabs" role="tablist">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            className={`ft ${filter === f.id ? 'on' : ''}`}
            onClick={() => setFilter(f.id)}
          >
            {f.label} · {counts[f.id]}
          </button>
        ))}
      </div>

      <div className="review-list">
        {visible.map((a) => (
          <article key={a._n} className={`review-card status-${a.status}`}>
            <div className="review-card-top">
              <span className="review-qnum">Q{a._n}</span>
              <span className={`review-badge ${a.status}`}>
                {a.status === 'correct' ? 'Passed' : a.status === 'wrong' ? 'Failed' : 'Blank'}
              </span>
            </div>
            <h3>{a.question_text}</h3>
            <div className="review-options">
              {OPT.map((k) => {
                const text = a[`option_${k.toLowerCase()}`]
                const isCorrect = a.correct_option === k
                const isSelected = a.selected_option === k
                let cls = 'ro'
                if (isCorrect) cls += ' is-correct'
                if (isSelected && !isCorrect) cls += ' is-wrong'
                return (
                  <div key={k} className={cls}>
                    <span className="ro-letter">{k}</span>
                    <span className="ro-text">{text}</span>
                    {isCorrect && <em>Correct</em>}
                    {isSelected && !isCorrect && <em>Your answer</em>}
                  </div>
                )
              })}
            </div>
          </article>
        ))}
        {!visible.length && <p>Nothing in this filter.</p>}
      </div>
    </div>
  )
}