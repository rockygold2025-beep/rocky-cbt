import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Clock3, Flag, Maximize, Send } from 'lucide-react'
import { getExam, submitExam, startSession } from '../api'
import { Notice, Spinner } from '../components/UI'
import ConfirmModal from '../components/ConfirmModal'

const OPTION_KEYS = ['A', 'B', 'C', 'D']
const RING_R = 28
const RING_C = 2 * Math.PI * RING_R

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const sec = String(s % 60).padStart(2, '0')
  return h ? `${h}:${m}:${sec}` : `${m}:${sec}`
}

async function enterFS() {
  const el = document.documentElement
  try {
    if (el.requestFullscreen) await el.requestFullscreen()
    else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen()
  } catch (_) {}
}

async function exitFS() {
  try {
    if (document.fullscreenElement && document.exitFullscreen) await document.exitFullscreen()
    else if (document.webkitFullscreenElement && document.webkitExitFullscreen) await document.webkitExitFullscreen()
  } catch (_) {}
}

function isTypingTarget(el) {
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
}

export default function Exam({ examId, user, onExit, onSubmitted }) {
  const [exam, setExam] = useState(null)
  const [answers, setAnswers] = useState({})
  const [flags, setFlags] = useState({})
  const [current, setCurrent] = useState(0)
  const [seconds, setSeconds] = useState(0)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmSubmit, setConfirmSubmit] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [started, setStarted] = useState(false)
  const submittedRef = useRef(false)
  const answersRef = useRef(answers)
  answersRef.current = answers
  const startedRef = useRef(false)

  const questions = exam?.questions || []
  const question = questions[current]
  const answeredCount = questions.filter((q) => answers[q.id]).length
  const flaggedCount = questions.filter((q) => flags[q.id]).length
  const progress = questions.length ? (answeredCount / questions.length) * 100 : 0
  const ringLeft = total ? seconds / total : 0
  const lowTime = started && seconds > 0 && seconds < 300

  useEffect(() => {
    getExam(examId, user.user_id)
      .then((d) => {
        setExam(d)
        const t = Math.max(0, Number(d.duration_minutes || 0) * 60)
        setTotal(t)
        setSeconds(t)
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [examId, user.user_id])

  async function finish() {
    if (submittedRef.current || submitting || !exam) return
    submittedRef.current = true
    setSubmitting(true)
    setError('')
    await exitFS()
    try {
      const result = await submitExam({
        exam_id: Number(exam.id),
        user_id: Number(user.user_id),
        answers: Object.entries(answersRef.current).map(([qid, selected_option]) => ({
          question_id: Number(qid),
          selected_option,
        })),
      })
      onSubmitted(result, exam)
    } catch (err) {
      submittedRef.current = false
      setError(err.message)
      setConfirmSubmit(true)
    } finally {
      setSubmitting(false)
    }
  }

  // Leaving fullscreen submits the paper (same rule as before).
  useEffect(() => {
    function onFsChange() {
      const inFs = !!(document.fullscreenElement || document.webkitFullscreenElement)
      if (startedRef.current && !inFs && !submittedRef.current) finish()
    }
    document.addEventListener('fullscreenchange', onFsChange)
    document.addEventListener('webkitfullscreenchange', onFsChange)
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange)
      document.removeEventListener('webkitfullscreenchange', onFsChange)
    }
  }, [exam])

  // Countdown: tick once a second, auto-submit when it reaches zero.
  useEffect(() => {
    if (!started || !exam) return undefined
    const t = setInterval(() => setSeconds((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(t)
  }, [started, exam])

  useEffect(() => {
    if (started && exam && seconds === 0 && !submittedRef.current) finish()
  }, [seconds, started, exam])

  // Keyboard: A–D or 1–4 answer, ←/→ (or P/N) move, F flags.
  useEffect(() => {
    if (!started || submitting || confirmSubmit || !questions.length) return undefined
    function onKey(e) {
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return
      const k = e.key.toLowerCase()
      const q = questions[current]
      const letter = /^[1-4]$/.test(k) ? OPTION_KEYS[Number(k) - 1] : /^[a-d]$/.test(k) ? k.toUpperCase() : null
      if (letter && q) {
        e.preventDefault()
        setAnswers((p) => ({ ...p, [q.id]: letter }))
      } else if ((k === 'arrowright' || k === 'n') && current < questions.length - 1) {
        e.preventDefault()
        setCurrent((n) => n + 1)
      } else if ((k === 'arrowleft' || k === 'p') && current > 0) {
        e.preventDefault()
        setCurrent((n) => n - 1)
      } else if (k === 'f' && q) {
        e.preventDefault()
        toggleFlag(q.id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [started, submitting, confirmSubmit, current, questions.length, exam])

  useEffect(() => () => { exitFS() }, [])

  async function beginExam() {
    try { await startSession(examId, user.user_id) } catch (_) {}
    setStarted(true)
    startedRef.current = true
    await enterFS()
  }

  function toggleFlag(id) {
    setFlags((p) => {
      const next = { ...p }
      if (next[id]) delete next[id]
      else next[id] = true
      return next
    })
  }

  const goTo = (i) => setCurrent(Math.min(Math.max(i, 0), Math.max(questions.length - 1, 0)))

  if (loading) return <div className="exam-loading"><Spinner label="Loading paper…" /></div>
  if (error && !exam) {
    return (
      <div className="exam-loading">
        <Notice>{error}</Notice>
        <button className="btn btn-outline" onClick={onExit}>Back</button>
      </div>
    )
  }
  if (!exam) return null

  if (!started) {
    return (
      <div className="exam-brief">
        <div className="brief-card">
          <div className="brief-icon"><Maximize size={26} /></div>
          <p className="eyebrow-text">Before you begin</p>
          <h1>{exam.title}</h1>
          <p>{exam.description || 'Select one answer per question. Manage your time carefully.'}</p>
          <ul className="brief-list">
            <li><Clock3 size={15} /> {exam.duration_minutes} minutes</li>
            <li><Flag size={15} /> {questions.length} questions · flag any you want to revisit</li>
            <li><Maximize size={15} /> Fullscreen required: leaving it submits your paper</li>
            <li><AlertTriangle size={15} /> One attempt · auto-scored on submit</li>
          </ul>
          <p className="kbd-hint">
            Shortcuts: <kbd>A</kbd>–<kbd>D</kbd> answer · <kbd>←</kbd> <kbd>→</kbd> move · <kbd>F</kbd> flag
          </p>
          <div className="brief-actions">
            <button className="btn btn-outline" onClick={onExit}><ArrowLeft size={16} /> Cancel</button>
            <button className="btn btn-primary" onClick={beginExam}>Start in fullscreen <ArrowRight size={16} /></button>
          </div>
        </div>
      </div>
    )
  }

  const flaggedCurrent = !!(question && flags[question.id])

  return (
    <div className="exam-page">
      <div className="exam-topline">
        <span className="exam-live-tag">LIVE SESSION</span>
        <div className={`timer ${lowTime ? 'timer-warning' : ''}`}>
          <svg className="timer-ring" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r={RING_R} className="ring-track" />
            <circle
              cx="32"
              cy="32"
              r={RING_R}
              className="ring-bar"
              style={{ strokeDasharray: `${RING_C}`, strokeDashoffset: `${RING_C * (1 - ringLeft)}` }}
            />
          </svg>
          <span className="timer-text">{formatTime(seconds)}</span>
        </div>
      </div>

      <div className="exam-title-row">
        <h1>{exam.title}</h1>
        <div className="exam-count"><strong>{current + 1}</strong><span>/ {questions.length}</span></div>
      </div>
      <div className="exam-progress"><div style={{ width: `${progress}%` }} /></div>

      <div className="exam-layout">
        <section className="question-panel">
          <div className="question-panel-head">
            <span className="question-label">Question {String(current + 1).padStart(2, '0')}</span>
            {flaggedCurrent && <span className="flag-chip"><Flag size={12} /> Flagged</span>}
          </div>

          {question && (
            <div className="q-stage" key={question.id}>
              <h2>{question.question_text}</h2>
              <div className="options-list">
                {OPTION_KEYS.map((key) => {
                  const text = question[`option_${key.toLowerCase()}`]
                  const selected = answers[question.id] === key
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`option-row ${selected ? 'selected' : ''}`}
                      aria-pressed={selected}
                      onClick={() => setAnswers((p) => ({ ...p, [question.id]: key }))}
                    >
                      <span className="option-letter">{selected ? <Check size={16} /> : key}</span>
                      <span className="option-text">{text}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <div className="question-actions">
            <button className="btn btn-outline" disabled={current === 0} onClick={() => goTo(current - 1)}>
              <ArrowLeft size={16} /> Previous
            </button>
            <button
              className={`btn btn-ghost ${flaggedCurrent ? 'on' : ''}`}
              disabled={!question}
              onClick={() => question && toggleFlag(question.id)}
            >
              <Flag size={15} /> {flaggedCurrent ? 'Unflag' : 'Flag'}
            </button>
            {current < questions.length - 1 ? (
              <button className="btn btn-primary" onClick={() => goTo(current + 1)}>Next <ArrowRight size={16} /></button>
            ) : (
              <button className="btn btn-primary" onClick={() => setConfirmSubmit(true)}><Send size={15} /> Submit paper</button>
            )}
          </div>
        </section>

        <aside className="question-nav-panel">
          <h3>Navigator</h3>
          <div className="question-map">
            {questions.map((q, i) => {
              const cls = [i === current && 'current', answers[q.id] && 'answered', flags[q.id] && 'flagged']
                .filter(Boolean)
                .join(' ')
              return (
                <button
                  key={q.id}
                  type="button"
                  className={cls}
                  onClick={() => goTo(i)}
                  aria-label={`Question ${i + 1}${answers[q.id] ? ', answered' : ''}${flags[q.id] ? ', flagged' : ''}`}
                >
                  {i + 1}
                </button>
              )
            })}
          </div>
          <div className="map-legend">
            <span><i className="lg lg-answered" />Answered</span>
            <span><i className="lg lg-flagged" />Flagged</span>
            <span><i className="lg lg-open" />Open</span>
          </div>
          <p className="nav-note">{answeredCount} answered · {flaggedCount} flagged</p>
          <p className="nav-note">Leaving fullscreen submits automatically.</p>
          <p className="kbd-hint">
            <kbd>A</kbd>–<kbd>D</kbd> answer · <kbd>←</kbd><kbd>→</kbd> move · <kbd>F</kbd> flag
          </p>
        </aside>
      </div>

      <Notice>{error}</Notice>
      <ConfirmModal
        open={confirmSubmit}
        title="Submit this paper?"
        message={`You answered ${answeredCount} of ${questions.length} questions${flaggedCount ? ` and flagged ${flaggedCount} for review` : ''}. This cannot be undone.`}
        confirmLabel="Submit now"
        busy={submitting}
        onCancel={() => setConfirmSubmit(false)}
        onConfirm={() => finish()}
      />
    </div>
  )
}