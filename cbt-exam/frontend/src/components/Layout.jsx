import { useEffect } from 'react'
import { ChartNoAxesCombined, ClipboardList, LayoutDashboard, LogOut } from 'lucide-react'
import { RockyMark, useSpotlight } from './Fx'
import ThemeToggle from './ThemeToggle'

const TITLES = { dashboard: 'Home', exams: 'Exams', results: 'Results' }

/** Student shell: glass sidebar with the Rocky brand, navigation and account. */
export default function Layout({ user, page, setPage, onLogout, children }) {
  useSpotlight()

  useEffect(() => {
    document.title = `${TITLES[page] || 'Home'} · Rocky Exam`
  }, [page])

  const links = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'exams', label: 'Exams', icon: ClipboardList },
    { id: 'results', label: 'Results', icon: ChartNoAxesCombined },
  ]

  return (
    <div className="app-shell student-shell">
      <aside className="sidebar student-side">
        <div className="brand">
          <div className="brand-mark"><RockyMark size={22} /></div>
          <div>
            <strong className="gradient-text">Rocky Exam</strong>
            <small>STUDENT PORTAL</small>
          </div>
        </div>
        <nav>
          {links.map(({ id, label, icon: Icon }) => (
            <button key={id} className={`nav-link ${page === id ? 'active' : ''}`} onClick={() => setPage(id)}>
              <Icon size={18} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="side-user">
            <div className="avatar">{(user?.username || 'U').slice(0, 1).toUpperCase()}</div>
            <div>
              <strong>{user?.username}</strong>
              <small>Student</small>
            </div>
          </div>
          <button className="nav-link logout" onClick={onLogout}><LogOut size={18} /><span>Sign out</span></button>
        </div>
      </aside>
      <main className="main-area">
        <ThemeToggle />
        <div className="page-content">{children}</div>
      </main>
    </div>
  )
}