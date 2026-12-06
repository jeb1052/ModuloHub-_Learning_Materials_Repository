// COMPONENT CONNECTION GUIDE
// History/monitoring view: displays download records supplied by App.jsx. The data comes from api.downloads() -> downloads.php -> MySQL. Role-specific filtering must happen in PHP, not only in the UI.
// DOWNLOAD HISTORY PAGE
// Displays the signed-in student's previous download records.
// The page calls api.js; downloads.php checks the session and reads history from MySQL.
import { useEffect, useState } from "react";
import { api } from "../api";
import Pagination from "../components/Pagination";
export default function History({ user, courses = [] }) {
  const instructor = user.role === "instructor";
  const sortKey = instructor
    ? "modulohub.instructorDownloads.sort"
    : "modulohub.studentDownloads.sort";
  const [courseId, setCourseId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSortState] = useState(
    () => localStorage.getItem(sortKey) || "newest",
  );
  const setSort = (value) => {
    setSortState(value);
    localStorage.setItem(sortKey, value);
  };
  const [students, setStudents] = useState([]);
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    total: 0,
    total_pages: 1,
  });
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!instructor) return;
    let live = true;
    setStudents([]);
    setStudentId("");
    if (courseId) {
      api
        .enrollments(courseId, 1, 100)
        .then((r) => {
          if (live) setStudents(r.enrollments || []);
        })
        .catch((e) => {
          if (live) setError(e.message);
        });
    }
    return () => {
      live = false;
    };
  }, [courseId, instructor]);
  useEffect(() => {
    let live = true;
    setBusy(true);
    const request = instructor
      ? api.downloads(courseId, studentId, page, 20, search, sort)
      : api.downloads("", "", page, 20, search, sort);
    request
      .then((r) => {
        if (live) {
          setRows(r.downloads || []);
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
  }, [instructor, courseId, studentId, page, search, sort]);
  function changeCourse(v) {
    setCourseId(v);
    setStudentId("");
    setPage(1);
  }
  return (
    <div className="page-content">
      <div className="section-heading">
        <div>
          <h2>{instructor ? "Download monitoring" : "Download history"}</h2>
          <p>
            {instructor
              ? "Filter download records by course and enrolled student."
              : "Your previous module downloads."}
          </p>
        </div>
      </div>
      {instructor && (
        <div className="monitor-filters">
          <label className="field-label">
            Course
            <select
              value={courseId}
              onChange={(e) => changeCourse(e.target.value)}
            >
              <option value="">All your courses</option>
              {courses.map((c) => (
                <option key={c.course_id} value={c.course_id}>
                  {c.course_name} ({c.course_code})
                </option>
              ))}
            </select>
          </label>
          <label className="field-label">
            Enrolled student
            <select
              value={studentId}
              onChange={(e) => {
                setStudentId(e.target.value);
                setPage(1);
              }}
              disabled={!courseId}
            >
              <option value="">All enrolled students</option>
              {students.map((s) => (
                <option key={s.student_id} value={s.student_id}>
                  {s.student_name} · {s.student_number}
                </option>
              ))}
            </select>
          </label>
          <button
            className="button button-light filter-reset"
            onClick={() => {
              changeCourse("");
              setPage(1);
            }}
          >
            Clear filters
          </button>
        </div>
      )}
      <div className="list-toolbar">
        <label className="field-label list-search">
          Search download records
          <input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder={
              instructor
                ? "Student, student ID, module, or course"
                : "Module or course"
            }
          />
        </label>
        <label className="field-label sort-field">
          Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="material">Module name</option>
          </select>
        </label>
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      {busy ? (
        <div className="loading-row">Loading download records…</div>
      ) : (
        <div className="table-card">
          {instructor && (
            <div className="table-heading">
              <b>Student download records</b>
              <small>{pagination.total || 0} matching records</small>
            </div>
          )}
          <div className="table-scroll">
            <table>
              <thead>
                {instructor ? (
                  <tr>
                    <th>Student name</th>
                    <th>Student ID</th>
                    <th>Module</th>
                    <th>Course</th>
                    <th>Downloaded at</th>
                  </tr>
                ) : (
                  <tr>
                    <th>Module</th>
                    <th>Course</th>
                    <th>Week</th>
                    <th>Downloaded at</th>
                  </tr>
                )}
              </thead>
              <tbody>
                {rows.map((d) =>
                  instructor ? (
                    <tr key={d.download_id}>
                      <td>
                        <strong>{d.student_name}</strong>
                      </td>
                      <td>{d.student_number || "—"}</td>
                      <td>
                        <strong>{d.title}</strong>
                        {Number(d.is_older_version) === 1 && (
                          <small className="history-version-note">
                            Updated to: {d.current_title}
                          </small>
                        )}
                      </td>
                      <td>{d.course_name}</td>
                      <td>{d.downloaded_at}</td>
                    </tr>
                  ) : (
                    <tr key={d.download_id}>
                      <td>
                        <strong>{d.title}</strong>
                        {Number(d.is_older_version) === 1 && (
                          <small className="history-version-note">
                            Updated to: {d.current_title}
                          </small>
                        )}
                      </td>
                      <td>{d.course_name}</td>
                      <td>Week {d.week_number}</td>
                      <td>{d.downloaded_at}</td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
          {!rows.length && (
            <div className="empty-state">
              <h3>
                {instructor
                  ? "No matching downloads"
                  : "No download records yet"}
              </h3>
              <p>
                {instructor
                  ? "Try another course or student filter."
                  : "Your downloaded materials will appear here."}
              </p>
            </div>
          )}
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
