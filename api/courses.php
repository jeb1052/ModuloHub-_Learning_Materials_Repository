<?php
/**
 * FILE GUIDE — COURSE API
 *
 * The Courses page calls methods in api.js. api.js sends GET/POST/PUT/DELETE requests here.
 * This endpoint checks the current PHP user and role, then uses getDB() to read or change course rows.
 * Instructors should only manage their own courses; students may discover/list courses according to
 * the endpoint's rules. Prepared statements carry values safely into SQL. sendJson() returns results.
 *
 * GET = list/search/paginate courses. POST = create. PUT = update. DELETE = remove. The HTTP method
 * tells this file which operation the frontend requested; backend permission checks decide if allowed.
 */
declare(strict_types=1);
/* COURSES API ENDPOINT
 * Called by frontend pages through frontend/src/api.js.
 * It checks session/role, runs prepared SQL statements through getDB(), and returns JSON.
 * Prepared statements keep submitted values separate from SQL instructions.
 */
require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';
header('Content-Type: application/json; charset=utf-8');
startSession();
// Read the HTTP method so this one endpoint can list, create, edit, or delete courses.
$method=$_SERVER['REQUEST_METHOD'];
// GET: return a list of courses. The session role decides which courses the user may see.
if($method==='GET')  {
    $user=requireLogin();
    $p=getPagination();
    $search=trim((string)($_GET['search']??''));
    $discover=($_GET['discover']??'')==='1';
    $sort=(string)($_GET['sort']??'newest');
    $courseOrder=$sort==='oldest'?'c.course_id ASC':($sort==='name'?'c.course_name ASC':($sort==='reverse'?'c.course_name DESC':'c.course_id DESC'));
    if($discover && $user['role']!=='student') sendJson(['success'=>false, 'message'=>'Only students can discover courses.'], 403);
    try  {
        $pdo=getDB();
        $like='%'.$search.'%';
        if($discover)  {
            $where='(c.course_code LIKE ? OR c.course_name LIKE ? OR u.name LIKE ?)';
            $params=[$like, $like, $like];
            $count=$pdo->prepare('SELECT COUNT(*) FROM courses c JOIN users u ON u.user_id=c.instructor_id WHERE '.$where);
            $count->execute($params);
            $total=(int)$count->fetchColumn();
            $sql='SELECT c.course_id,c.course_code,c.course_name,c.description,c.instructor_id,u.name AS instructor_name,CASE WHEN e.enrollment_id IS NULL THEN 0 ELSE 1 END AS is_enrolled,(SELECT COUNT(*) FROM enrollments ec WHERE ec.course_id=c.course_id) AS student_count FROM courses c JOIN users u ON u.user_id=c.instructor_id LEFT JOIN enrollments e ON e.course_id=c.course_id AND e.student_id=? WHERE '.$where.' ORDER BY '.$courseOrder.' LIMIT ? OFFSET ?';
            $stmt=$pdo->prepare($sql);
            $stmt->bindValue(1, (int)$user['user_id'], PDO::PARAM_INT);
            foreach($params as $i=>$v)$stmt->bindValue($i+2, $v);
            $stmt->bindValue(5, $p['limit'], PDO::PARAM_INT);
            $stmt->bindValue(6, $p['offset'], PDO::PARAM_INT);
        }
        elseif($user['role']==='instructor')  {
            $where='c.instructor_id=? AND (c.course_name LIKE ? OR c.course_code LIKE ?)';
            $params=[(int)$user['user_id'], $like, $like];
            $count=$pdo->prepare('SELECT COUNT(*) FROM courses c WHERE '.$where);
            $count->execute($params);
            $total=(int)$count->fetchColumn();
            $sql='SELECT c.course_id,c.course_code,c.course_name,c.description,c.instructor_id,u.name AS instructor_name,(SELECT COUNT(*) FROM enrollments e WHERE e.course_id=c.course_id) AS student_count FROM courses c JOIN users u ON u.user_id=c.instructor_id WHERE '.$where.' ORDER BY '.$courseOrder.' LIMIT ? OFFSET ?';
            $stmt=$pdo->prepare($sql);
            foreach($params as $i=>$v)$stmt->bindValue($i+1, $v, is_int($v)?PDO::PARAM_INT:PDO::PARAM_STR);
            $stmt->bindValue(4, $p['limit'], PDO::PARAM_INT);
            $stmt->bindValue(5, $p['offset'], PDO::PARAM_INT);
        }
        else  {
            $where='e.student_id=? AND (c.course_name LIKE ? OR c.course_code LIKE ?)';
            $params=[(int)$user['user_id'], $like, $like];
            $count=$pdo->prepare('SELECT COUNT(*) FROM courses c JOIN enrollments e ON e.course_id=c.course_id WHERE '.$where);
            $count->execute($params);
            $total=(int)$count->fetchColumn();
            $sql='SELECT c.course_id,c.course_code,c.course_name,c.description,c.instructor_id,u.name AS instructor_name,1 AS is_enrolled,(SELECT COUNT(*) FROM enrollments e2 WHERE e2.course_id=c.course_id) AS student_count FROM courses c JOIN enrollments e ON e.course_id=c.course_id JOIN users u ON u.user_id=c.instructor_id WHERE '.$where.' ORDER BY '.$courseOrder.' LIMIT ? OFFSET ?';
            $stmt=$pdo->prepare($sql);
            foreach($params as $i=>$v)$stmt->bindValue($i+1, $v, is_int($v)?PDO::PARAM_INT:PDO::PARAM_STR);
            $stmt->bindValue(4, $p['limit'], PDO::PARAM_INT);
            $stmt->bindValue(5, $p['offset'], PDO::PARAM_INT);
        }
        $stmt->execute();
        sendJson(['success'=>true, 'courses'=>$stmt->fetchAll(), 'pagination'=>['page'=>$p['page'], 'limit'=>$p['limit'], 'total'=>$total, 'total_pages'=>(int)ceil($total/$p['limit'])]]);
    }
    catch(Throwable $e)  {
        sendJson(['success'=>false, 'message'=>'Could not load courses.'], 500);
    }
}
// POST: only instructors may create a course. The course is owned by the signed-in instructor.
if($method==='POST')  {
    $user=requireRole('instructor');
    $in=getJsonInput();
    requireFields($in, ['course_name']);
    $name=trim((string)$in['course_name']);
    $desc=trim((string)($in['description']??''));
    if(!isValidLength($name, 1, 150))sendJson(['success'=>false, 'message'=>'Course name must be 1–150 characters.'], 400);
    try {
        $pdo=getDB();
        // Generate a short share code. The loop checks MySQL and repeats if that code already exists.
        do {
            $code='MH-'.strtoupper(substr(bin2hex(random_bytes(4)), 0, 6));
            $q=$pdo->prepare('SELECT course_id FROM courses WHERE course_code=?');
            $q->execute([$code]);
        }
        while($q->fetch());
        // Insert the new course and associate it with the instructor's user_id.
        $s=$pdo->prepare('INSERT INTO courses(course_code,course_name,description,instructor_id) VALUES(?,?,?,?)');
        $s->execute([$code, $name, $desc, $user['user_id']]);
        sendJson(['success'=>true, 'message'=>'Course created. Share the course code with students.', 'course'=>['course_id'=>(int)$pdo->lastInsertId(), 'course_code'=>$code, 'course_name'=>$name, 'description'=>$desc]], 201);
    }
    catch(Throwable $e) {
        sendJson(['success'=>false, 'message'=>'Course creation failed.'], 500);
    }
}
// PUT: update an existing course. The SQL WHERE clause checks instructor ownership too.
if($method==='PUT')  {
    $user=requireRole('instructor');
    $in=getJsonInput();
    requireFields($in, ['course_id', 'course_name']);
    $id=(int)$in['course_id'];
    $name=trim((string)$in['course_name']);
    $desc=trim((string)($in['description']??''));
    if(!isPositiveInteger($id)||!isValidLength($name, 1, 150))sendJson(['success'=>false, 'message'=>'Invalid course details.'], 400);
    $s=getDB()->prepare('UPDATE courses SET course_name=?,description=? WHERE course_id=? AND instructor_id=?');
    $s->execute([$name, $desc, $id, $user['user_id']]);
    if(!$s->rowCount()) {
        $q=getDB()->prepare('SELECT course_id FROM courses WHERE course_id=? AND instructor_id=?');
        $q->execute([$id, $user['user_id']]);
        if(!$q->fetch())sendJson(['success'=>false, 'message'=>'Course not found.'], 404);
    }
    sendJson(['success'=>true, 'message'=>'Course updated.']);
}
// DELETE: remove a course and its stored module files. The database relationship may reject deletion if dependent records remain.
if($method==='DELETE')  {
    $user=requireRole('instructor');
    $in=getJsonInput();
    requireFields($in, ['course_id']);
    $id=(int)$in['course_id'];
    try {
        $pdo=getDB();
        $files=$pdo->prepare('SELECT m.file_path FROM modules m JOIN courses c ON c.course_id=m.course_id WHERE c.course_id=? AND c.instructor_id=?');
        $files->execute([$id, $user['user_id']]);
        $paths=$files->fetchAll();
        $s=$pdo->prepare('DELETE FROM courses WHERE course_id=? AND instructor_id=?');
        $s->execute([$id, $user['user_id']]);
        if(!$s->rowCount())sendJson(['success'=>false, 'message'=>'Course not found.'], 404);
        foreach($paths as $row) {
            $file=__DIR__.'/'.$row['file_path'];
            if(is_file($file))@unlink($file);
        }
        sendJson(['success'=>true, 'message'=>'Course deleted.']);
    }
    catch(Throwable $e) {
        sendJson(['success'=>false, 'message'=>'Remove course materials and enrollments before deleting this course.'], 409);
    }
}
header('Allow: GET, POST, PUT, DELETE');
sendJson(['success'=>false, 'message'=>'Method not allowed.'], 405);
