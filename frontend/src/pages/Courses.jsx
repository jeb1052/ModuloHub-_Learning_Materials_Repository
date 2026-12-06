// COMPONENT CONNECTION GUIDE
// Courses page: displays/searches courses and gives instructors create/edit/delete actions. It calls api.js (directly or through callbacks) to reach courses.php; the PHP endpoint checks role/ownership and queries MySQL.
// COURSES PAGE
// Loads and displays courses using API functions. User actions are sent to the API layer.
// Data path: Courses page -> api.js -> api/courses.php -> MySQL -> JSON -> React state.
import { useEffect, useMemo, useState } from "react";
import CourseCard from "../components/CourseCard";
import Pagination from "../components/Pagination";
import { api } from "../api";
// Search and sort run against the server-paginated course list (20 records per page).
export default function Courses({
  user,
  refreshKey = 0,
  onOpenCourse,
  onCreateCourse,
  onEditCourse,
  onDeleteCourse,
  onNotice,
  onJoined,
}) {
  const student = user.role === "student";
  const [query, setQuery] = useState("");
  const sortKey = student
    ? "modulohub.studentCourses.sort"
    : "modulohub.instructorCourses.sort";
  const [sort, setSortState] = useState(
    () => localStorage.getItem(sortKey) || "newest",
  );
  const setSort = (value) => {
    setSortState(value);
    localStorage.setItem(sortKey, value);
  };
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    total: 0,
    total_pages: 1,
  });
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [layout, setLayout] = useState("grid");
  useEffect(() => {
    let live = true;
    setBusy(true);
    (student
      ? api.discoverCourses(query, page, 20, sort)
      : api.courses(query, page, 20, sort)
    )
      .then((r) => {
        if (live) {
          setRows(Array.isArray(r.courses) ? r.courses : []);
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
  }, [student, query, page, sort, refreshKey]);
  const sortedRows = useMemo(
    () =>
      [...rows].sort((a, b) =>
        sort === "name"
          ? a.course_name.localeCompare(b.course_name)
          : sort === "reverse"
            ? b.course_name.localeCompare(a.course_name)
            : sort === "oldest"
              ? Number(a.course_id) - Number(b.course_id)
              : Number(b.course_id) - Number(a.course_id),
      ),
    [rows, sort],
  );
  async function joinSpecific(courseCode) {
    setError("");
    try {
      await api.joinCourse(String(courseCode).trim().toUpperCase());
      onNotice("You joined the course. It is now available on Home.");
      await onJoined?.();
      const r = await api.discoverCourses(query, page, 20, sort);
      setRows(r.courses || []);
      setPagination(r.pagination || { page, total: 0, total_pages: 1 });
    } catch (e) {
      setError(e.message);
    }
  }
  async function joinCode(e) {
    e.preventDefault();
    await joinSpecific(code);
    setCode("");
  }
  return (
    <div className="page-content">
      <div className="section-heading">
        <div>
          <h2>{student ? "Find a course" : "My courses"}</h2>
          <p>
            {student
              ? "Search by course code, course name, or instructor."
              : "Create and manage the courses you teach."}
          </p>
        </div>
        {!student && (
          <button className="button button-primary" onClick={onCreateCourse}>
            ＋ Create course
          </button>
        )}
      </div>
      {student && (
        <form className="join-course-panel" onSubmit={joinCode}>
          <div>
            <strong>Join with a course code</strong>
            <small>Ask your instructor for the course code.</small>
          </div>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="e.g. MH-AB12CD"
            aria-label="Course code"
            required
          />
          <button className="button button-primary">Join course</button>
        </form>
      )}
      <div className="list-toolbar">
        <label className="field-label list-search">
          Search courses
          <input
            value={query}
            onChange={(e) => {
              setPage(1);
              setQuery(e.target.value);
            }}
            placeholder={
              student
                ? "Course code, name, or instructor"
                : "Course code or course name"
            }
          />
        </label>
        <label className="field-label sort-field">
          Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name A–Z</option>
            <option value="reverse">Name Z–A</option>
          </select>
        </label>
        <div className="layout-switch" aria-label="Choose layout">
          <button
            className={layout === "grid" ? "selected" : ""}
            onClick={() => setLayout("grid")}
            type="button"
          >
            ▦ Grid
          </button>
          <button
            className={layout === "list" ? "selected" : ""}
            onClick={() => setLayout("list")}
            type="button"
          >
            ☷ List
          </button>
        </div>
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      {busy ? (
        <div className="loading-row">Loading courses…</div>
      ) : sortedRows.length ? (
        <div
          className={
            layout === "grid" ? "course-grid" : "course-grid course-list-layout"
          }
        >
          {sortedRows.map((course, i) => (
            <CourseCard
              key={course.course_id}
              course={course}
              index={i}
              role={student ? "student" : "instructor"}
              onOpen={() => onOpenCourse(course)}
              onJoin={() => joinSpecific(course.course_code)}
              onEdit={() => onEditCourse(course)}
              onDelete={() => onDeleteCourse(course)}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <div className="empty-icon">▦</div>
          <h3>{student ? "No matching courses" : "No courses yet"}</h3>
          <p>
            {student
              ? "Try another search or ask your instructor for the correct course code."
              : "Create your first course to start sharing materials."}
          </p>
        </div>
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
