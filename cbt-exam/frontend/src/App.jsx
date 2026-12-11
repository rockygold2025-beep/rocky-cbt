
import { useEffect, useState } from 'react'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Exam from './pages/Exam'
import Results from './pages/Results'
import Admin from './pages/Admin'
import { clearToken, getToken } from './api'

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      return getToken()
        ? JSON.parse(localStorage.getItem('rockyexam_user') || 'null')
        : null
    } catch {
      return null
    }
  })

  const [page, setPage] = useState('dashboard')
  const [activeExam, setActiveExam] = useState(null)
  const [lastResult, setLastResult] = useState(null)

  useEffect(() => {
    if (user) {
      localStorage.setItem('rockyexam_user', JSON.stringify(user))
    } else {
      localStorage.removeItem('rockyexam_user')
    }
  }, [user])

  function handleLogin(data) {
    setUser(data)
    setPage(data.role === 'admin' ? 'admin' : 'dashboard')
  }

  function logout() {
    clearToken()
    setUser(null)
    setActiveExam(null)
    setPage('dashboard')
    setLastResult(null)
  }

  if (!user || !getToken()) {
    return <Login onLogin={handleLogin} />
  }

  if (user.role === 'admin') {
    return <Admin user={user} onLogout={logout} />
  }

  if (activeExam) {
    return (
      <Layout user={user} page="exams" setPage={setPage} onLogout={logout}>
        <Exam
          examId={activeExam}
          user={user}
          onExit={() => setActiveExam(null)}
          onSubmitted={(result, exam) => {
            setLastResult({ result, exam })
            setActiveExam(null)
            setPage('results')
          }}
        />
      </Layout>
    )
  }

  return (
    <Layout user={user} page={page} setPage={setPage} onLogout={logout}>
      {(page === 'dashboard' || page === 'exams') && (
        <Dashboard
          user={user}
          setPage={setPage}
          startExam={setActiveExam}
          showAll={page === 'exams'}
        />
      )}

      {page === 'results' && (
        <Results
          user={user}
          highlight={lastResult}
          clearHighlight={() => setLastResult(null)}
        />
      )}
    </Layout>
  )
}
