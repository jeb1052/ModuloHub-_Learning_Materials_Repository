// COMPONENT CONNECTION GUIDE
// Sidebar is a presentation/navigation component. It receives page, user, and callback props from App.jsx; clicking a menu item calls setPage, while logout calls onLogout. It does not call the API directly.
// APPLICATION SIDEBAR
// Displays navigation links. The parent supplies the active page and navigation callbacks.
// Keeping the menu here avoids repeating it on every screen.
export default function Sidebar({
  page,
  setPage,
  user,
  onLogout,
  mobile = false,
  notificationCount = 0,
}) {
  const instructor = user.role === "instructor";
  const navItems = instructor
    ? [
        { id: "dashboard", label: "Dashboard", icon: "⌂" },
        { id: "courses", label: "Courses", icon: "▦" },
        { id: "materials", label: "Modules", icon: "▤" },
        { id: "monitor", label: "Download monitoring", icon: "▥" },
      ]
    : [
        { id: "dashboard", label: "Home", icon: "⌂" },
        { id: "courses", label: "Find courses", icon: "▦" },
        { id: "history", label: "Download history", icon: "◷" },
        { id: "notifications", label: "Notifications", icon: "♧" },
      ];
  return (
    <aside className={mobile ? "mobile-nav" : "sidebar"}>
      {!mobile && (
        <div className="brand">
          <div className="brand-mark">M</div>
          <div>
            <strong>ModuloHub</strong>
            <small>Learning repository</small>
          </div>
        </div>
      )}
      <div className="nav-caption">{mobile ? "" : "WORKSPACE"}</div>
      <nav>
        {navItems.map((i) => (
          <button
            key={i.id}
            className={`nav-link ${page === i.id || ((page === "course" || page === "materials") && i.id === "dashboard" && page === "course") ? "active" : ""}`}
            onClick={() => setPage(i.id)}
            title={i.label}
          >
            <span className="nav-icon">{i.icon}</span>
            <span>{i.label}</span>
            {i.id === "notifications" && notificationCount > 0 && (
              <i className="nav-notification-dot" />
            )}
          </button>
        ))}
      </nav>
      {!mobile && (
        <div className="sidebar-bottom">
          <div className="user-mini">
            <div className="avatar">{user.name?.[0]?.toUpperCase() || "U"}</div>
            <div className="user-mini-text">
              <strong>{user.name}</strong>
              <small>{user.role}</small>
            </div>
          </div>
          <button className="nav-link logout-link" onClick={onLogout}>
            <span className="nav-icon">↪</span>Sign out
          </button>
        </div>
      )}
    </aside>
  );
}
