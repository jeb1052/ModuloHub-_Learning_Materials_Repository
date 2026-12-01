import {useCallback,useEffect,useMemo,useState} from "react";
import {api} from "./api";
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
  const [user,setUser]=useState(null),[checking,setChecking]=useState(true),[busy,setBusy]=useState(false),[loginBusy,setLoginBusy]=useState(false);
  const [page,setPage]=useState("dashboard"),[courses,setCourses]=useState([]),[modules,setModules]=useState([]),[downloads,setDownloads]=useState([]),[notifications,setNotifications]=useState([]);
  const [students,setStudents]=useState([]),[downloadSummary,setDownloadSummary]=useState([]),[dataVersion,setDataVersion]=useState(0);
  const [selectedCourse,setSelectedCourse]=useState(null),[targetModuleId,setTargetModuleId]=useState(null),[targetModuleTitle,setTargetModuleTitle]=useState(""),[modal,setModal]=useState(null),[error,setError]=useState(""),[notice,setNotice]=useState("");
  // Keep the last selected course and week so repeated uploads use the same values.
  const [uploadPrefs,setUploadPrefs]=useState({courseId:"",week:"1"});

  const loadData=useCallback(async()=>{
    if(!user)return;
    const tasks=[api.courses("",1,100),api.modules("","",1,100),api.downloads("","",1,100)];
    if(user.role==="student")tasks.push(api.notifications());
    else tasks.push(api.enrollments("",1,100));
    const result=await Promise.all(tasks);
    setCourses(Array.isArray(result[0]?.courses)?result[0].courses:[]);
    setModules(Array.isArray(result[1]?.modules)?result[1].modules:[]);
    setDownloads(Array.isArray(result[2]?.downloads)?result[2].downloads:[]);
    if(user.role==="student"){
      setNotifications(Array.isArray(result[3]?.notifications)?result[3].notifications:[]);
      setStudents([]);setDownloadSummary([]);
    }else{
      setNotifications([]);setStudents(Array.isArray(result[3]?.enrollments)?result[3].enrollments:[]);
      setDownloadSummary(Array.isArray(result[2]?.summary)?result[2].summary:[]);
    }
    setDataVersion(v=>v+1);
  },[user]);

  useEffect(()=>{api.currentUser().then(r=>setUser(r.user||null)).catch(()=>setUser(null)).finally(()=>setChecking(false));},[]);
  useEffect(()=>{if(user)loadData().catch(e=>setError(e.message));},[user,loadData]);
  const showNotice=useCallback(msg=>{setNotice(msg);window.setTimeout(()=>setNotice(""),4000);},[]);
  async function login(identifier,password){setLoginBusy(true);setError("");try{const r=await api.login(identifier,password);setUser(r.user);setPage("dashboard");}catch(e){setError(e.message);}finally{setLoginBusy(false);}}
  async function register(data){setLoginBusy(true);setError("");try{await api.register(data);showNotice("Account created. You can now sign in.");return true;}catch(e){setError(e.message);throw e;}finally{setLoginBusy(false);}}
  async function logout(){try{await api.logout();}catch(e){setError(e.message);}setUser(null);setCourses([]);setModules([]);setDownloads([]);setNotifications([]);setStudents([]);setDownloadSummary([]);setSelectedCourse(null);setPage("dashboard");}
  function openCourse(course){setSelectedCourse(course);setPage("course");setError("");}
  function openCourseModal(course=null){setError("");setModal({type:"course",record:course,name:course?.course_name||"",description:course?.description||""});}
  function openModuleModal(module=null){
    setError("");
    const preferredCourse=page==="course"&&selectedCourse?String(selectedCourse.course_id):(uploadPrefs.courseId||String(courses[0]?.course_id||""));
    setModal({type:"module",record:module,courseId:String(module?.course_id||preferredCourse),week:String(module?.week_number||uploadPrefs.week||"1"),files:[]});
  }
  function updateUploadPreference(field,value){
    setModal(old=>({...old,[field]:value}));
    if(field==="courseId"||field==="week")setUploadPrefs(old=>({...old,[field]:value}));
  }
  async function submitModal(e){
    e.preventDefault();if(!modal)return;setBusy(true);setError("");
    try{
      if(modal.type==="course"){
        const result=modal.record?await api.updateCourse(modal.record.course_id,modal.name.trim(),modal.description.trim()):await api.createCourse(modal.name.trim(),modal.description.trim());
        showNotice(modal.record?"Course updated.":`Course created. Share code ${result.course.course_code} with students.`);
      }else{
        if(!modal.files?.length)throw new Error("Choose at least one file.");
        if(modal.record&&modal.files.length!==1)throw new Error("Replace one material at a time.");
        const fd=new FormData();
        if(modal.record){fd.append("action","replace");fd.append("module_id",modal.record.module_id);fd.append("file",modal.files[0]);}
        else modal.files.forEach(file=>fd.append("files[]",file));
        fd.append("course_id",modal.courseId);fd.append("week_number",modal.week);
        const r=await api.uploadModule(fd);showNotice(r.message||"Module saved.");
      }
      setModal(null);await loadData();
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  async function deleteCourse(c){if(!window.confirm(`Delete ${c.course_name}?`))return;try{await api.deleteCourse(c.course_id);showNotice("Course deleted.");if(selectedCourse?.course_id===c.course_id){setSelectedCourse(null);setPage("dashboard");}await loadData();}catch(e){setError(e.message);}}
  async function deleteModule(m){if(!window.confirm(`Delete ${m.title}?`))return;try{await api.deleteModule(m.module_id);showNotice("Module deleted.");await loadData();}catch(e){setError(e.message);}}
  async function downloadModule(m){try{await api.downloadFile(m.module_id);showNotice("Download started.");await loadData();}catch(e){setError(e.message);}}

  const titles={dashboard:user?.role==="student"?"Home":"Dashboard",courses:user?.role==="student"?"Find courses":"Courses",materials:"Modules",history:"Download history",monitor:"Download monitoring",notifications:"Notifications",course:selectedCourse?.course_name||"Course"};
  const visiblePage=page==="monitor"&&user?.role!=="instructor"?"dashboard":page==="materials"&&user?.role!=="instructor"?"dashboard":page;
  // The unread badge comes from the persistent read state returned by the API.
  const studentNotifications=notifications.filter(n=>Number(n.is_read)===0).length;
  function navigatePage(nextPage){setPage(nextPage);}
  async function openNotification(notification){
    try{
      await api.markNotificationRead(notification.notification_id);
      setNotifications(old=>old.map(n=>Number(n.notification_id)===Number(notification.notification_id)?{...n,is_read:1}:n));
      const course=courses.find(c=>Number(c.course_id)===Number(notification.course_id));
      if(course){setSelectedCourse(course);setTargetModuleId(Number(notification.module_id)||null);setTargetModuleTitle(notification.new_title||notification.module_title||"");setPage("course");}
      else {await loadData();setPage("courses");}
    }catch(e){setError(e.message);}
  }
  if(checking)return <div className="center-screen"><div className="loader"/>Loading ModuloHub…</div>;
  if(!user)return <Login onLogin={login} onRegister={register} busy={loginBusy} error={error}/>;

  return <div className="app-shell">
    <Sidebar page={visiblePage} setPage={navigatePage} user={user} onLogout={logout} notificationCount={studentNotifications}/>
    <main className="main-area">
      <Topbar title={titles[visiblePage]||"Home"} user={user} onLogout={logout} notificationCount={studentNotifications} onNotifications={()=>navigatePage("notifications")}/>
      {notice&&<div className="toast">{notice}</div>}
      {error&&<div className="global-error"><span>{error}</span><button onClick={()=>setError("")}>×</button></div>}
      {visiblePage==="dashboard"&&<Dashboard user={user} courses={courses} students={students} downloadSummary={downloadSummary} downloads={downloads} onOpenCourse={openCourse} setPage={setPage}/>}
      {visiblePage==="courses"&&<Courses user={user} refreshKey={dataVersion} onOpenCourse={openCourse} onCreateCourse={()=>openCourseModal()} onEditCourse={openCourseModal} onDeleteCourse={deleteCourse} onNotice={showNotice} onJoined={loadData}/>}
      {visiblePage==="course"&&selectedCourse&&<CourseDetail course={selectedCourse} targetModuleId={targetModuleId} targetModuleTitle={targetModuleTitle} user={user} onBack={()=>setPage(user.role==="student"?"dashboard":"courses")} onUpload={()=>openModuleModal()} onDownload={downloadModule} onReplace={openModuleModal} onDelete={deleteModule} refreshKey={dataVersion}/>}
      {visiblePage==="materials"&&user.role==="instructor"&&<Materials user={user} courses={courses} onUpload={()=>openModuleModal()} onDownload={downloadModule} onEdit={openModuleModal} onDelete={deleteModule} refreshKey={dataVersion}/>}
      {visiblePage==="history"&&user.role==="student"&&<History user={user} downloads={downloads}/>}
      {visiblePage==="monitor"&&user.role==="instructor"&&<History user={user} courses={courses}/>}
      {visiblePage==="notifications"&&user.role==="student"&&<div className="page-content"><div className="section-heading"><div><h2>Notifications</h2><p>Recent material updates from your instructors.</p></div><button className="button button-light" onClick={()=>loadData()}>Refresh</button></div>{notifications.length?<div className="notification-list">{notifications.map(n=><button type="button" className={`notification-item ${Number(n.is_read)===0?"unread":"read"}`} key={n.notification_id} onClick={()=>openNotification(n)}><span className="notification-dot"/><div><strong>{n.message}</strong><small>{n.course_name||"Course"} · {n.created_at}</small></div><span className="notification-open">{Number(n.is_read)===0?"View update":"Open material"} →</span></button>)}</div>:<div className="empty-state"><h3>No notifications</h3><p>Course material updates from your instructors will appear here.</p></div>}</div>}
    </main>
    <Sidebar mobile page={visiblePage} setPage={navigatePage} user={user} onLogout={logout} notificationCount={studentNotifications}/>
    {modal&&<Modal title={modal.type==="course"?(modal.record?"Edit course":"Create a course"):modal.record?"Replace module file":"Upload modules"} onClose={()=>setModal(null)} onSubmit={submitModal} busy={busy} submitLabel={modal.type==="module"?(modal.record?"Replace file":`Upload ${modal.files.length} file${modal.files.length===1?"":"s"}`):"Save changes"}>
      {error&&<div className="alert alert-error">{error}</div>}
      {modal.type==="course"&&<><label className="field-label">Course name<input required maxLength="150" value={modal.name} onChange={e=>setModal({...modal,name:e.target.value})} placeholder="e.g. Web Systems and Technologies"/></label><label className="field-label">Description<textarea rows="4" value={modal.description} onChange={e=>setModal({...modal,description:e.target.value})} placeholder="What is this course about?"/></label>{modal.record&&<p className="form-note">Course code: <strong>{modal.record.course_code}</strong></p>}</>}
      {modal.type==="module"&&<><label className="field-label">Course<select required value={modal.courseId} onChange={e=>updateUploadPreference("courseId",e.target.value)}>{courses.map(c=><option key={c.course_id} value={c.course_id}>{c.course_name}</option>)}</select></label><label className="field-label">Week number<input required type="number" min="1" value={modal.week} onChange={e=>updateUploadPreference("week",e.target.value)}/></label>
        <div className="multi-file-fields"><span className="field-label">{modal.record?"Choose replacement file":"Choose material files"}</span>{modal.files.map((file,index)=><div className="selected-file-row" key={`${index}-${file.name}`}><span className="file-chip">{file.name}</span>{!modal.record&&<button type="button" className="text-action danger-text" onClick={()=>setModal(old=>({...old,files:old.files.filter((_,i)=>i!==index)}))}>Remove</button>}</div>)}
          <label className="file-input-label">{modal.files.length?"Select another file":"Choose file"}<input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip,.jpg,.jpeg,.png,.gif,.webp" onChange={e=>{const file=e.target.files?.[0];if(file)setModal(old=>({...old,files:old.record?[file]:[...old.files,file]}));e.target.value="";}}/></label>
          <small className="field-help">Original filenames are preserved. PDF, Office files, TXT, ZIP, and common image formats · maximum 15 MB per file.</small>
        </div></>}
    </Modal>}
  </div>;
}
