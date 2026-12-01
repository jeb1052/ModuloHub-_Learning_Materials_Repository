function fileType(extension=""){const ext=String(extension).toLowerCase();if(ext==="pdf")return"PDF";if(["ppt","pptx"].includes(ext))return"PPT";if(["doc","docx"].includes(ext))return"DOC";if(["xls","xlsx"].includes(ext))return"XLS";if(["jpg","jpeg","png","gif","webp"].includes(ext))return"IMG";if(ext==="zip")return"ZIP";return"FILE";}
// One material row includes its original filename, week, download count, and permitted actions.
export default function ModuleList({modules,role,onDownload,onEdit,onDelete,layout="list"}) {
  if(!modules.length)return <div className="empty-state"><div className="empty-icon">▤</div><h3>No modules in this course yet</h3><p>Files uploaded for this course will appear here.</p></div>;
  return <div className={`module-list module-layout-${layout}`}>{modules.map(m=><article className="module-row" id={`module-${m.module_id}`} key={m.module_id}>
    <div className={`file-icon file-${fileType(m.file_extension).toLowerCase()}`}><span>{fileType(m.file_extension)}</span></div>
    <div className="module-info"><strong title={m.title}>{m.title}</strong><small>Week {m.week_number}{m.previous_title?` · Previous file: ${m.previous_title}`:""}{m.updated_at&&m.updated_at!==m.uploaded_at?` · Updated ${m.updated_at}`:""}</small></div>
    {role==="instructor"&&<span className="module-download-count">↓ {Number(m.download_count)||0} downloads</span>}
    <div className="module-actions"><button className={`button button-small ${m.has_downloaded?"button-downloaded":"button-light"}`} onClick={()=>{if(m.has_downloaded&&!window.confirm(`You already downloaded ${m.title}. Download it again?`))return;onDownload(m);}}>{m.has_downloaded?"Already downloaded · Download again":"Download"}</button>{role==="instructor"&&<><button className="text-action" onClick={()=>onEdit(m)}>Replace</button><button className="icon-button danger-text" title="Delete material" onClick={()=>onDelete(m)}>×</button></>}</div>
  </article>)}</div>;
}
