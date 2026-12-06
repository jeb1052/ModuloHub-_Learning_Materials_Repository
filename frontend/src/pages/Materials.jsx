// COMPONENT CONNECTION GUIDE
// Instructor materials page: lists and manages uploaded learning files. Upload uses FormData through api.js -> modules.php; downloads use api.js -> downloads.php. PHP checks instructor permissions and stores metadata in MySQL.
// LEARNING MATERIALS PAGE
// Displays learning files/modules and provides actions such as download.
// PHP modules.php/downloads.php enforce access rules and interact with file storage and MySQL.
import { useEffect, useMemo, useState } from "react";
import ModuleList from "../components/ModuleList";
import Pagination from "../components/Pagination";
import { api } from "../api";
// Material search is performed by the API and paginated at 20 records; filters and sort stay beside the list.
export default function Materials({
  user,
  courses,
  onUpload,
  onDownload,
  onEdit,
  onDelete,
  refreshKey = 0,
}) {
  const sortKey = "modulohub.modules.sort";
  const [rows, setRows] = useState([]),
    [query, setQuery] = useState(""),
    [courseId, setCourseId] = useState(""),
    [sort, setSortState] = useState(
      () => localStorage.getItem(sortKey) || "newest",
    ),
    [page, setPage] = useState(1),
    [layout, setLayout] = useState("list");
  const setSort = (value) => {
    setSortState(value);
    localStorage.setItem(sortKey, value);
  };
  const [pagination, setPagination] = useState({
      page: 1,
      total: 0,
      total_pages: 1,
    }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    setBusy(true);
    api
      .modules(courseId, query, page, 20, sort)
      .then((r) => {
        if (live) {
          setRows(r.modules || []);
          setPagination(r.pagination || { page, total: 0, total_pages: 1 });
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      })
      .finally(() => {
        if (live) setBusy(false);
      });
    return () => {
      live = false;
    };
  }, [courseId, query, page, refreshKey, sort]);
  const sortedRows = useMemo(
    () =>
      sort === "newest" || sort === "oldest"
        ? rows
        : [...rows].sort((a, b) =>
            sort === "name"
              ? a.title.localeCompare(b.title)
              : sort === "downloads"
                ? Number(b.download_count) - Number(a.download_count)
                : Number(a.week_number) - Number(b.week_number),
          ),
    [rows, sort],
  );
  return (
    <div className="page-content">
      <div className="section-heading">
        <div>
          <h2>Modules</h2>
          <p>
            Manage uploaded modules and check how many times each file was
            downloaded.
          </p>
        </div>
        <button className="button button-primary" onClick={onUpload}>
          ＋ Upload module
        </button>
      </div>
      <div className="list-toolbar">
        <label className="field-label list-search">
          Search modules
          <input
            value={query}
            onChange={(e) => {
              setPage(1);
              setQuery(e.target.value);
            }}
            placeholder="Original filename or course name"
          />
        </label>
        <label className="field-label">
          Course filter
          <select
            value={courseId}
            onChange={(e) => {
              setPage(1);
              setCourseId(e.target.value);
            }}
          >
            <option value="">All courses</option>
            {courses.map((c) => (
              <option key={c.course_id} value={c.course_id}>
                {c.course_name}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label sort-field">
          Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="week">Week number</option>
            <option value="name">Filename A–Z</option>
            <option value="downloads">Most downloaded</option>
          </select>
        </label>
        <div className="layout-switch">
          <button
            className={layout === "grid" ? "selected" : ""}
            type="button"
            onClick={() => setLayout("grid")}
          >
            ▦ Grid
          </button>
          <button
            className={layout === "list" ? "selected" : ""}
            type="button"
            onClick={() => setLayout("list")}
          >
            ☷ List
          </button>
        </div>
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      {busy ? (
        <div className="loading-row">Loading modules…</div>
      ) : (
        <ModuleList
          modules={sortedRows}
          role={user.role}
          onDownload={onDownload}
          onEdit={onEdit}
          onDelete={onDelete}
          layout={layout}
        />
      )}
      <Pagination
        page={page}
        totalPages={Number(pagination.total_pages) || 1}
        total={Number(pagination.total) || 0}
        onChange={setPage}
        disabled={busy}
      />
    </div>
  );
}
