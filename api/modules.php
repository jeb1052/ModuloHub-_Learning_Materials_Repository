
<?php

declare(strict_types=1);

require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

header('Content-Type: application/json; charset=utf-8');

startSession();

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    // Retrieve modules. // --------------------------------------------------------------------------
    $user = requireLogin();

    $pagination = getPagination();

    $page = $pagination['page'];
    $limit = $pagination['limit'];
    $offset = $pagination['offset'];

    $courseId = $_GET['course_id'] ?? null;

    if ($courseId !== null && !isPositiveInteger($courseId)) {
        sendJson([
            'success' => false,
            'message' => 'Invalid course ID.'
        ], 400);
    }

    try {
        $pdo = getDB();

        if ($user['role'] === 'instructor') {

            $sql = '
                SELECT
                    m.module_id,
                    m.course_id,
                    c.course_name,
                    m.title,
                    m.week_number,
                    m.uploaded_at
                FROM modules m
                INNER JOIN courses c
                    ON m.course_id = c.course_id
                WHERE c.instructor_id = ?
            ';

            $params = [$user['user_id']];

        } else {

            $sql = '
                SELECT
                    m.module_id,
                    m.course_id,
                    c.course_name,
                    m.title,
                    m.week_number,
                    m.uploaded_at
                FROM modules m
                INNER JOIN courses c
                    ON m.course_id = c.course_id
                INNER JOIN enrollments e
                    ON c.course_id = e.course_id
                WHERE e.student_id = ?
            ';

            $params = [$user['user_id']];
        }

        if ($courseId !== null) {
            $sql .= ' AND m.course_id = ?';
            $params[] = (int) $courseId;
        }

        $sql .= '
            ORDER BY m.week_number ASC, m.module_id DESC
            LIMIT ? OFFSET ?
        ';

        $stmt = $pdo->prepare($sql);

        foreach ($params as $index => $value) {
            $stmt->bindValue(
                $index + 1,
                $value,
                PDO::PARAM_INT
            );
        }

        $stmt->bindValue(
            count($params) + 1,
            $limit,
            PDO::PARAM_INT
        );

        $stmt->bindValue(
            count($params) + 2,
            $offset,
            PDO::PARAM_INT
        );

        $stmt->execute();

        $modules = $stmt->fetchAll();

        sendJson([
            'success' => true,
            'message' => 'Modules retrieved successfully.',
            'pagination' => [
                'page' => $page,
                'limit' => $limit
            ],
            'modules' => $modules
        ], 200);

    } catch (Throwable $e) {
        sendJson([
            'success' => false,
            'message' => 'Failed to retrieve modules.'
        ], 500);
    }

} elseif ($method === 'POST') {
    // Upload a module. // --------------------------------------------------------------------------
    $user = requireRole('instructor');

    // Validate ordinary form fields.
    requireFields($_POST, ['course_id', 'title', 'week_number']);

    if (!isPositiveInteger($_POST['course_id'])) {
        sendJson([
            'success' => false,
            'message' => 'Invalid course ID.'
        ], 400);
    }

    if (!isPositiveInteger($_POST['week_number'])) {
        sendJson([
            'success' => false,
            'message' => 'Week number must be a positive integer.'
        ], 400);
    }

    if (!is_string($_POST['title'])) {
        sendJson([
            'success' => false,
            'message' => 'Module title must be text.'
        ], 400);
    }

    $courseId = (int) $_POST['course_id'];
    $weekNumber = (int) $_POST['week_number'];
    $title = trim($_POST['title']);

    if (!isValidLength($title, 1, 200)) {
        sendJson([
            'success' => false,
            'message' => 'Module title must be between 1 and 200 characters.'
        ], 400);
    }

    // Check whether a file was uploaded.
    if (!isset($_FILES['file'])) {
        sendJson([
            'success' => false,
            'message' => 'Please select a file to upload.'
        ], 400);
    }

    $file = $_FILES['file'];

    if ($file['error'] !== UPLOAD_ERR_OK) {
        sendJson([
            'success' => false,
            'message' => 'File upload failed.',
            'upload_error' => $file['error']
        ], 400);
    }

    // Set the maximum file size to 10 MB.
    $maxFileSize = 10 * 1024 * 1024;

    if ($file['size'] > $maxFileSize) {
        sendJson([
            'success' => false,
            'message' => 'File size must not exceed 10 MB.'
        ], 400);
    }

    // Allowed extensions and their MIME types.
    $allowedTypes = [
        'pdf' => ['application/pdf'],
        'doc' => ['application/msword'],
        'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
        'ppt' => ['application/vnd.ms-powerpoint'],
        'pptx' => ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
        'xls' => ['application/vnd.ms-excel'],
        'xlsx' => ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
        'txt' => ['text/plain'],
        'zip' => ['application/zip', 'application/x-zip-compressed']
    ];

    $originalName = $file['name'];
    $extension = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));

    if (!isset($allowedTypes[$extension])) {
        sendJson([
            'success' => false,
            'message' => 'File type is not allowed.'
        ], 400);
    }

    // Detect the actual file MIME type.
    $finfo = finfo_open(FILEINFO_MIME_TYPE);
    $mimeType = finfo_file($finfo, $file['tmp_name']);
    finfo_close($finfo);

    if (!in_array($mimeType, $allowedTypes[$extension], true)) {
        sendJson([
            'success' => false,
            'message' => 'File content does not match its extension.'
        ], 400);
    }

    try {
        $pdo = getDB();

        // Verify that the course belongs to this instructor.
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

        // Prepare the protected storage directory.
        $uploadDirectory = __DIR__ . '/storage/modules/';

        if (!is_dir($uploadDirectory) || !is_writable($uploadDirectory)) {
            sendJson([
                'success' => false,
                'message' => 'Module storage directory is unavailable.'
            ], 500);
        }

        // Generate a unique server-side filename.
        $storedFileName = bin2hex(random_bytes(16)) . '.' . $extension;

        $destination = $uploadDirectory . $storedFileName;

        // Move the uploaded file into protected storage.
        if (!move_uploaded_file($file['tmp_name'], $destination)) {
            sendJson([
                'success' => false,
                'message' => 'Unable to save uploaded file.'
            ], 500);
        }

        // Store the relative file path in the database.
        $filePath = 'storage/modules/' . $storedFileName;

        try {
            $stmt = $pdo->prepare(
                'INSERT INTO modules
                    (course_id, title, week_number, file_path)
                 VALUES (?, ?, ?, ?)'
            );

            $stmt->execute([
                $courseId,
                $title,
                $weekNumber,
                $filePath
            ]);

            $moduleId = (int) $pdo->lastInsertId();

        } catch (Throwable $e) {
            // Remove the file if the database insert fails.
            if (is_file($destination)) {
                unlink($destination);
            }

            throw $e;
        }

        sendJson([
            'success' => true,
            'message' => 'Module uploaded successfully.',
            'module' => [
                'module_id' => $moduleId,
                'course_id' => $courseId,
                'title' => $title,
                'week_number' => $weekNumber
            ]
        ], 201);

    } catch (Throwable $e) {
        sendJson([
            'success' => false,
            'message' => 'Failed to upload module.'
        ], 500);
    }

} elseif ($method === 'PUT') {
    // Update module information. // --------------------------------------------------------------------------
    $user = requireRole('instructor');

    $input = getJsonInput();

    requireFields($input, [
        'module_id',
        'course_id',
        'title',
        'week_number'
    ]);

    if (!isPositiveInteger($input['module_id'])) {
        sendJson([
            'success' => false,
            'message' => 'Invalid module ID.'
        ], 400);
    }

    if (!isPositiveInteger($input['course_id'])) {
        sendJson([
            'success' => false,
            'message' => 'Invalid course ID.'
        ], 400);
    }

    if (!isPositiveInteger($input['week_number'])) {
        sendJson([
            'success' => false,
            'message' => 'Week number must be a positive integer.'
        ], 400);
    }

    if (!is_string($input['title'])) {
        sendJson([
            'success' => false,
            'message' => 'Module title must be text.'
        ], 400);
    }

    $moduleId = (int) $input['module_id'];
    $courseId = (int) $input['course_id'];
    $weekNumber = (int) $input['week_number'];
    $title = trim($input['title']);

    if (!isValidLength($title, 1, 200)) {
        sendJson([
            'success' => false,
            'message' => 'Module title must be between 1 and 200 characters.'
        ], 400);
    }

    try {
        $pdo = getDB();

        // Verify that the module belongs to this instructor.
        $moduleStmt = $pdo->prepare(
            'SELECT m.module_id
             FROM modules m
             INNER JOIN courses c
                ON m.course_id = c.course_id
             WHERE m.module_id = ?
             AND c.instructor_id = ?'
        );

        $moduleStmt->execute([
            $moduleId,
            $user['user_id']
        ]);

        if (!$moduleStmt->fetch()) {
            sendJson([
                'success' => false,
                'message' => 'Module not found.'
            ], 404);
        }

        // Verify that the destination course belongs to this instructor.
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

        // Update the module information.
        $stmt = $pdo->prepare(
            'UPDATE modules
             SET course_id = ?, title = ?, week_number = ?
             WHERE module_id = ?'
        );

        $stmt->execute([
            $courseId,
            $title,
            $weekNumber,
            $moduleId
        ]);

        sendJson([
            'success' => true,
            'message' => 'Module updated successfully.',
            'module' => [
                'module_id' => $moduleId,
                'course_id' => $courseId,
                'title' => $title,
                'week_number' => $weekNumber
            ]
        ], 200);

    } catch (Throwable $e) {
        sendJson([
            'success' => false,
            'message' => 'Failed to update module.'
        ], 500);
    }

} elseif ($method === 'DELETE') {
    // Delete a module. // --------------------------------------------------------------------------
    $user = requireRole('instructor');

    $input = getJsonInput();

    requireFields($input, ['module_id']);

    if (!isPositiveInteger($input['module_id'])) {
        sendJson([
            'success' => false,
            'message' => 'Invalid module ID.'
        ], 400);
    }

    $moduleId = (int) $input['module_id'];

    try {
        $pdo = getDB();

        // Find the module and verify ownership.
        $checkStmt = $pdo->prepare(
            'SELECT m.module_id, m.file_path
             FROM modules m
             INNER JOIN courses c
                ON m.course_id = c.course_id
             WHERE m.module_id = ?
             AND c.instructor_id = ?'
        );

        $checkStmt->execute([
            $moduleId,
            $user['user_id']
        ]);

        $module = $checkStmt->fetch();

        if (!$module) {
            sendJson([
                'success' => false,
                'message' => 'Module not found.'
            ], 404);
        }

        // Delete the module record.
        $stmt = $pdo->prepare(
            'DELETE FROM modules
             WHERE module_id = ?'
        );

        $stmt->execute([$moduleId]);

        // Delete the physical file.
        $filePath = __DIR__ . '/' . $module['file_path'];

        if (is_file($filePath)) {
            if (!unlink($filePath)) {
                error_log(
                    'Unable to delete module file: ' . $filePath
                );
            }
        }

        sendJson([
            'success' => true,
            'message' => 'Module deleted successfully.'
        ], 200);

    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            sendJson([
                'success' => false,
                'message' => 'Cannot delete this module because related download records exist.'
            ], 409);
        }

        sendJson([
            'success' => false,
            'message' => 'Failed to delete module.'
        ], 500);

    } catch (Throwable $e) {
        sendJson([
            'success' => false,
            'message' => 'Failed to delete module.'
        ], 500);
    }

} else {

    header('Allow: GET, POST, PUT, DELETE');

    sendJson([
        'success' => false,
        'message' => 'Method not allowed.'
    ], 405);
}
