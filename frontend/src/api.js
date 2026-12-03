/**
 * FILE: frontend/src/api.js
 * PURPOSE: The one place where React sends HTTP requests to the PHP API.
 *
 * FOLLOW A LOGIN REQUEST:
 * 1. Login.jsx calls the onLogin prop supplied by App.jsx.
 * 2. App.jsx calls api.login() from this file.
 * 3. api.login() calls request(), which sends POST /api/auth.php.
 * 4. api/auth.php checks the account through _db.php and MySQL.
 * 5. PHP sends JSON back. request() converts that JSON into a JavaScript object.
 * 6. App.jsx receives the object and updates React state, so the screen changes.
 *
 * IMPORTANT:
 * - React runs in the visitor's browser. It must never contain database passwords.
 * - PHP runs on the server. PHP is the part that connects to MySQL.
 * - API_BASE is a relative URL. The website and API are expected to share a domain
 *   and the PHP endpoints are expected to be available under /api.
 */
// This is the common beginning of every PHP API URL.
// Example: `${API_BASE}/auth.php` becomes `/api/auth.php`.
const API_BASE = "/api";
/**
 * Send one request to a PHP endpoint and return its JSON response.
 *
 * @param {string} endpoint - PHP filename, for example "auth.php".
 * @param {object} options - fetch options such as method, headers, and body.
 * @returns {Promise<object>} - The JSON object returned by PHP.
 */
async function request(endpoint, options = {}) {
    // FormData is used for file uploads. Normal JSON requests use JSON.stringify().
    // The browser must create the multipart boundary for FormData itself.
    const isForm = options.body instanceof FormData;
    // fetch() sends the HTTP request from the browser to the PHP server.
    const response = await fetch(`${API_BASE}/${endpoint}`, {
        // Include the PHP session cookie. Without this, protected endpoints may
        // treat the visitor as logged out even after a successful login.
        credentials: "include",
        // Keep the caller's method/body and other fetch options.
        ...options,
        // JSON requests need Content-Type. FormData requests must not set this
        // header manually because the browser adds its required boundary value.
        headers: {
            ...(isForm ? {} : { "Content-Type": "application/json" }),
            ...options.headers,
        },
    });
    // Read the response as text first. This lets us detect HTML/PHP error pages
    // instead of incorrectly assuming every server response is valid JSON.
    const raw = await response.text();
    // Start with no parsed response. It remains null if the server sends no body.
    let data = null;
    // A successful JSON response normally contains text, so parse it here.
    if (raw.trim()) {
        try {
            // Convert JSON text from PHP into a JavaScript object.
            data = JSON.parse(raw);
        }
        catch {
            // A PHP fatal error may return an HTML page. Show a useful error
            // instead of allowing JSON.parse() to fail with an unclear message.
            const preview = raw.replace(/\s+/g, " ").slice(0, 140);
            throw new Error(`API ${endpoint} returned a non-JSON response ` +
                `(HTTP ${response.status}). Check PHP errors. ${preview}`);
        }
    }
    // response.ok is true for HTTP status codes 200-299.
    // For example, 401 means not logged in and 500 means a server-side failure.
    if (!response.ok) {
        throw new Error(data?.message || `Request failed (${response.status})`);
    }
    // All normal API endpoints in this project are expected to return an object.
    if (!data || typeof data !== "object") {
        throw new Error(`API ${endpoint} returned an empty response.`);
    }
    // Return the parsed data to the page or App.jsx function that called this helper.
    return data;
}
/**
 * Prepare a JavaScript object as a JSON request body.
 *
 * Example:
 * json("POST", { email, password }) creates:
 * { method: "POST", body: "{\"email\":...}" }
 *
 * PHP reads this body using file_get_contents("php://input") in _rules.php.
 */
const json = (method, body) => ({
    method,
    body: JSON.stringify(body),
});
// Each method below is a named shortcut used by App.jsx or a page component.
// The method name is on the left; the PHP endpoint and HTTP method are on the right.
export const api = {
    // GET /api/auth.php: ask PHP whether the browser already has a valid session.
    currentUser: () => request("auth.php"),
    // POST /api/auth.php: send the login identifier and password to PHP.
    login: (email, password) => request("auth.php", json("POST", { email, password })),
    // DELETE /api/auth.php: ask PHP to destroy the current login session.
    logout: () => request("auth.php", { method: "DELETE" }),
    // POST /api/register.php: create a student or instructor account.
    register: (payload) => request("register.php", json("POST", payload)),
    // GET /api/courses.php: get courses visible to the signed-in user.
    // URL parameters control search, page number, page size, and sort order.
    courses: (search = "", page = 1, limit = 20, sort = "newest") => request(`courses.php?page=${page}&limit=${limit}` +
        `&sort=${encodeURIComponent(sort)}` +
        `&search=${encodeURIComponent(search)}`),
    // GET /api/courses.php?discover=1: get courses a student can discover/join.
    discoverCourses: (search = "", page = 1, limit = 20, sort = "newest") => request(`courses.php?discover=1&page=${page}&limit=${limit}` +
        `&sort=${encodeURIComponent(sort)}` +
        `&search=${encodeURIComponent(search)}`),
    // POST /api/courses.php: create a course. PHP checks instructor permissions.
    createCourse: (course_name, description) => request("courses.php", json("POST", { course_name, description })),
    // PUT /api/courses.php: update an existing course.
    updateCourse: (course_id, course_name, description) => request("courses.php", json("PUT", { course_id, course_name, description })),
    // DELETE /api/courses.php: delete a course after PHP checks ownership/role.
    deleteCourse: (course_id) => request("courses.php", json("DELETE", { course_id })),
    // GET /api/modules.php: list modules, optionally filtered by course and search.
    modules: (courseId = "", search = "", page = 1, limit = 20, sort = "newest") => request(`modules.php?page=${page}&limit=${limit}&sort=${encodeURIComponent(sort)}` +
        `${courseId ? `&course_id=${courseId}` : ""}` +
        `&search=${encodeURIComponent(search)}`),
    // POST /api/modules.php: upload files. FormData carries the file bytes.
    uploadModule: (formData) => request("modules.php", { method: "POST", body: formData }),
    // PUT /api/modules.php: change a module's week number.
    updateModule: (module_id, week_number) => request("modules.php", json("PUT", { module_id, week_number })),
    // DELETE /api/modules.php: remove a module.
    deleteModule: (module_id) => request("modules.php", json("DELETE", { module_id })),
    // GET /api/enrollments.php: list course enrollments for the current user/role.
    enrollments: (courseId = "", page = 1, limit = 100, search = "") => request(`enrollments.php?page=${page}&limit=${limit}` +
        `${courseId ? `&course_id=${courseId}` : ""}` +
        `&search=${encodeURIComponent(search)}`),
    // POST /api/enrollments.php: student joins a course using its course code.
    joinCourse: (course_code) => request("enrollments.php", json("POST", { course_code })),
    // DELETE /api/enrollments.php: student leaves a course.
    leaveCourse: (enrollment_id) => request("enrollments.php", json("DELETE", { enrollment_id })),
    // GET /api/downloads.php: get download history/summary information.
    downloads: (courseId = "", studentId = "", page = 1, limit = 20, search = "", sort = "newest") => request(`downloads.php?page=${page}&limit=${limit}` +
        `${courseId ? `&course_id=${courseId}` : ""}` +
        `${studentId ? `&student_id=${studentId}` : ""}` +
        `&search=${encodeURIComponent(search)}` +
        `&sort=${encodeURIComponent(sort)}`),
    // GET /api/notifications.php: retrieve notifications for the current student.
    notifications: () => request("notifications.php"),
    // PUT /api/notifications.php: mark one notification as read.
    markNotificationRead: (notification_id) => request("notifications.php", json("PUT", { notification_id })),
    /**
     * Download a module file. This is different from request() because the server
     * returns file bytes, not a JSON object.
     *
     * Flow: user clicks Download -> App.jsx calls this method -> PHP checks access,
     * records the download, and streams the file -> browser saves the file.
     */
    downloadFile: async (moduleId) => {
        // Ask PHP for the file belonging to this module ID.
        const response = await fetch(`${API_BASE}/downloads.php?module_id=${moduleId}`, { credentials: "include" });
        // If PHP rejects the request, try to read its JSON error message.
        if (!response.ok) {
            let message = "Unable to download file.";
            try {
                const errorData = await response.json();
                message = errorData.message || message;
            }
            catch {
                // The response may not be JSON (for example, a server error page).
            }
            throw new Error(message);
        }
        // PHP sends the original filename in the Content-Disposition header.
        const disposition = response.headers.get("Content-Disposition") || "";
        // UTF-8 filename form supports filenames containing non-English characters.
        const encodedFilename = disposition.match(/filename\*=UTF-8''([^;]+)/i);
        // Plain filename form is used as a fallback for simpler server headers.
        const plainFilename = disposition.match(/filename="?([^";]+)"?/i);
        // Prefer UTF-8 filename, then plain filename, then a generic fallback.
        const filename = encodedFilename
            ? decodeURIComponent(encodedFilename[1])
            : plainFilename?.[1] || "download";
        // Convert the response bytes into a Blob that the browser can save.
        const fileBlob = await response.blob();
        // Create a temporary browser URL pointing to the downloaded Blob.
        const fileUrl = URL.createObjectURL(fileBlob);
        // Create an invisible link and configure its download filename.
        const link = document.createElement("a");
        link.href = fileUrl;
        link.download = filename;
        // Add, click, and remove the link to trigger the browser download.
        document.body.appendChild(link);
        link.click();
        link.remove();
        // Release the temporary URL after the browser has started the download.
        window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
    },
};
