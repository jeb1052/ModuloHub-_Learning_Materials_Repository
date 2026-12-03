// FRONTEND -> BACKEND CONNECTION POINT.
// React pages import the api object below instead of writing fetch() everywhere.
// API_BASE is a relative URL: on the deployed site /api means this same domain's
// PHP folder. In local development, vite.config.js proxies /api to XAMPP.
// credentials: "include" sends the PHP session cookie so the API knows who logged in.
// JSON requests set Content-Type; FormData uploads do NOT set it manually because
// the browser must add the multipart boundary for PHP's $_FILES to work.
const API_BASE = "/api";
async function request(endpoint, options = {}) {
  const isForm = options.body instanceof FormData;
  const response = await fetch(`${API_BASE}/${endpoint}`, {
    credentials: "include", ...options,
    headers: { ...(isForm ? {} : { "Content-Type": "application/json" }), ...options.headers },
  });
  const raw = await response.text(); let data = null;
  if (raw.trim()) { try { data = JSON.parse(raw); } catch { throw new Error(`API ${endpoint} returned a non-JSON response (HTTP ${response.status}). Check PHP errors. ${raw.replace(/\s+/g," ").slice(0,140)}`); } }
  if (!response.ok) throw new Error(data?.message || `Request failed (${response.status})`);
  if (!data || typeof data !== "object") throw new Error(`API ${endpoint} returned an empty response.`);
  return data;
}
const json = (method, body) => ({ method, body: JSON.stringify(body) });
export const api = {
  currentUser: () => request("auth.php"), login: (email,password) => request("auth.php",json("POST",{email,password})), logout: () => request("auth.php",{method:"DELETE"}),
  register: (payload) => request("register.php",json("POST",payload)),
  courses: (search="",page=1,limit=20,sort="newest") => request(`courses.php?page=${page}&limit=${limit}&sort=${encodeURIComponent(sort)}&search=${encodeURIComponent(search)}`),
  discoverCourses: (search="",page=1,limit=20,sort="newest") => request(`courses.php?discover=1&page=${page}&limit=${limit}&sort=${encodeURIComponent(sort)}&search=${encodeURIComponent(search)}`),
  createCourse: (course_name,description) => request("courses.php",json("POST",{course_name,description})),
  updateCourse: (course_id,course_name,description) => request("courses.php",json("PUT",{course_id,course_name,description})),
  deleteCourse: (course_id) => request("courses.php",json("DELETE",{course_id})),
  modules: (courseId="",search="",page=1,limit=20,sort="newest") => request(`modules.php?page=${page}&limit=${limit}&sort=${encodeURIComponent(sort)}${courseId?`&course_id=${courseId}`:""}&search=${encodeURIComponent(search)}`),
  uploadModule: (formData) => request("modules.php",{method:"POST",body:formData}),
  updateModule: (module_id,week_number) => request("modules.php",json("PUT",{module_id,week_number})),
  deleteModule: (module_id) => request("modules.php",json("DELETE",{module_id})),
  enrollments: (courseId="",page=1,limit=100,search="") => request(`enrollments.php?page=${page}&limit=${limit}${courseId?`&course_id=${courseId}`:""}&search=${encodeURIComponent(search)}`),
  joinCourse: (course_code) => request("enrollments.php",json("POST",{course_code})),
  leaveCourse: (enrollment_id) => request("enrollments.php",json("DELETE",{enrollment_id})),
  downloads: (courseId="",studentId="",page=1,limit=20,search="",sort="newest") => request(`downloads.php?page=${page}&limit=${limit}${courseId?`&course_id=${courseId}`:""}${studentId?`&student_id=${studentId}`:""}&search=${encodeURIComponent(search)}&sort=${encodeURIComponent(sort)}`),
  notifications: () => request("notifications.php"),
  markNotificationRead: (notification_id) => request("notifications.php",json("PUT",{notification_id})),
  downloadFile: async (moduleId) => {
    const response=await fetch(`${API_BASE}/downloads.php?module_id=${moduleId}`,{credentials:"include"});
    if(!response.ok){let msg="Unable to download file.";try{msg=(await response.json()).message||msg;}catch{}throw new Error(msg);}
    // Read the server-provided original filename from Content-Disposition.
    const disposition=response.headers.get("Content-Disposition")||"";
    const encoded=disposition.match(/filename\*=UTF-8''([^;]+)/i);
    const plain=disposition.match(/filename="?([^";]+)"?/i);
    const filename=encoded?decodeURIComponent(encoded[1]):plain?.[1]||"download";
    const blob=await response.blob();const url=URL.createObjectURL(blob);const a=document.createElement("a");
    a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  },
};
