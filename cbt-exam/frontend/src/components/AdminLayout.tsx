import {
  Users,
  ClipboardList,
  BarChart3,
  Radio,
  Power,
  LogOut,
  Shield,
} from "lucide-react";
import { RockyMark } from "./Fx";
import ThemeToggle from "./ThemeToggle";

/** Dark "command deck" shell used by administrators. */
export default function AdminLayout({
  user,
  tab,
  setTab,
  onLogout,
  children,
  siteOn,
}) {
  const links = [
    { id: "overview", label: "Overview", icon: Shield },
    { id: "exams", label: "Exams", icon: ClipboardList },
    { id: "users", label: "Users", icon: Users },
    { id: "live", label: "Live now", icon: Radio },
    { id: "results", label: "Records", icon: BarChart3 },
    { id: "site", label: "Site power", icon: Power },
  ];
  return (
    <div className="admin-shell">
      <aside className="admin-rail">
        <div className="admin-brand">
          <div className="admin-logo">
            <RockyMark size={20} />
          </div>
          <div>
            <strong>ROCKY EXAM</strong>
            <span>CONTROL DECK</span>
          </div>
        </div>
        <div className={`site-chip ${siteOn ? "on" : "off"}`}>
          <i /> {siteOn ? "PORTAL ONLINE" : "PORTAL OFFLINE"}
        </div>
        <nav className="admin-nav">
          {links.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={tab === id ? "on" : ""}
              onClick={() => setTab(id)}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </nav>
        <div className="admin-rail-foot">
          <div className="admin-who">
            <span className="mono">@{user?.username}</span>
            <small>Administrator</small>
          </div>
          <button className="admin-logout" onClick={onLogout}>
            <LogOut size={15} /> Exit
          </button>
        </div>
      </aside>
      <main className="admin-main"><ThemeToggle />{children}</main>
    </div>
  );
}
