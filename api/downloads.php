<?php
/**
 * FILE GUIDE — DOWNLOAD AND DOWNLOAD HISTORY API
 *
 * The frontend requests a file by module ID. This endpoint checks the signed-in user's access to the
 * module/course, locates the stored file, records the download in MySQL, and streams file bytes back.
 * api.js downloadFile() handles this binary response separately from normal JSON API responses.
 *
 * The same endpoint may also return JSON history/summary data for dashboard and monitoring pages.
 * Never expose a raw filesystem path to the browser; authorization must happen before streaming bytes.
 */
declare(strict_types=1);
/* DOWNLOADS API ENDPOINT
 * Checks whether the signed-in user may download a module, serves the file, and records download history.
 * File bytes are stored under api/storage/modules; metadata and download records are stored in MySQL.
 * The frontend triggers a download request but cannot bypass PHP permission checks.
 */
require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';
header('Content-Type: application/json; charset=utf-8');
startSession();
$user=requireLogin();
if ($_SERVER['REQUEST_METHOD']==='GET' && isset($_GET['module_id']))  {
    $moduleId=(int)$_GET['module_id'];
    if(!isPositiveInteger($moduleId)) sendJson(['success'=>false, 'message'=>'Invalid material ID.'], 400);
    try  {
        $pdo=getDB();
        $stmt=$pdo->prepare('SELECT m.module_id,m.title,m.file_path,c.course_id,c.instructor_id FROM modules m JOIN courses c ON c.course_id=m.course_id WHERE m.module_id=?');
        $stmt->execute([$moduleId]);
        $module=$stmt->fetch();
        if(!$module) sendJson(['success'=>false, 'message'=>'Material not found.'], 404);
        if($user['role']==='student')  {
            $access=$pdo->prepare('SELECT enrollment_id FROM enrollments WHERE student_id=? AND course_id=?');
            $access->execute([$user['user_id'], $module['course_id']]);
            if(!$access->fetch()) sendJson(['success'=>false, 'message'=>'You are not enrolled in this course.'], 403);
        }
        elseif((int)$module['instructor_id']!==(int)$user['user_id']) sendJson(['success'=>false, 'message'=>'You cannot access this file.'], 403);
        $storage=realpath(__DIR__.'/storage/modules');
        $absolute=realpath(__DIR__.'/'.$module['file_path']);
        if(!$storage||!$absolute||!str_starts_with($absolute, $storage.DIRECTORY_SEPARATOR)||!is_file($absolute)) sendJson(['success'=>false, 'message'=>'Stored file is missing.'], 404);
        if($user['role']==='student')  {
            // Snapshot the filename at download time; later replacements must not rewrite history.
            $record=$pdo->prepare('INSERT INTO downloads(student_id,module_id,downloaded_filename) VALUES(?,?,?)');
            $record->execute([$user['user_id'], $moduleId, $module['title']]);
        }
        $ext=pathinfo($absolute, PATHINFO_EXTENSION);
        $downloadName=basename(str_replace('\\', '/', (string)$module['title']));
        $downloadName=preg_replace('/[^\pL\pN._ -]/u', '_', $downloadName) ?: 'material';
        if($ext && strtolower(pathinfo($downloadName, PATHINFO_EXTENSION))!==strtolower($ext)) $downloadName.='.'.$ext;
        header('Content-Type: application/octet-stream');
        header('Content-Length: '.filesize($absolute));
        header("Content-Disposition: attachment; filename*=UTF-8''".rawurlencode($downloadName));
        readfile($absolute);
        exit;
    }
    catch(Throwable $e)  {
        sendJson(['success'=>false, 'message'=>'Download failed.'], 500);
    }
}
if($_SERVER['REQUEST_METHOD']==='GET')  {
    $pagination=getPagination();
    $courseId=isset($_GET['course_id'])&&$_GET['course_id']!==''?(int)$_GET['course_id']:0;
    $studentId=isset($_GET['student_id'])&&$_GET['student_id']!==''?(int)$_GET['student_id']:0;
    $search=trim((string)($_GET['search']??''));
    $sort=(string)($_GET['sort']??'newest');
    $orderBy=$sort==='oldest'?'d.downloaded_at ASC':($sort==='material'?'COALESCE(d.downloaded_filename,m.title) ASC':'d.downloaded_at DESC');
    try  {
        $pdo=getDB();
        if($user['role']==='instructor')  {
            $where='c.instructor_id=? AND EXISTS (SELECT 1 FROM enrollments en WHERE en.course_id=c.course_id AND en.student_id=d.student_id)';
            $params=[(int)$user['user_id']];
            if($studentId>0 && $courseId===0) sendJson(['success'=>false, 'message'=>'Choose a course before filtering by student.'], 400);
            if($courseId>0)  {
                $where.=' AND c.course_id=?';
                $params[]=$courseId;
            }
            if($studentId>0)  {
                $where.=' AND d.student_id=?';
                $params[]=$studentId;
            }
            if($search!=='') {
                $where.=' AND (u.name LIKE ? OR u.student_number LIKE ? OR COALESCE(d.downloaded_filename,m.title) LIKE ? OR c.course_name LIKE ?)';
                $like='%'.$search.'%';
                array_push($params, $like, $like, $like, $like);
            }
            $count=$pdo->prepare('SELECT COUNT(*) FROM downloads d JOIN users u ON u.user_id=d.student_id JOIN modules m ON m.module_id=d.module_id JOIN courses c ON c.course_id=m.course_id WHERE '.$where);
            $count->execute($params);
            $total=(int)$count->fetchColumn();
            $sql='SELECT d.download_id,d.module_id,d.student_id,u.name AS student_name,u.student_number,u.email,COALESCE(d.downloaded_filename,m.title) AS title,m.title AS current_title,(COALESCE(d.downloaded_filename,m.title)<>m.title) AS is_older_version,m.week_number,c.course_id,c.course_code,c.course_name,DATE_FORMAT(d.downloaded_at,"%Y-%m-%d | %H:%i:%s") AS downloaded_at FROM downloads d JOIN users u ON u.user_id=d.student_id JOIN modules m ON m.module_id=d.module_id JOIN courses c ON c.course_id=m.course_id WHERE '.$where.' ORDER BY '.$orderBy.' LIMIT ? OFFSET ?';
            $stmt=$pdo->prepare($sql);
            foreach($params as $i=>$v) $stmt->bindValue($i+1, $v, is_int($v)?PDO::PARAM_INT:PDO::PARAM_STR);
            $stmt->bindValue(count($params)+1, $pagination['limit'], PDO::PARAM_INT);
            $stmt->bindValue(count($params)+2, $pagination['offset'], PDO::PARAM_INT);
            $stmt->execute();
            $downloads=$stmt->fetchAll();
            $summarySql='SELECT m.module_id,m.title,m.week_number,c.course_id,c.course_name,COUNT(d.download_id) AS download_count,COUNT(DISTINCT d.student_id) AS unique_students FROM modules m JOIN courses c ON c.course_id=m.course_id LEFT JOIN downloads d ON d.module_id=m.module_id WHERE c.instructor_id=?'.($courseId>0?' AND c.course_id=?':'').' GROUP BY m.module_id,m.title,m.week_number,c.course_id,c.course_name ORDER BY c.course_name,m.week_number';
            $summary=$pdo->prepare($summarySql);
            $summary->execute($courseId>0?[(int)$user['user_id'], $courseId]:[(int)$user['user_id']]);
            $summaryRows=$summary->fetchAll();
        }
        else  {
            $where='d.student_id=?';
            $params=[(int)$user['user_id']];
            if($courseId>0)  {
                $where.=' AND c.course_id=?';
                $params[]=$courseId;
            }
            if($search!=='') {
                $where.=' AND (COALESCE(d.downloaded_filename,m.title) LIKE ? OR c.course_name LIKE ?)';
                $like='%'.$search.'%';
                array_push($params, $like, $like);
            }
            $count=$pdo->prepare('SELECT COUNT(*) FROM downloads d JOIN modules m ON m.module_id=d.module_id JOIN courses c ON c.course_id=m.course_id WHERE '.$where);
            $count->execute($params);
            $total=(int)$count->fetchColumn();
            $sql='SELECT d.download_id,d.module_id,COALESCE(d.downloaded_filename,m.title) AS title,m.title AS current_title,(COALESCE(d.downloaded_filename,m.title)<>m.title) AS is_older_version,m.week_number,c.course_id,c.course_name,DATE_FORMAT(d.downloaded_at,"%Y-%m-%d | %H:%i:%s") AS downloaded_at FROM downloads d JOIN modules m ON m.module_id=d.module_id JOIN courses c ON c.course_id=m.course_id WHERE '.$where.' ORDER BY '.$orderBy.' LIMIT ? OFFSET ?';
            $stmt=$pdo->prepare($sql);
            foreach($params as $i=>$v)$stmt->bindValue($i+1, $v, is_int($v)?PDO::PARAM_INT:PDO::PARAM_STR);
            $stmt->bindValue(count($params)+1, $pagination['limit'], PDO::PARAM_INT);
            $stmt->bindValue(count($params)+2, $pagination['offset'], PDO::PARAM_INT);
            $stmt->execute();
            $downloads=$stmt->fetchAll();
            $summaryRows=[];
        }
        sendJson(['success'=>true, 'downloads'=>$downloads, 'summary'=>$summaryRows, 'pagination'=>['page'=>$pagination['page'], 'limit'=>$pagination['limit'], 'total'=>$total, 'total_pages'=>(int)ceil($total/$pagination['limit'])]]);
    }
    catch(Throwable $e)  {
        sendJson(['success'=>false, 'message'=>'Could not load download records.'], 500);
    }
}
header('Allow: GET');
sendJson(['success'=>false, 'message'=>'Method not allowed.'], 405);
