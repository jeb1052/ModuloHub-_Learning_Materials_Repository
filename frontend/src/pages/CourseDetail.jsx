// COMPONENT CONNECTION GUIDE
// Course detail page: displays one selected course and its modules. App.jsx passes the selected course and action callbacks. Module data comes from modules.php through api.js; downloads are streamed by downloads.php.
// COURSE DETAILS PAGE
// Shows one selected course and its related modules/enrollment actions.
// It requests data through api.js; PHP checks the session and permissions before reading/writing MySQL.
import { useEffect, useState } from "react";
import { api } from "../api";
import ModuleList from "../components/ModuleList";
import Pagination from "../components/Pagination";
export default function CourseDetail({
  course,
  user,
  onBack,
  onUpload,
  onDownload,
  onReplace,
  onDelete,
  refreshKey = 0,
  targetModuleId = null,
  targetModuleTitle = "",
}) {
  const instructor = user.role === "instructor";
  const sortKey = `modulohub.course.${course.course_id}.modules.sort`;
  const [modules, setModules] = useState([]),
    [students, setStudents] = useState([]),
    [query, setQuery] = useState(""),
    [layout, setLayout] = useState("list"),
    [sort, setSortState] = useState(
      () => localStorage.getItem(sortKey) || "newest",
    );
  const setSort = (value) => {
    setSortState(value);
    localStorage.setItem(sortKey, value);
  };
  const [studentTotal, setStudentTotal] = useState(0),
    [studentSearch, setStudentSearch] = useState(""),
    [studentPage, setStudentPage] = useState(1),
    [studentPagination, setStudentPagination] = useState({
      page: 1,
      total: 0,
      total_pages: 1,
    }),
    [pagination, setPagination] = useState({
      page: 1,
      total: 0,
      total_pages: 1,
    }),
    [page, setPage] = useState(1),
    [busy, setBusy] = useState(true),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    setBusy(true);
    Promise.all([
      api.modules(course.course_id, query, page, 20, sort),
      instructor
        ? api.enrollments(course.course_id, studentPage, 20, studentSearch)
        : Promise.resolve({ enrollments: [] }),
    ])
      .then(([m, e]) => {
        if (live) {
          setModules(m.modules || []);
          setPagination(m.pagination || { page, total: 0, total_pages: 1 });
          setStudents(e.enrollments || []);
          setStudentTotal(Number(e.pagination?.total) || 0);
          setStudentPagination(
            e.pagination || { page: studentPage, total: 0, total_pages: 1 },
          );
        }
      })
      .catch((err) => {
        if (live) setError(err.message);
      })
      .finally(() => {
        if (live) setBusy(false);
      });
    return () => {
      live = false;
    };
  }, [
    course.course_id,
    page,
    instructor,
    refreshKey,
    query,
    studentPage,
    studentSearch,
    sort,
  ]);
  useEffect(() => {
    if (targetModuleTitle) {
      setQuery(targetModuleTitle);
      setPage(1);
    }
  }, [targetModuleTitle]);
  useEffect(() => {
    if (!targetModuleId || busy || !modules.length) return;
    const target = document.getElementById(`module-${targetModuleId}`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.classList.add("module-notification-focus");
    }
  }, [targetModuleId, busy, modules]);
  const sortedModules =
    sort === "newest" || sort === "oldest"
      ? modules
      : [...modules].sort((a, b) =>
          sort === "name"
            ? a.title.localeCompare(b.title)
            : sort === "downloads"
              ? Number(b.download_count) - Number(a.download_count)
              : Number(a.week_number) - Number(b.week_number),
        );
  return (
    <div className="page-content course-detail-page">
      <button className="back-link" onClick={onBack}>
        ← Back to {instructor ? "your courses" : "Home"}
      </button>
      <section className="course-detail-header">
        <div>
          <span className="eyebrow">{course.course_code || "COURSE"}</span>
          <h2>{course.course_name}</h2>
          <p>{course.description || "No course description has been added."}</p>
          <div className="detail-instructor">
            <span className="instructor-avatar">
              {(course.instructor_name || user.name || "I")
                .slice(0, 1)
                .toUpperCase()}
            </span>
            <span>
              <small>INSTRUCTOR</small>
              <strong>{course.instructor_name || user.name}</strong>
            </span>
          </div>
        </div>
        {instructor && (
          <button className="button button-primary" onClick={onUpload}>
            ＋ Upload module
          </button>
        )}
      </section>
      {instructor && (
        <section className="roster-section">
          <div className="section-heading">
            <div>
              <h3>Enrolled students</h3>
              <p>{studentTotal} students enrolled in this course</p>
            </div>
          </div>
          <label className="field-label roster-search">
            Search enrolled students
            <input
              value={studentSearch}
              onChange={(e) => {
                setStudentPage(1);
                setStudentSearch(e.target.value);
              }}
              placeholder="Student name, ID, or email"
            />
          </label>
          {students.length ? (
            <div className="table-card">
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Student ID</th>
                      <th>Modules downloaded</th>
                      <th>Download status</th>
                      <th>Last download</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((s) => {
                      const downloaded = Number(s.downloaded_materials) || 0;
                      const total = Number(s.total_materials) || 0;
                      const complete = total > 0 && downloaded >= total;
                      return (
                        <tr key={s.student_id}>
                          <td>
                            <strong>{s.student_name}</strong>
                            <small className="cell-subtitle">{s.email}</small>
                          </td>
                          <td>{s.student_number || "—"}</td>
                          <td>
                            <strong>
                              {downloaded} / {total}
                            </strong>
                            <div className="roster-progress">
                              <i
                                style={{
                                  width: `${total ? Math.min(100, (downloaded / total) * 100) : 0}%`,
                                }}
                              />
                            </div>
                          </td>
                          <td>
                            <span
                              className={`status-pill ${downloaded > 0 ? "status-done" : "status-pending"}`}
                            >
                              {downloaded > 0
                                ? complete
                                  ? "Downloaded all"
                                  : "Downloaded some"
                                : "Not downloaded"}
                            </span>
                          </td>
                          <td>{s.last_downloaded_at || "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="empty-state roster-empty">
              <h3>No students enrolled yet</h3>
              <p>
                Share the course code <strong>{course.course_code}</strong> so
                students can find and join this course.
              </p>
            </div>
          )}
          <Pagination
            page={studentPage}
            totalPages={Number(studentPagination.total_pages) || 1}
            total={Number(studentPagination.total) || 0}
            onChange={setStudentPage}
            disabled={busy}
          />
        </section>
      )}
      <section className="course-materials-section">
        <div className="section-heading">
          <div>
            <h3>Modules</h3>
            <p>
              {instructor
                ? "Manage and replace the modules shared with your students."
                : "Download the modules shared by your instructor."}
            </p>
          </div>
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
              placeholder="Search original filenames"
            />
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
              type="button"
              className={layout === "grid" ? "selected" : ""}
              onClick={() => setLayout("grid")}
            >
              ▦ Grid
            </button>
            <button
              type="button"
              className={layout === "list" ? "selected" : ""}
              onClick={() => setLayout("list")}
            >
              ☷ List
            </button>
          </div>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        {busy ? (
          <div className="loading-row">Loading course…</div>
        ) : (
          <ModuleList
            modules={sortedModules}
            role={user.role}
            onDownload={onDownload}
            onEdit={onReplace}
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
      </section>
    </div>
  );
}
