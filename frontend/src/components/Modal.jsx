// COMPONENT CONNECTION GUIDE
// Modal is a reusable form container. App.jsx supplies its title, submit handler, close handler, busy state, and child form fields. Submitting calls onSubmit in App.jsx; that function calls api.js and then a PHP endpoint.
// REUSABLE MODAL WINDOW
// Displays content supplied by its parent in an overlay.
// It does not fetch or save data itself; parent components provide content and event handlers.
export default function Modal({
  title,
  onClose,
  children,
  onSubmit,
  submitLabel = "Save changes",
  busy = false,
}) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-heading">
          <h2>{title}</h2>
          <button className="icon-button" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <form onSubmit={onSubmit}>
          <div className="modal-content">{children}</div>
          <div className="modal-footer">
            <button
              type="button"
              className="button button-light"
              onClick={onClose}
            >
              Cancel
            </button>
            <button className="button button-primary" disabled={busy}>
              {busy ? "Saving..." : submitLabel}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
