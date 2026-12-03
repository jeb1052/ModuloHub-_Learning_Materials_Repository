<?php
/**
 * FILE GUIDE — COURSE ENROLLMENT API
 *
 * Students join a course using its course code; instructors view enrollment records for their courses.
 * The frontend calls api.joinCourse()/api.enrollments()/api.leaveCourse() in api.js. This endpoint
 * identifies the user from the PHP session, checks the role, and uses MySQL to create/list/delete rows.
 *
 * Ownership is important: a student may leave only their own enrollment, and an instructor should
 * only see students enrolled in courses assigned to that instructor. Prepared SQL statements protect
 * values; the backend's role and ownership checks protect records.
 */
declare(strict_types=1);
/* ENROLLMENTS API ENDPOINT
 * Handles student enrollment actions between a student user and a course.
 * It uses the PHP session to identify the student, validates the requested course, and reads/writes MySQL rows.
 * The frontend requests an action; this endpoint decides whether it is allowed.
 */
require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';
header('Content-Type: application/json; charset=utf-8');
startSession();
// Read the requested operation: GET lists enrollments, POST joins a course, DELETE leaves one.
$method = $_SERVER['REQUEST_METHOD'];
// GET: instructors see students in their courses; students see courses they joined.
// GET: students receive their own enrollments; instructors receive enrollments for their courses.
if ($method === 'GET')  {
    $user = requireLogin();
    $pagination = getPagination();
    $courseId = isset($_GET['course_id']) && $_GET['course_id'] !== '' ? (int) $_GET['course_id'] : 0;
    $search = trim((string) ($_GET['search'] ?? ''));
    $like = '%' . $search . '%';
    try  {
        $pdo = getDB();
        if ($user['role'] === 'instructor')  {
            $sql = '
                SELECT e.enrollment_id, e.course_id, c.course_code, c.course_name,
                       u.user_id AS student_id, u.name AS student_name,
                       u.student_number, u.email,
                       (SELECT COUNT(DISTINCT d.module_id) FROM downloads d JOIN modules dm ON dm.module_id=d.module_id WHERE d.student_id=u.user_id AND dm.course_id=c.course_id) AS downloaded_materials,
                       (SELECT COUNT(*) FROM modules cm WHERE cm.course_id=c.course_id) AS total_materials,
                       (SELECT DATE_FORMAT(MAX(d2.downloaded_at), "%Y-%m-%d | %H:%i:%s") FROM downloads d2 JOIN modules dm2 ON dm2.module_id=d2.module_id WHERE d2.student_id=u.user_id AND dm2.course_id=c.course_id) AS last_downloaded_at
                FROM enrollments e
                INNER JOIN courses c ON c.course_id = e.course_id
                INNER JOIN users u ON u.user_id = e.student_id
                WHERE c.instructor_id = ? AND (? = 0 OR c.course_id = ?)
                  AND (u.name LIKE ? OR u.student_number LIKE ? OR u.email LIKE ?)
                ORDER BY c.course_name, u.name
                LIMIT ? OFFSET ?
            ';
        }
        else  {
            $sql = '
                SELECT e.enrollment_id, e.course_id, c.course_code, c.course_name
                FROM enrollments e
                INNER JOIN courses c ON c.course_id = e.course_id
                WHERE e.student_id = ? AND (? = 0 OR c.course_id = ?)
                ORDER BY c.course_name
                LIMIT ? OFFSET ?
            ';
        }
        $statement = $pdo->prepare($sql);
        $statement->bindValue(1, (int) $user['user_id'], PDO::PARAM_INT);
        if ($user['role'] === 'instructor')  {
            $statement->bindValue(2, $courseId, PDO::PARAM_INT);
            $statement->bindValue(3, $courseId, PDO::PARAM_INT);
            $statement->bindValue(4, $like, PDO::PARAM_STR);
            $statement->bindValue(5, $like, PDO::PARAM_STR);
            $statement->bindValue(6, $like, PDO::PARAM_STR);
            $statement->bindValue(7, $pagination['limit'], PDO::PARAM_INT);
            $statement->bindValue(8, $pagination['offset'], PDO::PARAM_INT);
        }
        else  {
            $statement->bindValue(2, $courseId, PDO::PARAM_INT);
            $statement->bindValue(3, $courseId, PDO::PARAM_INT);
            $statement->bindValue(4, $pagination['limit'], PDO::PARAM_INT);
            $statement->bindValue(5, $pagination['offset'], PDO::PARAM_INT);
        }
        $statement->execute();
        if ($user['role'] === 'instructor')  {
            $countStatement = $pdo->prepare('SELECT COUNT(*) FROM enrollments e JOIN courses c ON c.course_id=e.course_id JOIN users u ON u.user_id=e.student_id WHERE c.instructor_id=? AND (?=0 OR c.course_id=?) AND (u.name LIKE ? OR u.student_number LIKE ? OR u.email LIKE ?)');
            $countStatement->execute([(int)$user['user_id'], $courseId, $courseId, $like, $like, $like]);
        }
        else  {
            $countStatement = $pdo->prepare('SELECT COUNT(*) FROM enrollments e JOIN courses c ON c.course_id=e.course_id WHERE e.student_id=? AND (?=0 OR c.course_id=?)');
            $countStatement->execute([(int)$user['user_id'], $courseId, $courseId]);
        }
        $total = (int) $countStatement->fetchColumn();
        sendJson([
        'success' => true, 
        'enrollments' => $statement->fetchAll(), 
        'pagination' => ['page' => $pagination['page'], 'limit' => $pagination['limit'], 'total' => $total, 'total_pages' => (int) ceil($total / $pagination['limit'])], 
        ]);
    }
    catch (Throwable $e)  {
        sendJson(['success' => false, 'message' => 'Could not load enrollments.'], 500);
    }
}
// POST: a student joins a course by entering the shareable course code.
// POST: only a student can join. PHP looks up the course code before inserting the relationship.
if ($method === 'POST')  {
    $user = requireRole('student');
    $input = getJsonInput();
    requireFields($input, ['course_code']);
    $courseCode = strtoupper(trim((string) $input['course_code']));
    try  {
        $pdo = getDB();
        $courseStatement = $pdo->prepare('SELECT course_id FROM courses WHERE course_code = ?');
        $courseStatement->execute([$courseCode]);
        $course = $courseStatement->fetch();
        if (!$course)  {
            sendJson(['success' => false, 'message' => 'No course matches that code. Check the code and try again.'], 404);
        }
        $insertStatement = $pdo->prepare(
        'INSERT INTO enrollments (student_id, course_id) VALUES (?, ?)'
        );
        $insertStatement->execute([$user['user_id'], $course['course_id']]);
        sendJson(['success' => true, 'message' => 'You joined the course successfully.'], 201);
    }
    catch (PDOException $e)  {
        if ($e->getCode() === '23000')  {
            sendJson(['success' => false, 'message' => 'You are already enrolled in this course.'], 409);
        }
        sendJson(['success' => false, 'message' => 'Could not join the course.'], 500);
    }
}
// DELETE: students may leave a course they joined.
// DELETE: remove only the signed-in student's own enrollment. The student_id condition prevents deleting another user's row.
if ($method === 'DELETE')  {
    $user = requireRole('student');
    $input = getJsonInput();
    requireFields($input, ['enrollment_id']);
    $statement = getDB()->prepare(
    'DELETE FROM enrollments WHERE enrollment_id = ? AND student_id = ?'
    );
    $statement->execute([(int) $input['enrollment_id'], $user['user_id']]);
    if ($statement->rowCount() === 0)  {
        sendJson(['success' => false, 'message' => 'Enrollment not found.'], 404);
    }
    sendJson(['success' => true, 'message' => 'You left the course.']);
}
header('Allow: GET, POST, DELETE');
sendJson(['success' => false, 'message' => 'Method not allowed.'], 405);
