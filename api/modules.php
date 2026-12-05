<?php
/**
 * FILE GUIDE — COURSE MATERIAL / MODULE API
 *
 * Materials.jsx, CourseDetail.jsx, and ModuleList.jsx call api.js. Listing requests use GET; instructors
 * upload or replace files with multipart FormData (POST); update/delete operations use PUT/DELETE.
 * This endpoint checks the PHP session and instructor ownership before writing a file or database row.
 *
 * Upload flow: browser File -> FormData -> api.js fetch -> PHP $_FILES -> file validation -> safe stored
 * filename in api/storage/modules -> MySQL module record -> JSON response -> React refreshes its list.
 * The original filename is metadata; the server-generated stored filename is used on disk. Never rely
 * on the browser's file name or MIME type alone as proof that an upload is safe.
 */
declare(strict_types=1);
/* MODULES API ENDPOINT
 * Handles module records and uploaded learning-material files.
 * It validates requests, checks permissions, stores file metadata in MySQL, and uses api/storage/modules for files.
 * React sends requests through api.js; this PHP endpoint performs the protected server-side work.
 */
require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';
header('Content-Type: application/json; charset=utf-8');
startSession();
// Check the upload before saving it: PHP upload status, size, extension, and detected MIME type.
// This blocks unsupported file types and files whose content does not match their extension.
function validateModuleUpload(array $file): string
{
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK)  {
        sendJson(['success' => false, 'message' => 'Choose a file and try again.'], 400);
    }
    if (($file['size'] ?? 0) > 15 * 1024 * 1024)  {
        sendJson(['success' => false, 'message' => 'Maximum file size is 15 MB.'], 400);
    }
    $extension = strtolower(pathinfo((string) $file['name'], PATHINFO_EXTENSION));
    $allowed = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'txt', 'zip', 'jpg', 'jpeg', 'png', 'gif', 'webp'];
    if (!in_array($extension, $allowed, true))  {
        sendJson(['success' => false, 'message' => 'Allowed files: PDF, Word, PowerPoint, Excel, TXT, ZIP, JPG, PNG, GIF, and WEBP.'], 400);
    }
    $finfo = finfo_open(FILEINFO_MIME_TYPE);
    $mime = finfo_file($finfo, $file['tmp_name']);
    finfo_close($finfo);
    $allowedMime = [
    'pdf' => ['application/pdf'], 
    'doc' => ['application/msword', 'application/octet-stream'], 
    'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip', 'application/octet-stream'], 
    'ppt' => ['application/vnd.ms-powerpoint', 'application/octet-stream'], 
    'pptx' => ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'application/zip', 'application/octet-stream'], 
    'xls' => ['application/vnd.ms-excel', 'application/octet-stream'], 
    'xlsx' => ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/zip', 'application/octet-stream'], 
    'txt' => ['text/plain'], 
    'zip' => ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'], 
    'jpg' => ['image/jpeg'], 'jpeg' => ['image/jpeg'], 'png' => ['image/png'], 
    // 'gif' => ['image/gif'], 'webp' => ['image/webp'], 
    ];
    if (!in_array($mime, $allowedMime[$extension], true))  {
        sendJson(['success' => false, 'message' => 'File contents do not match the selected extension.'], 400);
    }
    return $extension;
}
// Convert the browser-supplied filename into a safe display title. This is metadata only;
// the actual saved filename is generated separately by the server.
function materialTitleFromFilename(string $filename): string
{
    // Keep the original extension in the displayed/downloaded material name.
    $title = basename(str_replace('\\', '/', $filename));
    $title = trim(preg_replace('/\s+/', ' ', $title) ?? '');
    if ($title === '')  {
        sendJson(['success' => false, 'message' => 'The selected file must have a valid filename.'], 400);
    }
    if (function_exists('mb_substr'))  {
        return mb_substr($title, 0, 200);
    }
    return substr($title, 0, 200);
}
// Move a validated temporary upload into api/storage/modules and return its saved path/name.
// PHP creates a temporary file during upload; move_uploaded_file() puts it in permanent storage.
function saveModuleUpload(array $file, string $extension, int $moduleId): array
{
    $directory = __DIR__ . '/storage/modules/';
    if (!is_dir($directory) && !mkdir($directory, 0775, true) && !is_dir($directory))  {
        sendJson(['success' => false, 'message' => 'Cannot create protected module storage.'], 500);
    }
    // A readable module ID and timestamp are used; no UUID or random hash is added.
    $originalName = basename(str_replace('\\', '/', (string) $file['name']));
    $safeOriginal = preg_replace('/[^\pL\pN._ -]/u', '_', $originalName) ?: ('material.' . $extension);
    // Keep a readable original filename after the module prefix; this avoids UUID-style names.
    $storedName = 'module-' . $moduleId . '-' . date('YmdHis') . '-' . substr((string) hrtime(true), -8) . '-' . $safeOriginal;
    $absolutePath = $directory . $storedName;
    if (!move_uploaded_file($file['tmp_name'], $absolutePath))  {
        sendJson(['success' => false, 'message' => 'Could not save the uploaded file.'], 500);
    }
    return ['relative_path' => 'storage/modules/' . $storedName, 'absolute_path' => $absolutePath];
}
$method = $_SERVER['REQUEST_METHOD'];
// GET: list module records. Students see materials for courses they joined; instructors see their own.
if ($method === 'GET')  {
    $user = requireLogin();
    $pagination = getPagination();
    $courseId = isset($_GET['course_id']) && $_GET['course_id'] !== '' ? (int) $_GET['course_id'] : null;
    $search = trim((string) ($_GET['search'] ?? ''));
    $sort = (string) ($_GET['sort'] ?? 'newest');
    $moduleOrder = $sort === 'oldest' ? 'COALESCE(m.updated_at,m.uploaded_at) ASC,m.module_id ASC' : ($sort === 'name' ? 'm.title ASC' : ($sort === 'week' ? 'm.week_number ASC,m.module_id DESC' : 'COALESCE(m.updated_at,m.uploaded_at) DESC,m.module_id DESC'));
    try  {
        $pdo = getDB();
        $where = $user['role'] === 'instructor' ? 'c.instructor_id = ?' : 'e.student_id = ?';
        $params = [(int) $user['user_id']];
        $join = $user['role'] === 'student' ? ' INNER JOIN enrollments e ON e.course_id = c.course_id' : '';
        if ($courseId !== null)  {
            $where .= ' AND m.course_id = ?';
            $params[] = $courseId;
        }
        if ($search !== '')  {
            $where .= ' AND (m.title LIKE ? OR c.course_name LIKE ? OR c.course_code LIKE ?)';
            $like = '%' . $search . '%';
            array_push($params, $like, $like, $like);
        }
        $count = $pdo->prepare('SELECT COUNT(*) FROM modules m INNER JOIN courses c ON c.course_id=m.course_id' . $join . ' WHERE ' . $where);
        $count->execute($params);
        $total = (int) $count->fetchColumn();
        $sql = 'SELECT m.module_id,m.course_id,c.course_name,c.course_code,m.title,m.previous_title,m.week_number,LOWER(SUBSTRING_INDEX(m.file_path, CHAR(46), -1)) AS file_extension,'
        . 'DATE_FORMAT(m.uploaded_at, "%Y-%m-%d | %H:%i:%s") AS uploaded_at,'
        . 'DATE_FORMAT(m.updated_at, "%Y-%m-%d | %H:%i:%s") AS updated_at, '
        . '(SELECT COUNT(*) FROM downloads d WHERE d.module_id=m.module_id) AS download_count, '
        . ($user['role'] === 'student' ? '(SELECT COUNT(*) FROM downloads sd WHERE sd.module_id=m.module_id AND sd.student_id=' . (int)$user['user_id'] . ') > 0 AS has_downloaded ' : '0 AS has_downloaded ')
        . 'FROM modules m INNER JOIN courses c ON c.course_id=m.course_id' . $join
        . ' WHERE ' . $where . ' ORDER BY ' . $moduleOrder . ' LIMIT ? OFFSET ?';
        $stmt = $pdo->prepare($sql);
        foreach ($params as $i => $value) $stmt->bindValue($i + 1, $value, is_int($value) ? PDO::PARAM_INT : PDO::PARAM_STR);
        $stmt->bindValue(count($params) + 1, $pagination['limit'], PDO::PARAM_INT);
        $stmt->bindValue(count($params) + 2, $pagination['offset'], PDO::PARAM_INT);
        $stmt->execute();
        sendJson(['success'=>true, 'modules'=>$stmt->fetchAll(), 'pagination'=>['page'=>$pagination['page'], 'limit'=>$pagination['limit'], 'total'=>$total, 'total_pages'=>(int)ceil($total/$pagination['limit'])]]);
    }
    catch (Throwable $e)  {
        sendJson(['success'=>false, 'message'=>'Could not load learning materials.'], 500);
    }
}
// POST: receive multipart FormData from the browser. $_FILES contains the uploaded file bytes.
if ($method === 'POST')  {
    $user = requireRole('instructor');
    $action = $_POST['action'] ?? 'create';
    $moduleId = (int) ($_POST['module_id'] ?? 0);
    $courseId = (int) ($_POST['course_id'] ?? 0);
    $weekNumber = (int) ($_POST['week_number'] ?? 0);
    if (!isPositiveInteger($courseId) || !isPositiveInteger($weekNumber)) sendJson(['success'=>false, 'message'=>'Choose a course and enter a valid week number.'], 400);
    if (!isset($_FILES['files']) && !isset($_FILES['file'])) sendJson(['success'=>false, 'message'=>'Select at least one material file.'], 400);
    try  {
        $pdo = getDB();
        $courseCheck = $pdo->prepare('SELECT course_id FROM courses WHERE course_id=? AND instructor_id=?');
        $courseCheck->execute([$courseId, $user['user_id']]);
        if (!$courseCheck->fetch()) sendJson(['success'=>false, 'message'=>'Course not found.'], 404);
        // Convert PHP's multi-file upload arrays into one file record per selected file.
        $uploads = [];
        if (isset($_FILES['files']))  {
            $batch = $_FILES['files'];
            foreach ($batch['name'] as $i => $name)  {
                $uploads[] = ['name'=>$name, 'type'=>$batch['type'][$i], 'tmp_name'=>$batch['tmp_name'][$i], 'error'=>$batch['error'][$i], 'size'=>$batch['size'][$i]];
            }
        }
        else  {
            $uploads[] = $_FILES['file'];
        }
        if ($action === 'replace' && count($uploads) !== 1) sendJson(['success'=>false, 'message'=>'Replace one material at a time.'], 400);
        // Validate every selected file before saving any of them, so a bad file is caught early.
        $extensions = [];
        foreach ($uploads as $file) $extensions[] = validateModuleUpload($file);
        $created = [];
        foreach ($uploads as $uploadIndex => $file)  {
            $extension = $extensions[$uploadIndex];
            $title = materialTitleFromFilename((string)$file['name']);
            if ($action === 'replace')  {
                $oldCheck = $pdo->prepare('SELECT m.file_path, m.title AS old_title FROM modules m JOIN courses c ON c.course_id=m.course_id WHERE m.module_id=? AND m.course_id=? AND c.instructor_id=?');
                $oldCheck->execute([$moduleId, $courseId, $user['user_id']]);
                $old = $oldCheck->fetch();
                if (!$old) sendJson(['success'=>false, 'message'=>'Material not found.'], 404);
                $newFile = saveModuleUpload($file, $extension, $moduleId);
                try  {
                    $pdo->beginTransaction();
                    $update = $pdo->prepare('UPDATE modules SET previous_title=title,title=?,week_number=?,file_path=?,updated_at=CURRENT_TIMESTAMP WHERE module_id=?');
                    $update->execute([$title, $weekNumber, $newFile['relative_path'], $moduleId]);
                    // Notify enrolled students only; no instructor notification records are created.
                    $oldTitle = (string) $old['old_title'];
                    $message = '"' . $oldTitle . '" has been updated to "' . $title . '". Download the latest version.';
                    $notify = $pdo->prepare('INSERT INTO notifications(user_id,module_id,course_id,message,old_title,new_title,is_read) SELECT e.student_id,?,?,?,?,?,0 FROM enrollments e WHERE e.course_id=?');
                    $notify->execute([$moduleId, $courseId, $message, $oldTitle, $title, $courseId]);
                    $pdo->commit();
                    $oldPath = __DIR__.'/'.$old['file_path'];
                    if (is_file($oldPath)) @unlink($oldPath);
                    $created[] = ['module_id'=>$moduleId, 'title'=>$title];
                }
                catch (Throwable $e)  {
                    if ($pdo->inTransaction()) $pdo->rollBack();
                    @unlink($newFile['absolute_path']);
                    throw $e;
                }
                continue;
            }
            if ($action !== 'create') sendJson(['success'=>false, 'message'=>'Unknown upload action.'], 400);
            $pdo->beginTransaction();
            try  {
                $insert = $pdo->prepare('INSERT INTO modules(course_id,title,week_number,file_path) VALUES(?,?,?,?)');
                $insert->execute([$courseId, $title, $weekNumber, 'pending']);
                $newId = (int)$pdo->lastInsertId();
                $newFile = saveModuleUpload($file, $extension, $newId);
                $pdo->prepare('UPDATE modules SET file_path=? WHERE module_id=?')->execute([$newFile['relative_path'], $newId]);
                $pdo->commit();
                $created[] = ['module_id'=>$newId, 'title'=>$title];
            }
            catch (Throwable $e)  {
                if ($pdo->inTransaction()) $pdo->rollBack();
                if (isset($newFile['absolute_path']) && is_file($newFile['absolute_path'])) @unlink($newFile['absolute_path']);
                throw $e;
            }
        }
        sendJson(['success'=>true, 'message'=>$action==='replace'?'File replaced. Enrolled students have been notified.':count($created).' material file(s) uploaded successfully.', 'materials'=>$created], $action==='replace'?200:201);
    }
    catch (Throwable $e)  {
        sendJson(['success'=>false, 'message'=>'The upload could not be completed. Check the file type, size, and PHP upload limits.'], 500);
    }
}
// PUT: update module information. The endpoint checks that the instructor owns its course.
if ($method === 'PUT')  {
    $user = requireRole('instructor');
    $input = getJsonInput();
    requireFields($input, ['module_id', 'week_number']);
    $moduleId=(int)$input['module_id'];
    $week=(int)$input['week_number'];
    if (!isPositiveInteger($moduleId) || !isPositiveInteger($week)) sendJson(['success'=>false, 'message'=>'Enter a valid week number.'], 400);
    try  {
        $stmt=getDB()->prepare('UPDATE modules m INNER JOIN courses c ON c.course_id=m.course_id SET m.week_number=? WHERE m.module_id=? AND c.instructor_id=?');
        $stmt->execute([$week, $moduleId, $user['user_id']]);
        if ($stmt->rowCount()===0)  {
            $check=getDB()->prepare('SELECT m.module_id FROM modules m JOIN courses c ON c.course_id=m.course_id WHERE m.module_id=? AND c.instructor_id=?');
            $check->execute([$moduleId, $user['user_id']]);
            if (!$check->fetch()) sendJson(['success'=>false, 'message'=>'Material not found.'], 404);
        }
        sendJson(['success'=>true, 'message'=>'Week number updated.']);
    }
    catch(Throwable $e)  {
        sendJson(['success'=>false, 'message'=>'Could not update material.'], 500);
    }
}
// DELETE: remove the module row and its stored file after checking instructor ownership.
if ($method === 'DELETE')  {
    $user=requireRole('instructor');
    $input=getJsonInput();
    requireFields($input, ['module_id']);
    $moduleId=(int)$input['module_id'];
    try  {
        $pdo=getDB();
        $find=$pdo->prepare('SELECT m.file_path FROM modules m JOIN courses c ON c.course_id=m.course_id WHERE m.module_id=? AND c.instructor_id=?');
        $find->execute([$moduleId, $user['user_id']]);
        $module=$find->fetch();
        if (!$module) sendJson(['success'=>false, 'message'=>'Material not found.'], 404);
        $delete=$pdo->prepare('DELETE FROM modules WHERE module_id=?');
        $delete->execute([$moduleId]);
        $path=__DIR__.'/'.$module['file_path'];
        if (is_file($path)) @unlink($path);
        sendJson(['success'=>true, 'message'=>'Material deleted.']);
    }
    catch(Throwable $e)  {
        sendJson(['success'=>false, 'message'=>'Could not delete this material.'], 409);
    }
}
header('Allow: GET, POST, PUT, DELETE');
sendJson(['success'=>false, 'message'=>'Method not allowed.'], 405);
