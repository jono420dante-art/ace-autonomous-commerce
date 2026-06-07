import { NavLink, Outlet } from "react-router-dom";

const links = [
  { to: "/", label: "Dashboard", icon: "◈" },
  { to: "/agents", label: "Agents", icon: "◎" },
  { to: "/arbitrage", label: "Arbitrage", icon: "▤" },
  { to: "/integrations", label: "Integrations", icon: "⬡" },
  { to: "/builder", label: "Agent Builder", icon: "⚙" },
  { to: "/prompts", label: "Prompt Inject", icon: "⌘" },
  { to: "/clients", label: "Clients", icon: "◉" },
  { to: "/engine", label: "Engine", icon: "▶" },
];

export default function Layout() {
  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="logo">
          ACE
          <span>AUTONOMOUS COMMERCE ENGINE</span>
        </div>
        <nav className="nav">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to === "/"}>
              <span>{l.icon}</span> {l.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
