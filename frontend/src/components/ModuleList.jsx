// COMPONENT CONNECTION GUIDE
// ModuleList receives module records from Materials.jsx through props.
// Materials.jsx gets those records from api.js -> api/modules.php -> MySQL.
// Each module record already contains course_name and course_code because
// modules.php joins the modules table to the courses table in its SELECT query.
// This component only displays the information and calls callbacks supplied by its parent.

// Convert a stored file extension into a short label for the file-type icon.
function fileType(extension = "") {
    const ext = String(extension).toLowerCase();

    if (ext === "pdf") return "PDF";
    if (["ppt", "pptx"].includes(ext)) return "PPT";
    if (["doc", "docx"].includes(ext)) return "DOC";
    if (["xls", "xlsx"].includes(ext)) return "XLS";
    if (["jpg", "jpeg", "png", "gif", "webp"].includes(ext)) return "IMG";
    if (ext === "zip") return "ZIP";

    return "FILE";
}

// Render the list of modules received from Materials.jsx.
export default function ModuleList({
    modules,
    role,
    onDownload,
    onEdit,
    onDelete,
    layout = "list"
}) {
    // Show a helpful message instead of an empty list when no module exists.
    if (!modules.length) {
        return (
            <div className="empty-state">
                <div className="empty-icon">▤</div>
                <h3>No modules in this course yet</h3>
                <p>Files uploaded for this course will appear here.</p>
            </div>
        );
    }

    return (
        <div className={`module-list module-layout-${layout}`}>
            {modules.map((module) => (
                <article
                    className="module-row"
                    id={`module-${module.module_id}`}
                    key={module.module_id}
                >
                    {/* The icon label is based on the uploaded file extension. */}
                    <div className={`file-icon file-${fileType(module.file_extension).toLowerCase()}`}>
                        <span>{fileType(module.file_extension)}</span>
                    </div>

                    <div className="module-info">
                        {/* The module title is the name given to the uploaded material. */}
                        <strong title={module.title}>{module.title}</strong>

                        {/*
                            INSTRUCTOR COURSE IDENTIFICATION:
                            modules.php returns course_name and course_code for every module.
                            Showing them here lets an instructor identify the course that owns
                            a file without opening the course filter or remembering the upload.
                            Students already opened a specific course, so this extra label is
                            only displayed in the instructor's Modules library.
                        */}
                        {role === "instructor" && (
                            <span className="module-course-label">
                                {module.course_name || "Unknown course"}
                                {module.course_code ? ` · ${module.course_code}` : ""}
                            </span>
                        )}

                        {/* Week and file-history details remain directly below the course name. */}
                        <small>
                            Week {module.week_number}
                            {module.previous_title ? ` · Previous file: ${module.previous_title}` : ""}
                            {module.updated_at && module.updated_at !== module.uploaded_at
                                ? ` · Updated ${module.updated_at}`
                                : ""}
                        </small>
                    </div>

                    {/* Download counts are useful to instructors managing their materials. */}
                    {role === "instructor" && (
                        <span className="module-download-count">
                            ↓ {Number(module.download_count) || 0} downloads
                        </span>
                    )}

                    <div className="module-actions">
                        <button
                            className={`button button-small ${module.has_downloaded ? "button-downloaded" : "button-light"}`}
                            onClick={() => {
                                // Ask before downloading the same file again.
                                if (
                                    module.has_downloaded &&
                                    !window.confirm(`You already downloaded ${module.title}. Download it again?`)
                                ) {
                                    return;
                                }

                                // The parent callback reaches api.js and then downloads.php.
                                onDownload(module);
                            }}
                        >
                            {module.has_downloaded
                                ? "Already downloaded · Download again?"
                                : "Download"}
                        </button>

                        {/* Only instructors can replace or delete their uploaded materials. */}
                        {role === "instructor" && (
                            <>
                                <button
                                    className="text-action"
                                    onClick={() => onEdit(module)}
                                >
                                    Replace
                                </button>

                                <button
                                    className="icon-button danger-text"
                                    title="Delete material"
                                    onClick={() => onDelete(module)}
                                >
                                    ×
                                </button>
                            </>
                        )}
                    </div>
                </article>
            ))}
        </div>
    );
}
