import { useEffect, useState } from 'react'
import {
  Plus, Save, Trash2, Power, PowerOff, Shuffle, ListOrdered, Users, Eye, Radio,
} from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import ConfirmModal from '../components/ConfirmModal'
import Review from './Review'
import {
  createExam, updateExam, getExams, toggleExam, deleteExam, setShuffle,
  getAdminResults, getAdminStats, getAdminUsers, deleteUser, getLiveSessions,
  toggleSite, getExamAdmin,
} from '../api'
import { EmptyState, Notice, Spinner } from '../components/UI'

const blankQ = () => ({ question_text: '', option_a: '', option_b: '', option_c: '', option_d: '', correct_option: 'A' })

export default function Admin({ user, onLogout }) {
  const [tab, setTab] = useState('overview')
  const [exams, setExams] = useState([])
  const [results, setResults] = useState([])
  const [users, setUsers] = useState([])
  const [live, setLive] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [reviewId, setReviewId] = useState(null)

  const [editId, setEditId] = useState(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [duration, setDuration] = useState(30)
  const [questions, setQuestions] = useState([blankQ()])
  const [shufQ, setShufQ] = useState(false)
  const [shufO, setShufO] = useState(false)
  const [saving, setSaving] = useState(false)

  const [confirm, setConfirm] = useState(null)

  async function refresh() {
    setError('')
    try {
      const [e, s, r, u, l] = await Promise.all([
        getExams(false),
        getAdminStats(user.user_id),
        getAdminResults(user.user_id),
        getAdminUsers(user.user_id),
        getLiveSessions(user.user_id),
      ])
      setExams(Array.isArray(e) ? e : [])
      setStats(s)
      setResults(Array.isArray(r) ? r : [])
      setUsers(Array.isArray(u) ? u : [])
      setLive(Array.isArray(l) ? l : [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { refresh() }, [user.user_id])

  function resetForm() {
    setEditId(null); setTitle(''); setDescription(''); setDuration(30)
    setQuestions([blankQ()]); setShufQ(false); setShufO(false)
  }

  async function loadEdit(exam) {
    setError('')
    try {
      const full = await getExamAdmin(exam.id, user.user_id)
      setEditId(full.id)
      setTitle(full.title)
      setDescription(full.description || '')
      setDuration(full.duration_minutes)
      setShufQ(!!full.shuffle_questions)
      setShufO(!!full.shuffle_options)
      setQuestions(full.questions?.length ? full.questions.map((q) => ({
        id: q.id,
        question_text: q.question_text,
        option_a: q.option_a, option_b: q.option_b, option_c: q.option_c, option_d: q.option_d,
        correct_option: q.correct_option,
      })) : [blankQ()])
      setTab('exams')
      setSuccess(`Editing "${full.title}"`)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleSave(e) {
    e.preventDefault()
    setError(''); setSuccess('')
    if (!title.trim()) return setError('Exam title is required')
    if (questions.some((q) => !q.question_text.trim() || !q.option_a.trim() || !q.option_b.trim() || !q.option_c.trim() || !q.option_d.trim())) {
      return setError('Complete every question and all four options')
    }
    setSaving(true)
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        duration_minutes: Number(duration),
        shuffle_questions: shufQ,
        shuffle_options: shufO,
        is_active: true,
        questions: questions.map((q) => ({
          id: q.id,
          question_text: q.question_text.trim(),
          option_a: q.option_a.trim(), option_b: q.option_b.trim(),
          option_c: q.option_c.trim(), option_d: q.option_d.trim(),
          correct_option: q.correct_option.toUpperCase(),
        })),
      }
      if (editId) {
        await updateExam(editId, payload, user.user_id)
        setSuccess('Exam updated')
      } else {
        await createExam(payload, user.user_id)
        setSuccess('Exam published')
      }
      resetForm()
      await refresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function runConfirm() {
    if (!confirm) return
    const { type, payload } = confirm
    setConfirm(null)
    setError(''); setSuccess('')
    try {
      if (type === 'delete-exam') {
        await deleteExam(payload.id, user.user_id)
        setSuccess('Exam deleted')
      } else if (type === 'delete-user') {
        await deleteUser(payload.id, user.user_id)
        setSuccess('User deleted')
      } else if (type === 'toggle-exam') {
        await toggleExam(payload.id, !payload.is_active, user.user_id)
        setSuccess(payload.is_active ? 'Exam hidden from students' : 'Exam live for students')
      } else if (type === 'site') {
        await toggleSite(payload.enabled, user.user_id)
        setSuccess(payload.enabled ? 'Portal is online' : 'Portal is offline for students')
      }
      await refresh()
    } catch (err) {
      setError(err.message)
    }
  }

  async function quickShuffle(exam, which) {
    const flags = {
      shuffle_questions: which === 'q' ? !exam.shuffle_questions : exam.shuffle_questions,
      shuffle_options: which === 'o' ? !exam.shuffle_options : exam.shuffle_options,
    }
    try {
      await setShuffle(exam.id, flags, user.user_id)
      setSuccess(`Shuffle updated for "${exam.title}"`)
      await refresh()
    } catch (err) {
      setError(err.message)
    }
  }

  if (reviewId) {
    return (
      <AdminLayout user={user} tab="results" setTab={setTab} onLogout={onLogout} siteOn={stats?.site_enabled !== false}>
        <Review resultId={reviewId} user={user} onBack={() => setReviewId(null)} />
      </AdminLayout>
    )
  }

  return (
    <AdminLayout user={user} tab={tab} setTab={setTab} onLogout={onLogout} siteOn={stats?.site_enabled !== false}>
      <div className="admin-top">
        <div>
          <p className="admin-kicker">CONTROL DECK</p>
          <h1>
            {tab === 'overview' && 'Overview'}
            {tab === 'exams' && (editId ? 'Edit exam' : 'Exams & questions')}
            {tab === 'users' && 'Users'}
            {tab === 'live' && 'Students writing now'}
            {tab === 'results' && 'Submission records'}
            {tab === 'site' && 'Site power'}
          </h1>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={refresh}>Refresh</button>
      </div>

      <Notice>{error}</Notice>
      <Notice type="success">{success}</Notice>

      {loading ? <Spinner label="Loading control data…" /> : (
        <>
          {tab === 'overview' && stats && (
            <div className="admin-grid-stats">
              <div className="ag-card"><span>Exams</span><strong>{stats.total_exams}</strong><small>{stats.active_exams} live</small></div>
              <div className="ag-card"><span>Students</span><strong>{stats.total_students}</strong><small>registered</small></div>
              <div className="ag-card"><span>Attempts</span><strong>{stats.total_attempts}</strong><small>recorded</small></div>
              <div className="ag-card accent"><span>Writing now</span><strong>{stats.live_writers}</strong><small>active sessions</small></div>
            </div>
          )}

          {tab === 'exams' && (
            <div className="admin-split">
              <form className="admin-form-panel" onSubmit={handleSave}>
                <div className="afp-head">
                  <h2>{editId ? 'Edit paper' : 'New paper'}</h2>
                  {editId && <button type="button" className="btn btn-outline btn-sm" onClick={resetForm}>New instead</button>}
                </div>
                <label>Title</label>
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Exam title" required />
                <label>Description</label>
                <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional" />
                <label>Duration (minutes)</label>
                <input type="number" min={1} max={600} value={duration} onChange={(e) => setDuration(e.target.value)} required />

                <div className="shuffle-row">
                  <button type="button" className={`shuf-btn ${shufQ ? 'on' : ''}`} onClick={() => setShufQ(!shufQ)}>
                    <ListOrdered size={15} /> Shuffle questions {shufQ ? 'ON' : 'OFF'}
                  </button>
                  <button type="button" className={`shuf-btn ${shufO ? 'on' : ''}`} onClick={() => setShufO(!shufO)}>
                    <Shuffle size={15} /> Shuffle options {shufO ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="q-head"><h3>Questions</h3><span>{questions.length}</span></div>
                {questions.map((q, i) => (
                  <div className="q-block" key={i}>
                    <div className="q-block-top">
                      <strong>Q{i + 1}</strong>
                      {questions.length > 1 && (
                        <button type="button" className="icon-x" onClick={() => setQuestions((p) => p.filter((_, n) => n !== i))}>
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                    <textarea rows={2} value={q.question_text} onChange={(e) => setQuestions((p) => p.map((x, n) => n === i ? { ...x, question_text: e.target.value } : x))} placeholder="Question text" required />
                    <div className="opt-grid">
                      {['a', 'b', 'c', 'd'].map((k) => (
                        <div className="opt-row" key={k}>
                          <span>{k.toUpperCase()}</span>
                          <input value={q[`option_${k}`]} onChange={(e) => setQuestions((p) => p.map((x, n) => n === i ? { ...x, [`option_${k}`]: e.target.value } : x))} required />
                        </div>
                      ))}
                    </div>
                    <div className="correct-row">
                      {['A', 'B', 'C', 'D'].map((k) => (
                        <label key={k} className={q.correct_option === k ? 'on' : ''}>
                          <input type="radio" name={`c-${i}`} checked={q.correct_option === k} onChange={() => setQuestions((p) => p.map((x, n) => n === i ? { ...x, correct_option: k } : x))} />
                          {k}
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
                <button type="button" className="btn btn-outline" onClick={() => setQuestions((p) => [...p, blankQ()])}>
                  <Plus size={15} /> Add question
                </button>
                <button className="btn btn-primary" disabled={saving} type="submit">
                  <Save size={15} /> {saving ? 'Saving…' : editId ? 'Save changes' : 'Publish exam'}
                </button>
              </form>

              <div className="admin-list-panel">
                <h2>Published</h2>
                {!exams.length && <EmptyState title="No exams" text="Create your first paper on the left." />}
                {exams.map((ex) => (
                  <div className={`exam-row ${ex.is_active ? 'live' : ''}`} key={ex.id}>
                    <div>
                      <strong>{ex.title}</strong>
                      <small>{ex.duration_minutes} min · {ex.question_count || 0} Q · ID {ex.id}</small>
                      <div className="tag-row">
                        {ex.shuffle_questions && <span className="tag">Q shuffle</span>}
                        {ex.shuffle_options && <span className="tag">Opt shuffle</span>}
                        <span className={`tag ${ex.is_active ? 'go' : 'stop'}`}>{ex.is_active ? 'LIVE' : 'OFF'}</span>
                      </div>
                    </div>
                    <div className="exam-row-actions">
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => loadEdit(ex)}>Edit</button>
                      <button type="button" className="btn btn-outline btn-sm" title="Toggle question shuffle" onClick={() => quickShuffle(ex, 'q')}>
                        <ListOrdered size={14} />
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" title="Toggle option shuffle" onClick={() => quickShuffle(ex, 'o')}>
                        <Shuffle size={14} />
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirm({ type: 'toggle-exam', payload: ex })}>
                        {ex.is_active ? <PowerOff size={14} /> : <Power size={14} />}
                      </button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirm({ type: 'delete-exam', payload: ex })}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'users' && (
            <div className="admin-table-wrap">
              <table>
                <thead>
                  <tr><th>Username</th><th>Role</th><th>Joined</th><th>Last login</th><th></th></tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td><strong>{u.username}</strong></td>
                      <td><span className={`tag ${u.role === 'admin' ? 'go' : ''}`}>{u.role}</span></td>
                      <td>{u.created_at ? new Date(u.created_at).toLocaleString() : '—'}</td>
                      <td>{u.last_login ? new Date(u.last_login).toLocaleString() : 'Never'}</td>
                      <td>
                        {u.role !== 'admin' && (
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirm({ type: 'delete-user', payload: u })}>
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!users.length && <EmptyState title="No users" text="Students appear here when they register." />}
            </div>
          )}

          {tab === 'live' && (
            <div className="admin-table-wrap">
              {!live.length ? (
                <EmptyState title="Nobody writing" text="Active exam sessions show up here in real time." />
              ) : (
                <table>
                  <thead><tr><th>Student</th><th>Exam</th><th>Started</th></tr></thead>
                  <tbody>
                    {live.map((s) => (
                      <tr key={s.id}>
                        <td><strong>{s.username}</strong></td>
                        <td>{s.exam_title}</td>
                        <td>{s.started_at ? new Date(s.started_at).toLocaleString() : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === 'results' && (
            <div className="admin-table-wrap">
              {!results.length ? (
                <EmptyState title="No submissions yet" text="Every student submit is recorded here." />
              ) : (
                <table>
                  <thead>
                    <tr><th>Student</th><th>Exam</th><th>Score</th><th>%</th><th>When</th><th></th></tr>
                  </thead>
                  <tbody>
                    {results.map((r) => (
                      <tr key={r.id}>
                        <td><strong>{r.username}</strong></td>
                        <td>{r.exam_title}</td>
                        <td>{r.score}/{r.total_questions}</td>
                        <td>{r.percentage}%</td>
                        <td>{r.submitted_at ? new Date(r.submitted_at).toLocaleString() : '—'}</td>
                        <td>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => setReviewId(r.id)}>
                            <Eye size={14} /> Review
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === 'site' && (
            <div className="site-panel">
              <h2>Portal power</h2>
              <p>When offline, students cannot register, log in, or take exams. You (admin) can still sign in.</p>
              <div className={`site-status ${stats?.site_enabled ? 'on' : 'off'}`}>
                {stats?.site_enabled ? 'ONLINE' : 'OFFLINE'}
              </div>
              <button
                type="button"
                className={`btn ${stats?.site_enabled ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => setConfirm({ type: 'site', payload: { enabled: !stats?.site_enabled } })}
              >
                {stats?.site_enabled ? 'Turn portal OFF' : 'Turn portal ON'}
              </button>
            </div>
          )}
        </>
      )}

      <ConfirmModal
        open={!!confirm}
        title="Please confirm"
        message={
          confirm?.type === 'delete-exam' ? `Delete exam "${confirm.payload.title}"? This cannot be undone.`
            : confirm?.type === 'delete-user' ? `Delete user "${confirm.payload.username}"?`
              : confirm?.type === 'toggle-exam' ? `${confirm.payload.is_active ? 'Hide' : 'Publish'} "${confirm.payload.title}"?`
                : confirm?.type === 'site' ? `Turn the student portal ${confirm.payload.enabled ? 'ON' : 'OFF'}?`
                  : ''
        }
        confirmLabel="Yes, continue"
        danger={confirm?.type === 'delete-exam' || confirm?.type === 'delete-user' || (confirm?.type === 'site' && !confirm.payload.enabled)}
        onCancel={() => setConfirm(null)}
        onConfirm={runConfirm}
      />
    </AdminLayout>
  )
}