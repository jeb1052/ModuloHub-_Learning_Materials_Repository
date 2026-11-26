<?php

declare(strict_types=1);

require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

header('Content-Type: application/json; charset=utf-8');

startSession();

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    // Retrieve enrollments. // --------------------------------------------------------------------------
    $user = requireLogin();

    $pagination = getPagination();

    $page = $pagination['page'];
    $limit = $pagination['limit'];
    $offset = $pagination['offset'];

    try {
        $pdo = getDB();

        if ($user['role'] === 'instructor') {

            $sql = '
                SELECT
                    e.enrollment_id,
                    e.student_id,
                    u.name AS student_name,
                    u.email AS student_email,
                    e.course_id,
                    c.course_name
                FROM enrollments e
                INNER JOIN users u
                    ON e.student_id = u.user_id
                INNER JOIN courses c
                    ON e.course_id = c.course_id
                WHERE c.instructor_id = ?
                ORDER BY e.enrollment_id DESC
                LIMIT ? OFFSET ?
            ';

            $stmt = $pdo->prepare($sql);

            $stmt->bindValue(1, $user['user_id'], PDO::PARAM_INT);
            $stmt->bindValue(2, $limit, PDO::PARAM_INT);
            $stmt->bindValue(3, $offset, PDO::PARAM_INT);

        } else {

            $sql = '
                SELECT
                    e.enrollment_id,
                    e.student_id,
                    e.course_id,
                    c.course_name
                FROM enrollments e
                INNER JOIN courses c
                    ON e.course_id = c.course_id
                WHERE e.student_id = ?
                ORDER BY e.enrollment_id DESC
                LIMIT ? OFFSET ?
            ';

            $stmt = $pdo->prepare($sql);

            $stmt->bindValue(1, $user['user_id'], PDO::PARAM_INT);
            $stmt->bindValue(2, $limit, PDO::PARAM_INT);
            $stmt->bindValue(3, $offset, PDO::PARAM_INT);
        }

        $stmt->execute();

        $enrollments = $stmt->fetchAll();

        sendJson([
            'success' => true,
            'message' => 'Enrollments retrieved successfully.',
            'pagination' => [
                'page' => $page,
                'limit' => $limit
            ],
            'enrollments' => $enrollments
        ], 200);

    } catch (Throwable $e) {
        sendJson([
            'success' => false,
            'message' => 'Failed to retrieve enrollments.'
        ], 500);
    }


} elseif ($method === 'POST') {
    // Create an enrollment. // --------------------------------------------------------------------------
    $user = requireRole('instructor');

    $input = getJsonInput();

    requireFields($input, ['student_id', 'course_id']);

    if (!isPositiveInteger($input['student_id'])) {
        sendJson([
            'success' => false,
            'message' => 'Invalid student ID.'
        ], 400);
    }

    if (!isPositiveInteger($input['course_id'])) {
        sendJson([
            'success' => false,
            'message' => 'Invalid course ID.'
        ], 400);
    }

    $studentId = (int) $input['student_id'];
    $courseId = (int) $input['course_id'];

    try {
        $pdo = getDB();

        // Check whether the selected user is a student.
        $studentStmt = $pdo->prepare(
            "SELECT user_id
             FROM users
             WHERE user_id = ? AND role = 'student'"
        );

        $studentStmt->execute([$studentId]);

        if (!$studentStmt->fetch()) {
            sendJson([
                'success' => false,
                'message' => 'Student not found.'
            ], 404);
        }

        // Check whether the course belongs to this instructor.
        $courseStmt = $pdo->prepare(
            'SELECT course_id
             FROM courses
             WHERE course_id = ? AND instructor_id = ?'
        );

        $courseStmt->execute([
            $courseId,
            $user['user_id']
        ]);

        if (!$courseStmt->fetch()) {
            sendJson([
                'success' => false,
                'message' => 'Course not found.'
            ], 404);
        }

        // Check for an existing enrollment.
        $duplicateStmt = $pdo->prepare(
            'SELECT enrollment_id
             FROM enrollments
             WHERE student_id = ? AND course_id = ?'
        );

        $duplicateStmt->execute([
            $studentId,
            $courseId
        ]);

        if ($duplicateStmt->fetch()) {
            sendJson([
                'success' => false,
                'message' => 'Student is already enrolled in this course.'
            ], 409);
        }

        // Create the enrollment.
        $stmt = $pdo->prepare(
            'INSERT INTO enrollments (student_id, course_id)
             VALUES (?, ?)'
        );

        $stmt->execute([
            $studentId,
            $courseId
        ]);

        $enrollmentId = (int) $pdo->lastInsertId();

        sendJson([
            'success' => true,
            'message' => 'Student enrolled successfully.',
            'enrollment' => [
                'enrollment_id' => $enrollmentId,
                'student_id' => $studentId,
                'course_id' => $courseId
            ]
        ], 201);

    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            sendJson([
                'success' => false,
                'message' => 'This enrollment already exists or violates a database constraint.'
            ], 409);
        }

        sendJson([
            'success' => false,
            'message' => 'Failed to enroll student.'
        ], 500);

    } catch (Throwable $e) {
        sendJson([
            'success' => false,
            'message' => 'Failed to enroll student.'
        ], 500);
    }


} elseif ($method === 'DELETE') {
    // Delete an enrollment.  // --------------------------------------------------------------------------
    $user = requireRole('instructor');

    $input = getJsonInput();

    requireFields($input, ['enrollment_id']);

    if (!isPositiveInteger($input['enrollment_id'])) {
        sendJson([
            'success' => false,
            'message' => 'Invalid enrollment ID.'
        ], 400);
    }

    $enrollmentId = (int) $input['enrollment_id'];

    try {
        $pdo = getDB();

        // Verify that this enrollment belongs to the instructor's course.
        $checkStmt = $pdo->prepare(
            'SELECT e.enrollment_id
             FROM enrollments e
             INNER JOIN courses c
                ON e.course_id = c.course_id
             WHERE e.enrollment_id = ?
             AND c.instructor_id = ?'
        );

        $checkStmt->execute([
            $enrollmentId,
            $user['user_id']
        ]);

        if (!$checkStmt->fetch()) {
            sendJson([
                'success' => false,
                'message' => 'Enrollment not found.'
            ], 404);
        }

        // Delete the enrollment.
        $stmt = $pdo->prepare(
            'DELETE FROM enrollments
             WHERE enrollment_id = ?'
        );

        $stmt->execute([$enrollmentId]);

        sendJson([
            'success' => true,
            'message' => 'Enrollment removed successfully.'
        ], 200);

    } catch (Throwable $e) {
        sendJson([
            'success' => false,
            'message' => 'Failed to remove enrollment.'
        ], 500);
    }


} else {

    header('Allow: GET, POST, DELETE');

    sendJson([
        'success' => false,
        'message' => 'Method not allowed.'
    ], 405);
}
