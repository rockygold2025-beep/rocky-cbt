import { useEffect, useState } from 'react'
import { ArrowUpRight, BookOpenCheck, Clock3, ListChecks } from 'lucide-react'
import { getExams, getResults } from '../api'
import { EmptyState, Notice, Spinner } from '../components/UI'
import { useCountUp } from '../components/Fx'

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

function StatTile({ label, value, suffix = '' }) {
  const n = useCountUp(value)
  return (
    <div className="sh-stat spot">
      <span>{label}</span>
      <strong>{n}{suffix}</strong>
    </div>
  )
}

export default function Dashboard({ user, setPage, startExam, showAll = false }) {
  const [exams, setExams] = useState([])
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getExams(true), getResults(user.user_id)])
      .then(([e, r]) => {
        setExams(Array.isArray(e) ? e : [])
        setResults(Array.isArray(r) ? r : [])
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [user.user_id])

  const list = showAll ? exams : exams.slice(0, 4)
  const avg = results.length
    ? Math.round(results.reduce((s, r) => s + (r.percentage || 0), 0) / results.length)
    : 0

  return (
    <div className="page-enter student-home">
      <header className="sh-hero">
        <p className="eyebrow-text">{showAll ? 'Catalogue' : greeting()}</p>
        <h1>
          {showAll ? (
            <>Available <span className="gradient-text">exams</span></>
          ) : (
            <>Hello, <span className="gradient-text">{user.username}</span></>
          )}
        </h1>
        <p className="sh-sub">
          {showAll
            ? 'Pick a live paper. Fullscreen starts when you begin, and leaving it submits your attempt.'
            : 'Your next paper is a click away. Scores, trends and answer reviews live under Results.'}
        </p>
      </header>

      <Notice>{error}</Notice>
      {loading ? <Spinner /> : (
        <>
          {!showAll && (
            <div className="sh-stats">
              <StatTile label="Live exams" value={exams.length} />
              <StatTile label="Attempts" value={results.length} />
              <StatTile label="Average" value={avg} suffix="%" />
            </div>
          )}
          <div className="exam-grid">
            {list.length ? list.map((exam, i) => (
              <article className={`exam-card spot ${!showAll && i === 0 ? 'featured' : ''}`} key={exam.id}>
                <div className="exam-card-top">
                  <div className="exam-symbol"><BookOpenCheck size={18} /></div>
                  <span className="status-pill"><i /> Live</span>
                </div>
                <h3>{exam.title}</h3>
                <p>{exam.description || 'Timed multiple-choice assessment.'}</p>
                <div className="exam-meta">
                  <span><Clock3 size={14} /> {exam.duration_minutes} min</span>
                  <span><ListChecks size={14} /> {exam.question_count ?? '—'} Q</span>
                </div>
                <button type="button" className="btn btn-primary full" onClick={() => startExam(exam.id)}>
                  Start <ArrowUpRight size={16} />
                </button>
              </article>
            )) : (
              <EmptyState title="No live exams" text="When an administrator publishes a paper, it appears here." />
            )}
          </div>
          {!showAll && exams.length > 4 && (
            <button type="button" className="text-button" onClick={() => setPage('exams')}>View all exams →</button>
          )}
        </>
      )}
    </div>
  )
}