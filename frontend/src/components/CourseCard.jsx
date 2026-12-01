const palettes=["blue","purple","teal","orange"];
export default function CourseCard({course,index=0,role,onOpen,onEdit,onDelete,onJoin}) {
  const enrolled=role==="instructor"||Number(course.is_enrolled)===1;
  return <article className="course-card course-card-clean">
    <button className={`course-cover ${palettes[index%palettes.length]}`} onClick={enrolled?onOpen:undefined} disabled={!enrolled} aria-label={`Open ${course.course_name}`}>
      <span className="cover-symbol">{course.course_name?.trim()?.[0]?.toUpperCase()||"C"}</span>
      <span className="cover-open">{enrolled?"OPEN COURSE →":"NOT ENROLLED"}</span>
    </button>
    <div className="course-card-body">
      <button className="course-name" onClick={enrolled?onOpen:undefined} disabled={!enrolled}>{course.course_name}</button>
      <p>{course.description||"No course description has been added."}</p>
      <div className="course-instructor"><span className="instructor-avatar">{(course.instructor_name||"I").slice(0,1).toUpperCase()}</span><span><small>INSTRUCTOR</small><strong>{course.instructor_name||"Course instructor"}</strong></span></div>
      {course.course_code&&<div className="course-code-row"><span>COURSE CODE</span><strong>{course.course_code}</strong></div>}
      <div className="course-card-footer">
        {role==="instructor"?<div className="inline-actions"><button className="text-action" onClick={onOpen}>View course</button><button className="text-action" onClick={onEdit}>Edit</button><button className="text-action danger-text" onClick={onDelete}>Delete</button></div>:enrolled?<button className="text-action" onClick={onOpen}>View course modules →</button>:<button className="button button-primary button-small" onClick={onJoin}>Join course</button>}
      </div>
    </div>
  </article>;
}
