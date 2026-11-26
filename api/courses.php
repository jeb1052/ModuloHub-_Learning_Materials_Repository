<?php

declare(strict_types=1);

require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

header('Content-Type: application/json; charset=utf-8');

startSession();

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    // Retrieve courses.
    $user = requireLogin();

    $pagination = getPagination();

    $page = $pagination['page'];
    $limit = $pagination['limit'];
    $offset = $pagination['offset'];

    $search = $_GET['search'] ?? '';

    if (!is_string($search)) {
        sendJson([
            'success' => false,
            'message' => 'Invalid search parameter.'
        ], 400);
    }

    $search = trim($search);

    try {
        $pdo = getDB();

        if ($user['role'] === 'instructor') {

            $sql = '
                SELECT course_id, course_name, description, instructor_id
                FROM courses
                WHERE instructor_id = ?
                AND course_name LIKE ?
                ORDER BY course_id DESC
                LIMIT ? OFFSET ?
            ';

            $stmt = $pdo->prepare($sql);

            $stmt->bindValue(1, $user['user_id'], PDO::PARAM_INT);
            $stmt->bindValue(2, "%{$search}%", PDO::PARAM_STR);
            $stmt->bindValue(3, $limit, PDO::PARAM_INT);
            $stmt->bindValue(4, $offset, PDO::PARAM_INT);

        } else {

            $sql = '
                SELECT c.course_id, c.course_name, c.description,
                       c.instructor_id
                FROM courses c
                INNER JOIN enrollments e
                    ON c.course_id = e.course_id
                WHERE e.student_id = ?
                AND c.course_name LIKE ?
                ORDER BY c.course_id DESC
                LIMIT ? OFFSET ?
            ';

            $stmt = $pdo->prepare($sql);

            $stmt->bindValue(1, $user['user_id'], PDO::PARAM_INT);
            $stmt->bindValue(2, "%{$search}%", PDO::PARAM_STR);
            $stmt->bindValue(3, $limit, PDO::PARAM_INT);
            $stmt->bindValue(4, $offset, PDO::PARAM_INT);
        }

        $stmt->execute();

        $courses = $stmt->fetchAll();

        sendJson([
            'success' => true,
            'message' => 'Courses retrieved successfully.',
            'pagination' => [
                'page' => $page,
                'limit' => $limit
            ],
            'courses' => $courses
        ], 200);

    } catch (Throwable $e) {

        sendJson([
            'success' => false,
            'message' => 'Failed to retrieve courses.'
        ], 500);
    }

} elseif ($method === 'POST') {
    // Create a course.
    $user = requireRole('instructor');

    $input = getJsonInput();

    requireFields($input, ['course_name']);

    if (!is_string($input['course_name'])) {
        sendJson([
            'success' => false,
            'message' => 'Course name must be a string.'
        ], 400);
    }

    $courseName = trim($input['course_name']);

    if (!isValidLength($courseName, 1, 150)) {
        sendJson([
            'success' => false,
            'message' => 'Course name must be between 1 and 150 characters.'
        ], 400);
    }

    $description = $input['description'] ?? null;

    if ($description !== null && !is_string($description)) {
        sendJson([
            'success' => false,
            'message' => 'Description must be text.'
        ], 400);
    }

    $description = $description !== null
        ? trim($description)
        : null;

    try {
        $pdo = getDB();

        $stmt = $pdo->prepare(
            'INSERT INTO courses
                (course_name, description, instructor_id)
             VALUES (?, ?, ?)'
        );

        $stmt->execute([
            $courseName,
            $description,
            $user['user_id']
        ]);

        $courseId = (int) $pdo->lastInsertId();

        sendJson([
            'success' => true,
            'message' => 'Course created successfully.',
            'course' => [
                'course_id' => $courseId,
                'course_name' => $courseName,
                'description' => $description,
                'instructor_id' => $user['user_id']
            ]
        ], 201);

    } catch (Throwable $e) {
        sendJson([
            'success' => false,
            'message' => 'Failed to create course.'
        ], 500);
    }


} elseif ($method === 'PUT') {
    // Update a course.
    $user = requireRole('instructor');

    $input = getJsonInput();

    requireFields($input, ['course_id', 'course_name']);

    if (!isPositiveInteger($input['course_id'])) {
        sendJson([
            'success' => false,
            'message' => 'Invalid course ID.'
        ], 400);
    }

    if (!is_string($input['course_name'])) {
        sendJson([
            'success' => false,
            'message' => 'Course name must be a string.'
        ], 400);
    }

    $courseId = (int) $input['course_id'];
    $courseName = trim($input['course_name']);

    if (!isValidLength($courseName, 1, 150)) {
        sendJson([
            'success' => false,
            'message' => 'Course name must be between 1 and 150 characters.'
        ], 400);
    }

    $description = $input['description'] ?? null;

    if ($description !== null && !is_string($description)) {
        sendJson([
            'success' => false,
            'message' => 'Description must be text.'
        ], 400);
    }

    $description = $description !== null
        ? trim($description)
        : null;

    try {
        $pdo = getDB();

        // Check whether this course belongs to the instructor.
        $checkStmt = $pdo->prepare(
            'SELECT course_id
             FROM courses
             WHERE course_id = ? AND instructor_id = ?'
        );

        $checkStmt->execute([
            $courseId,
            $user['user_id']
        ]);

        if (!$checkStmt->fetch()) {
            sendJson([
                'success' => false,
                'message' => 'Course not found.'
            ], 404);
        }

        // Update the course.
        $stmt = $pdo->prepare(
            'UPDATE courses
             SET course_name = ?, description = ?
             WHERE course_id = ? AND instructor_id = ?'
        );

        $stmt->execute([
            $courseName,
            $description,
            $courseId,
            $user['user_id']
        ]);

        sendJson([
            'success' => true,
            'message' => 'Course updated successfully.',
            'course' => [
                'course_id' => $courseId,
                'course_name' => $courseName,
                'description' => $description,
                'instructor_id' => $user['user_id']
            ]
        ], 200);

    } catch (Throwable $e) {
        sendJson([
            'success' => false,
            'message' => 'Failed to update course.'
        ], 500);
    }


} elseif ($method === 'DELETE') {
    // Delete a course.
    $user = requireRole('instructor');

    $input = getJsonInput();

    requireFields($input, ['course_id']);

    if (!isPositiveInteger($input['course_id'])) {
        sendJson([
            'success' => false,
            'message' => 'Invalid course ID.'
        ], 400);
    }

    $courseId = (int) $input['course_id'];

    try {
        $pdo = getDB();

        $checkStmt = $pdo->prepare(
            'SELECT course_id
             FROM courses
             WHERE course_id = ? AND instructor_id = ?'
        );

        $checkStmt->execute([
            $courseId,
            $user['user_id']
        ]);

        if (!$checkStmt->fetch()) {
            sendJson([
                'success' => false,
                'message' => 'Course not found.'
            ], 404);
        }

        $stmt = $pdo->prepare(
            'DELETE FROM courses
             WHERE course_id = ? AND instructor_id = ?'
        );

        $stmt->execute([
            $courseId,
            $user['user_id']
        ]);

        sendJson([
            'success' => true,
            'message' => 'Course deleted successfully.'
        ], 200);

    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            sendJson([
                'success' => false,
                'message' => 'Cannot delete this course because it has related records.'
            ], 409);
        }

        sendJson([
            'success' => false,
            'message' => 'Failed to delete course.'
        ], 500);

    } catch (Throwable $e) {
        sendJson([
            'success' => false,
            'message' => 'Failed to delete course.'
        ], 500);
    }


} else {

    header('Allow: GET, POST, PUT, DELETE');

    sendJson([
        'success' => false,
        'message' => 'Method not allowed.'
    ], 405);
}
