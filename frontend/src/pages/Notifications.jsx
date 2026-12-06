// COMPONENT CONNECTION GUIDE
// Notifications view: displays notification data supplied by App.jsx. Marking an item read calls a callback that reaches api.js -> notifications.php; PHP checks that the notification belongs to the current student.
// NOTIFICATIONS PAGE
// Displays notifications returned by the API and lets the user interact with their read state.
// notifications.php checks the session and reads/updates notification rows in MySQL.
// Notifications are kept as a simple update feed. Viewing them only clears the dot in the current browser session.
export default function Notifications({ items = [], onRefresh }) {
  return (
    <div className="page-content">
      <div className="section-heading">
        <div>
          <h2>Notifications</h2>
          <p>Updates from the courses you joined.</p>
        </div>
        <button className="button button-light" onClick={onRefresh}>
          Refresh
        </button>
      </div>
      {!items.length ? (
        <div className="empty-state">
          <h3>You're all caught up</h3>
          <p>
            When an instructor replaces a learning material, you'll see an
            update here.
          </p>
        </div>
      ) : (
        <div className="notification-list">
          {items.map((n) => (
            <article className="notification-card" key={n.notification_id}>
              <span className="notification-dot" />
              <div>
                <strong>{n.message}</strong>
                <p>
                  {n.course_name} · {n.module_title || "Learning material"}
                </p>
                <small>{n.created_at}</small>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
