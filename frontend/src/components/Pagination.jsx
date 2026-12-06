// COMPONENT CONNECTION GUIDE
// Pagination only changes the selected page by calling the callback supplied by its parent. The parent page requests the selected page through api.js; the PHP endpoint applies LIMIT/OFFSET in MySQL.
// REUSABLE PAGINATION CONTROLS
// Displays page buttons and tells the parent which page the user selected.
// The parent decides how to display the records for that page.
export default function Pagination({
  page = 1,
  totalPages = 1,
  total = 0,
  onChange,
  disabled = false,
}) {
  if (totalPages <= 1) return null;
  const start = (page - 1) * 20 + 1;
  const end = Math.min(page * 20, total);
  return (
    <nav className="pagination-clean" aria-label="Pagination">
      <span>
        Showing{" "}
        <strong>
          {start}–{end}
        </strong>{" "}
        of <strong>{total}</strong>
      </span>
      <div className="pagination-controls">
        <button
          type="button"
          onClick={() => onChange(Math.max(1, page - 1))}
          disabled={disabled || page <= 1}
        >
          Previous
        </button>
        <span>
          Page <strong>{page}</strong> of {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onChange(Math.min(totalPages, page + 1))}
          disabled={disabled || page >= totalPages}
        >
          Next
        </button>
      </div>
    </nav>
  );
}
