// COMPONENT CONNECTION GUIDE
// Dashboard is a summary view. App.jsx passes already-loaded courses, students, and download records as props. The page formats and displays them; API/database work is performed earlier by App.jsx and PHP endpoints.
// DASHBOARD PAGE
// Presents a summary of the signed-in user's ModuloHub activity.
// Values are supplied by API-backed state; this component focuses on displaying the result.
// Student Home shows enrolled courses; instructor Dashboard gives a compact activity preview.
export default function Dashboard({
  user,
  courses = [],
  students = [],
  downloadSummary = [],
  downloads = [],
  onOpenCourse,
  setPage,
}) {
  const instructor = user.role === "instructor";
  if (!instructor) {
    return (
      <div className="page-content">
        <div className="section-heading home-heading">
          <div>
            <h2>Your courses</h2>
            <p>Choose a course to view its modules.</p>
          </div>
          <button
            className="button button-light"
            onClick={() => setPage("courses")}
          >
            Find a course
          </button>
        </div>
        {courses.length ? (
          <div className="course-grid">
            {courses.map((course, index) => (
              <article className="course-card" key={course.course_id}>
                <button
                  className={`course-cover ${["blue", "purple", "teal", "orange"][index % 4]}`}
                  onClick={() => onOpenCourse(course)}
                >
                  <span className="cover-course-name">
                    {course.course_name}
                  </span>
                </button>
                <div className="course-card-body">
                  <button
                    className="course-name"
                    onClick={() => onOpenCourse(course)}
                  >
                    {course.course_name}
                  </button>
                  <p>
                    {course.description ||
                      "No course description has been added."}
                  </p>
                  <div className="course-instructor">
                    <span className="instructor-avatar">
                      {(course.instructor_name || "I")
                        .slice(0, 1)
                        .toUpperCase()}
                    </span>
                    <span>
                      <small>INSTRUCTOR</small>
                      <strong>
                        {course.instructor_name || "Course instructor"}
                      </strong>
                    </span>
                  </div>
                  <div className="course-card-footer">
                    <button
                      className="text-action"
                      onClick={() => onOpenCourse(course)}
                    >
                      View course modules →
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h3>No courses on your Home yet</h3>
            <p>
              Find a course using its course code, then join to see its modules
              here.
            </p>
            <button
              className="button button-primary"
              onClick={() => setPage("courses")}
            >
              Find a course
            </button>
          </div>
        )}
      </div>
    );
  }
  const totalDownloads = downloadSummary.reduce(
    (sum, m) => sum + Number(m.download_count || 0),
    0,
  );
  const uniqueStudents = new Set(students.map((s) => String(s.student_id)))
    .size;
  const recent = downloads.slice(0, 5);
  return (
    <div className="page-content instructor-dashboard">
      <section className="welcome-banner dashboard-welcome">
        <div>
          <span className="eyebrow">INSTRUCTOR OVERVIEW</span>
          <h2>Welcome back, {user.name?.split(" ")[0] || "Instructor"} 👋</h2>
          <p>A quick snapshot of your courses and recent student activity.</p>
        </div>
        <div className="welcome-art">✦</div>
      </section>
      <section className="dashboard-stats">
        <article className="dashboard-stat">
          <span className="stat-symbol">▦</span>
          <small>Courses</small>
          <strong>{courses.length}</strong>
        </article>
        <article className="dashboard-stat">
          <span className="stat-symbol">♙</span>
          <small>Enrolled students</small>
          <strong>{uniqueStudents}</strong>
        </article>
        <article className="dashboard-stat">
          <span className="stat-symbol">↓</span>
          <small>Total downloads</small>
          <strong>{totalDownloads}</strong>
        </article>
      </section>
      <section className="dashboard-section dashboard-course-preview">
        <div className="section-heading">
          <div>
            <h2>Your courses</h2>
            <p>
              Open a course to see its students and individual download
              progress.
            </p>
          </div>
          <button
            className="button button-light"
            onClick={() => setPage("courses")}
          >
            Manage courses
          </button>
        </div>
        {courses.length ? (
          <div className="dashboard-course-grid">
            {courses.slice(0, 4).map((course) => {
              const roster = students.filter(
                (s) => Number(s.course_id) === Number(course.course_id),
              );
              const total = roster.reduce(
                (n, s) => n + Number(s.total_materials || 0),
                0,
              );
              const downloaded = roster.reduce(
                (n, s) => n + Number(s.downloaded_materials || 0),
                0,
              );
              const percent = total
                ? Math.min(100, Math.round((downloaded / total) * 100))
                : 0;
              return (
                <button
                  className="dashboard-course-card"
                  key={course.course_id}
                  onClick={() => onOpenCourse(course)}
                >
                  <span className="dashboard-course-icon">
                    {course.course_name?.[0]?.toUpperCase() || "C"}
                  </span>
                  <span className="dashboard-course-copy">
                    <strong>{course.course_name}</strong>
                    <small>
                      {roster.length} enrolled ·{" "}
                      {
                        downloadSummary.filter(
                          (m) =>
                            Number(m.course_id) === Number(course.course_id),
                        ).length
                      }{" "}
                      modules
                    </small>
                    <span className="activity-progress">
                      <i style={{ width: `${percent}%` }} />
                    </span>
                  </span>
                  <span className="dashboard-course-arrow">→</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <h3>No courses yet</h3>
            <p>Create a course from the Courses tab to get started.</p>
          </div>
        )}
      </section>
      <section className="dashboard-section">
        <div className="section-heading">
          <div>
            <h2>Recent student downloads</h2>
            <p>
              Latest activity preview. Open monitoring for the complete history.
            </p>
          </div>
          <button
            className="button button-light"
            onClick={() => setPage("monitor")}
          >
            View all activity
          </button>
        </div>
        {recent.length ? (
          <div className="table-card">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Module</th>
                    <th>Course</th>
                    <th>Downloaded at</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((d) => (
                    <tr key={d.download_id}>
                      <td>
                        <strong>{d.student_name || "Student"}</strong>
                        <small className="cell-subtitle">
                          {d.student_number || ""}
                        </small>
                      </td>
                      <td>{d.title}</td>
                      <td>{d.course_name}</td>
                      <td>{d.downloaded_at}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="empty-state">
            <h3>No download activity yet</h3>
            <p>Recent student downloads will appear here.</p>
          </div>
        )}
      </section>
    </div>
  );
}
