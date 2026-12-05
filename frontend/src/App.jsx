/*
 * FILE GUIDE — THE MAIN FRONTEND CONTROLLER
 *
 * 1. IMPORTS: The first lines bring in React hooks, the API helper, and the page/components.
 *    App.jsx does not write SQL and does not connect to MySQL. It only coordinates the browser UI.
 *
 * 2. STATE: useState stores information that can change while the user works: signed-in user,
 *    current page, courses, modules, downloads, notifications, and open dialogs. Calling a setter
 *    asks React to redraw the affected screen with the new value.
 *
 * 3. loadData(): This is the refresh bridge. It calls api.js functions. api.js sends HTTP requests
 *    to PHP endpoints. PHP checks the session, runs SQL through _db.php, and returns JSON. The
 *    setState calls below put that JSON into the page so React can display it.
 *
 * 4. useEffect(): The first effect asks auth.php whether a PHP session already exists. The next
 *    effect loads the signed-in user's data. This is why a page refresh can keep a user signed in.
 *
 * 5. ACTION FUNCTIONS: login/register/logout and the course/module functions respond to clicks.
 *    They call api.js, wait for the server response, then update React state or show a message.
 *
 * 6. RENDER: The final return chooses which page component to show. Props such as onDownload and
 *    onDelete pass actions down to child components. A child calls the prop; App.jsx calls api.js.
 *
 * FOLLOW THE REQUEST: Page/component -> callback prop -> App.jsx action -> api.js -> /api/*.php
 * -> _auth.php/_rules.php/_db.php -> MySQL -> JSON -> api.js -> App.jsx state -> screen.
 */
// MAIN FRONTEND APPLICATION
// Owns the top-level screen flow: session check, login/register, navigation, and role-based pages.
// It imports page components and calls frontend/src/api.js. That file sends HTTP requests to PHP.
// PHP performs database operations and returns JSON for React to display.
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./api";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import Modal from "./components/Modal";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Courses from "./pages/Courses";
import Materials from "./pages/Materials";
import History from "./pages/History";
import CourseDetail from "./pages/CourseDetail";
// App owns the signed-in session and shared data so successful actions update every visible page.
export default function App() {
  // -------------------------------------------------------------------------
  // 1. SHARED APPLICATION STATE
  // -------------------------------------------------------------------------
  // user is null when nobody is signed in. After login, PHP returns a user object
  // and setUser() stores it here. The role controls which screens/actions are shown.
  const [user, setUser] = useState(null);

  // checking is true while currentUser() asks PHP whether a session already exists.
  // This prevents the login screen from flashing before the session check finishes.
  const [checking, setChecking] = useState(true);

  // busy controls actions such as saving a course or uploading a module.
  const [busy, setBusy] = useState(false);

  // loginBusy controls the login/register button while the API request is running.
  const [loginBusy, setLoginBusy] = useState(false);

  // page stores the name of the screen currently selected in the sidebar.
  const [page, setPage] = useState("dashboard");

  // These arrays hold records returned by PHP endpoints. They are React state,
  // so updating them causes the visible page to redraw with the latest data.
  const [courses, setCourses] = useState([]);
  const [modules, setModules] = useState([]);
  const [downloads, setDownloads] = useState([]);
  const [notifications, setNotifications] = useState([]);

  // Instructor-only data: enrolled students and download summary information.
  const [students, setStudents] = useState([]);
  const [downloadSummary, setDownloadSummary] = useState([]);

  // dataVersion is increased after refreshing data. Child pages use it as a
  // refreshKey prop when they need to know that shared data has changed.
  const [dataVersion, setDataVersion] = useState(0);

  // selectedCourse stores the course opened by the user. The CourseDetail page
  // receives this object through its course prop.
  const [selectedCourse, setSelectedCourse] = useState(null);

  // These values help a notification open the exact module mentioned in it.
  const [targetModuleId, setTargetModuleId] = useState(null);
  const [targetModuleTitle, setTargetModuleTitle] = useState("");

  // modal is null when no dialog is open. Otherwise it stores the dialog type
  // and the values currently entered in the course/module form.
  const [modal, setModal] = useState(null);

  // error displays a problem returned by the API or caught in a frontend action.
  const [error, setError] = useState("");

  // notice displays a temporary success message after an action completes.
  const [notice, setNotice] = useState("");

  // Remember the last course/week selected for uploads so the next upload form
  // can reuse those choices instead of making the instructor select them again.
  const [uploadPrefs, setUploadPrefs] = useState({
    courseId: "",
    week: "1",
  });

  // -------------------------------------------------------------------------
  // 2. LOAD DATA FROM THE API
  // -------------------------------------------------------------------------
  // This function is the main refresh bridge between React and the backend.
  // It calls api.js. api.js sends HTTP requests. PHP checks the session, queries
  // MySQL, and returns JSON. The state setters below store that JSON in React.
  const loadData = useCallback(async () => {
    // Do not request private records until PHP has identified the signed-in user.
    if (!user) {
      return;
    }

    // These requests are needed by both students and instructors.
    const tasks = [
      api.courses("", 1, 100),
      api.modules("", "", 1, 100),
      api.downloads("", "", 1, 100),
    ];

    // Students need notifications. Instructors need their enrollment list.
    // The role decides which fourth API request is added to the group.
    if (user.role === "student") {
      tasks.push(api.notifications());
    } else {
      tasks.push(api.enrollments("", 1, 100));
    }

    // Promise.all waits until every request in tasks has completed.
    // result[0], result[1], etc. follow the same order as the tasks array.
    const result = await Promise.all(tasks);

    // Store the course list. Use [] if the API did not return an array.
    setCourses(Array.isArray(result[0]?.courses) ? result[0].courses : []);

    // Store the module list returned by modules.php.
    setModules(Array.isArray(result[1]?.modules) ? result[1].modules : []);

    // Store download records returned by downloads.php.
    setDownloads(
      Array.isArray(result[2]?.downloads) ? result[2].downloads : [],
    );

    if (user.role === "student") {
      // The fourth result is the student's notification response.
      setNotifications(
        Array.isArray(result[3]?.notifications) ? result[3].notifications : [],
      );

      // These instructor-only arrays should be empty for a student session.
      setStudents([]);
      setDownloadSummary([]);
    } else {
      // Instructors do not use the student notification list in this screen.
      setNotifications([]);

      // The fourth result is the instructor's enrollment response.
      setStudents(
        Array.isArray(result[3]?.enrollments) ? result[3].enrollments : [],
      );

      // The downloads endpoint also returns an instructor summary.
      setDownloadSummary(
        Array.isArray(result[2]?.summary) ? result[2].summary : [],
      );
    }

    // Tell child components that fresh shared data has been loaded.
    setDataVersion((version) => version + 1);
  }, [user]);

  // On first render, ask auth.php whether the browser still has a valid PHP session.
  // api.currentUser() sends GET /api/auth.php. The PHP session cookie is included by api.js.
  useEffect(() => {
    api
      .currentUser()
      .then((response) => setUser(response.user || null))
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  // When user changes from null to a real user, load that user's application data.
  // loadData is a dependency because it is created with useCallback above.
  useEffect(() => {
    if (user) {
      loadData().catch((requestError) => setError(requestError.message));
    }
  }, [user, loadData]);

  // -------------------------------------------------------------------------
  // 3. SMALL UI HELPERS
  // -------------------------------------------------------------------------
  // Show a success message, then clear it after four seconds.
  const showNotice = useCallback((message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 4000);
  }, []);

  // -------------------------------------------------------------------------
  // 4. LOGIN, REGISTRATION, AND LOGOUT
  // -------------------------------------------------------------------------
  // Login.jsx calls this function through its onLogin prop.
  // This function calls api.login(); api.js sends POST /api/auth.php.
  async function login(identifier, password) {
    setLoginBusy(true);
    setError("");

    try {
      const response = await api.login(identifier, password);
      setUser(response.user);
      setPage("dashboard");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoginBusy(false);
    }
  }

  // Login.jsx calls this function through its onRegister prop.
  // api.register() sends POST /api/register.php, where PHP hashes the password
  // and inserts the new account into the users table.
  async function register(data) {
    setLoginBusy(true);
    setError("");

    try {
      await api.register(data);
      showNotice("Account created. You can now sign in.");
      return true;
    } catch (requestError) {
      setError(requestError.message);
      throw requestError;
    } finally {
      setLoginBusy(false);
    }
  }

  // Ask PHP to destroy the session, then clear private data from this browser.
  // Clearing React state is important: the next user must not see the previous user's data.
  async function logout() {
    try {
      await api.logout();
    } catch (requestError) {
      setError(requestError.message);
    }

    setUser(null);
    setCourses([]);
    setModules([]);
    setDownloads([]);
    setNotifications([]);
    setStudents([]);
    setDownloadSummary([]);
    setSelectedCourse(null);
    setPage("dashboard");
  }

  // -------------------------------------------------------------------------
  // 5. NAVIGATION AND MODAL SETUP
  // -------------------------------------------------------------------------
  // Open a course detail screen and remember which course was selected.
  function openCourse(course) {
    setSelectedCourse(course);
    setPage("course");
    setError("");
  }

  // Prepare the course form. A null course means create; a course object means edit.
  function openCourseModal(course = null) {
    setError("");
    setModal({
      type: "course",
      record: course,
      name: course?.course_name || "",
      description: course?.description || "",
    });
  }

  // Prepare the upload form. When opened from a course page, use that course;
  // otherwise use the last upload choice or the first course in the course list.
  function openModuleModal(module = null) {
    setError("");

    const preferredCourse =
      page === "course" && selectedCourse
        ? String(selectedCourse.course_id)
        : uploadPrefs.courseId || String(courses[0]?.course_id || "");

    setModal({
      type: "module",
      record: module,
      courseId: String(module?.course_id || preferredCourse),
      week: String(module?.week_number || uploadPrefs.week || "1"),
      files: [],
    });
  }

  // Update the active modal field. Also remember course/week choices for the next upload.
  function updateUploadPreference(field, value) {
    setModal((oldModal) => ({ ...oldModal, [field]: value }));

    if (field === "courseId" || field === "week") {
      setUploadPrefs((oldPreferences) => ({
        ...oldPreferences,
        [field]: value,
      }));
    }
  }

  // -------------------------------------------------------------------------
  // 6. SAVE COURSE OR MODULE FORM
  // -------------------------------------------------------------------------
  // Modal.jsx calls this function when its form is submitted.
  // The modal type decides whether to call courses.php or modules.php.
  async function submitModal(event) {
    // Prevent the browser from reloading the whole React application.
    event.preventDefault();

    if (!modal) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      if (modal.type === "course") {
        // If record exists, update the course. Otherwise, create a new course.
        const result = modal.record
          ? await api.updateCourse(
              modal.record.course_id,
              modal.name.trim(),
              modal.description.trim(),
            )
          : await api.createCourse(modal.name.trim(), modal.description.trim());

        showNotice(
          modal.record
            ? "Course updated."
            : `Course created. Share code ${result.course.course_code} with students.`,
        );
      } else {
        // Do not send an upload request if the instructor selected no file.
        if (!modal.files?.length) {
          throw new Error("Choose at least one file.");
        }

        // Replacing an existing module accepts exactly one replacement file.
        if (modal.record && modal.files.length !== 1) {
          throw new Error("Replace one material at a time.");
        }

        // FormData is required for file uploads. JSON.stringify cannot carry file bytes.
        const formData = new FormData();

        if (modal.record) {
          // These fields tell modules.php that this request replaces a file.
          formData.append("action", "replace");
          formData.append("module_id", modal.record.module_id);
          formData.append("file", modal.files[0]);
        } else {
          // A new upload can contain multiple files under the files[] field name.
          modal.files.forEach((file) => formData.append("files[]", file));
        }

        // Attach the course and week values so PHP knows where to save the modules.
        formData.append("course_id", modal.courseId);
        formData.append("week_number", modal.week);

        // api.uploadModule() sends FormData to POST /api/modules.php.
        const response = await api.uploadModule(formData);
        showNotice(response.message || "Module saved.");
      }

      // Close the dialog and reload records so the screen shows the saved changes.
      setModal(null);
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  // -------------------------------------------------------------------------
  // 7. DELETE AND DOWNLOAD ACTIONS
  // -------------------------------------------------------------------------
  // Ask for confirmation before deleting a course. The PHP endpoint still checks
  // the signed-in role/ownership; hiding a button is not a security check.
  async function deleteCourse(course) {
    if (!window.confirm(`Delete ${course.course_name}?`)) {
      return;
    }

    try {
      await api.deleteCourse(course.course_id);
      showNotice("Course deleted.");

      if (selectedCourse?.course_id === course.course_id) {
        setSelectedCourse(null);
        setPage("dashboard");
      }

      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  // Delete a module by asking modules.php to remove its database record and stored file.
  async function deleteModule(module) {
    if (!window.confirm(`Delete ${module.title}?`)) {
      return;
    }

    try {
      await api.deleteModule(module.module_id);
      showNotice("Module deleted.");
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  // Download a module file through downloads.php, then refresh the download records.
  async function downloadModule(module) {
    try {
      await api.downloadFile(module.module_id);
      showNotice("Download started.");
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    }
  }
  const titles = {
    dashboard: user?.role === "student" ? "Home" : "Dashboard",
    courses: user?.role === "student" ? "Find courses" : "Courses",
    materials: "Modules",
    history: "Download history",
    monitor: "Download monitoring",
    notifications: "Notifications",
    course: selectedCourse?.course_name || "Course",
  };
  const visiblePage =
    page === "monitor" && user?.role !== "instructor"
      ? "dashboard"
      : page === "materials" && user?.role !== "instructor"
        ? "dashboard"
        : page;
  // The unread badge comes from the persistent read state returned by the API.
  const studentNotifications = notifications.filter(
    (n) => Number(n.is_read) === 0,
  ).length;
  function navigatePage(nextPage) {
    setPage(nextPage);
  }
  async function openNotification(notification) {
    try {
      await api.markNotificationRead(notification.notification_id);
      setNotifications((old) =>
        old.map((n) =>
          Number(n.notification_id) === Number(notification.notification_id)
            ? { ...n, is_read: 1 }
            : n,
        ),
      );
      const course = courses.find(
        (c) => Number(c.course_id) === Number(notification.course_id),
      );
      if (course) {
        setSelectedCourse(course);
        setTargetModuleId(Number(notification.module_id) || null);
        setTargetModuleTitle(
          notification.new_title || notification.module_title || "",
        );
        setPage("course");
      } else {
        await loadData();
        setPage("courses");
      }
    } catch (e) {
      setError(e.message);
    }
  }
  if (checking)
    return (
      <div className="center-screen">
        <div className="loader" />
        Loading ModuloHub…
      </div>
    );
  if (!user)
    return (
      <Login
        onLogin={login}
        onRegister={register}
        busy={loginBusy}
        error={error}
      />
    );
  return (
    <div className="app-shell">
      <Sidebar
        page={visiblePage}
        setPage={navigatePage}
        user={user}
        onLogout={logout}
        notificationCount={studentNotifications}
      />
      <main className="main-area">
        <Topbar
          title={titles[visiblePage] || "Home"}
          user={user}
          onLogout={logout}
          notificationCount={studentNotifications}
          onNotifications={() => navigatePage("notifications")}
        />
        {notice && <div className="toast">{notice}</div>}
        {error && (
          <div className="global-error">
            <span>{error}</span>
            <button onClick={() => setError("")}>×</button>
          </div>
        )}
        {visiblePage === "dashboard" && (
          <Dashboard
            user={user}
            courses={courses}
            students={students}
            downloadSummary={downloadSummary}
            downloads={downloads}
            onOpenCourse={openCourse}
            setPage={setPage}
          />
        )}
        {visiblePage === "courses" && (
          <Courses
            user={user}
            refreshKey={dataVersion}
            onOpenCourse={openCourse}
            onCreateCourse={() => openCourseModal()}
            onEditCourse={openCourseModal}
            onDeleteCourse={deleteCourse}
            onNotice={showNotice}
            onJoined={loadData}
          />
        )}
        {visiblePage === "course" && selectedCourse && (
          <CourseDetail
            course={selectedCourse}
            targetModuleId={targetModuleId}
            targetModuleTitle={targetModuleTitle}
            user={user}
            onBack={() =>
              setPage(user.role === "student" ? "dashboard" : "courses")
            }
            onUpload={() => openModuleModal()}
            onDownload={downloadModule}
            onReplace={openModuleModal}
            onDelete={deleteModule}
            refreshKey={dataVersion}
          />
        )}
        {visiblePage === "materials" && user.role === "instructor" && (
          <Materials
            user={user}
            courses={courses}
            onUpload={() => openModuleModal()}
            onDownload={downloadModule}
            onEdit={openModuleModal}
            onDelete={deleteModule}
            refreshKey={dataVersion}
          />
        )}
        {visiblePage === "history" && user.role === "student" && (
          <History user={user} downloads={downloads} />
        )}
        {visiblePage === "monitor" && user.role === "instructor" && (
          <History user={user} courses={courses} />
        )}

        {visiblePage === "notifications" && user.role === "student" && (
          <div className="page-content">
            <div className="section-heading">
              <div>
                <h2>Notifications</h2>
                <p>Recent material updates from your instructors.</p>
              </div>
              <button className="button button-light" onClick={() => loadData()}> Refresh </button>
            </div>

            {notifications.length ? (
              <div className="notification-list">
                {notifications.map((n) => (
                  <button
                    type="button"
                    className={`notification-item ${Number(n.is_read) === 0 ? "unread" : "read"}`}
                    key={n.notification_id}
                    onClick={() => openNotification(n)}
                  >
                    <span className="notification-dot" />
                    <div>
                      <strong>{n.message}</strong>
                      <small>
                        {n.course_name || "Course"} · {n.created_at}
                      </small>
                    </div>
                    <span className="notification-open">
                      {Number(n.is_read) === 0
                        ? "View update"
                        : "Open material"}{" "}
                      →
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <h3>No notifications</h3>
                <p>
                  Course material updates from your instructors will appear
                  here.
                </p>
              </div>
            )}
          </div>
        )}
      </main>

      <Sidebar
        mobile
        page={visiblePage}
        setPage={navigatePage}
        user={user}
        onLogout={logout}
        notificationCount={studentNotifications}
      />
      {modal && (
        <Modal
          title={
            modal.type === "course"
              ? modal.record
                ? "Edit course"
                : "Create a course"
              : modal.record
                ? "Replace module file"
                : "Upload modules"
          }
          onClose={() => setModal(null)}
          onSubmit={submitModal}
          busy={busy}
          submitLabel={
            modal.type === "module"
              ? modal.record
                ? "Replace file"
                : `Upload ${modal.files.length} file${modal.files.length === 1 ? "" : "s"}`
              : "Save changes"
          }
        >
          {error && <div className="alert alert-error">{error}</div>}
          {modal.type === "course" && (
            <>
              <label className="field-label">
                Course name
                <input
                  required
                  maxLength="150"
                  value={modal.name}
                  onChange={(e) => setModal({ ...modal, name: e.target.value })}
                  placeholder="e.g. Web Systems and Technologies"
                />
              </label>
              <label className="field-label">
                Description
                <textarea
                  rows="4"
                  value={modal.description}
                  onChange={(e) =>
                    setModal({ ...modal, description: e.target.value })
                  }
                  placeholder="What is this course about?"
                />
              </label>
              {modal.record && (
                <p className="form-note">
                  Course code: <strong>{modal.record.course_code}</strong>
                </p>
              )}
            </>
          )}
          {modal.type === "module" && (
            <>
              <label className="field-label">
                Course
                <select
                  required
                  value={modal.courseId}
                  onChange={(e) =>
                    updateUploadPreference("courseId", e.target.value)
                  }
                >
                  {courses.map((c) => (
                    <option key={c.course_id} value={c.course_id}>
                      {c.course_name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                Week number
                <input
                  required
                  type="number"
                  min="1"
                  value={modal.week}
                  onChange={(e) =>
                    updateUploadPreference("week", e.target.value)
                  }
                />
              </label>
              <div className="multi-file-fields">
                <span className="field-label">
                  {modal.record
                    ? "Choose replacement file"
                    : "Choose material files"}
                </span>
                {modal.files.map((file, index) => (
                  <div
                    className="selected-file-row"
                    key={`${index}-${file.name}`}
                  >
                    <span className="file-chip">{file.name}</span>
                    {!modal.record && (
                      <button
                        type="button"
                        className="text-action danger-text"
                        onClick={() =>
                          setModal((old) => ({
                            ...old,
                            files: old.files.filter((_, i) => i !== index),
                          }))
                        }
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
                <label className="file-input-label">
                  {modal.files.length ? "Select another file" : "Choose file"}
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip,.jpg,.jpeg,.png,.gif,.webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file)
                        setModal((old) => ({
                          ...old,
                          files: old.record ? [file] : [...old.files, file],
                        }));
                      e.target.value = "";
                    }}
                  />
                </label>
                <small className="field-help">
                  Original filenames are preserved. PDF, Office files, TXT, ZIP,
                  and common image formats · maximum 15 MB per file.
                </small>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
