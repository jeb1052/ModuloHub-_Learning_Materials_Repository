// COMPONENT CONNECTION GUIDE
// Topbar displays the current page title and signed-in user. App.jsx supplies the title and onLogout/onNotifications callbacks; the callbacks return control to App.jsx, which performs the action.
// APPLICATION TOP BAR
// Displays the current page and user controls using values passed from the parent.
// Actions such as logout are handled by the parent, which can call the PHP API through api.js.
// The top bar shows the current page and signed-in account; page-specific search lives beside its list.
export default function Topbar({
  title,
  user,
  onLogout,
  notificationCount = 0,
  onNotifications,
}) {
  return (
    <header className="topbar">
      <div className="topbar-title">
        <span className="mobile-brand-mark">M</span>
        <div>
          <h1>{title}</h1>
          <p>Keep your course modules in one place.</p>
        </div>
      </div>
      <div className="topbar-actions">
        {user.role === "student" && (
          <button
            className="notification-trigger"
            type="button"
            onClick={onNotifications}
            aria-label="Open notifications"
          >
            ♧{notificationCount > 0 && <i className="notification-badge" />}
          </button>
        )}
        <div className="topbar-user">
          <div className="avatar">{user.name?.[0]?.toUpperCase() || "U"}</div>
          <span>{user.name}</span>
        </div>
        <button className="topbar-logout" onClick={onLogout}>
          Sign out
        </button>
      </div>
    </header>
  );
}
