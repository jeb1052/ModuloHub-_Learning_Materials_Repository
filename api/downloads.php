<?php

declare(strict_types=1);

require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

header('Content-Type: application/json; charset=utf-8');

startSession();

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    // Retrieve download history or download a file.

    $user = requireLogin();

    $moduleId = $_GET['module_id'] ?? null;

    // If module_id is provided, process a file download.
    if ($moduleId !== null) {

        if (!isPositiveInteger($moduleId)) {
            sendJson([
                'success' => false,
                'message' => 'Invalid module ID.'
            ], 400);
        }

        $moduleId = (int) $moduleId;

        try {
            $pdo = getDB();

            // Retrieve the module and its course owner.
            $stmt = $pdo->prepare(
                'SELECT
                    m.module_id,
                    m.title,
                    m.file_path,
                    c.course_id,
                    c.instructor_id
                 FROM modules m
                 INNER JOIN courses c
                    ON m.course_id = c.course_id
                 WHERE m.module_id = ?'
            );

            $stmt->execute([$moduleId]);

            $module = $stmt->fetch();

            if (!$module) {
                sendJson([
                    'success' => false,
                    'message' => 'Module not found.'
                ], 404);
            }

            // Check whether the user is allowed to access this module.
            if ($user['role'] === 'student') {

                $accessStmt = $pdo->prepare(
                    'SELECT enrollment_id
                     FROM enrollments
                     WHERE student_id = ? AND course_id = ?'
                );

                $accessStmt->execute([
                    $user['user_id'],
                    $module['course_id']
                ]);

                if (!$accessStmt->fetch()) {
                    sendJson([
                        'success' => false,
                        'message' => 'You are not enrolled in this course.'
                    ], 403);
                }

            } elseif ($user['role'] === 'instructor') {

                if ((int) $module['instructor_id'] !== (int) $user['user_id']) {
                    sendJson([
                        'success' => false,
                        'message' => 'You do not have permission to access this module.'
                    ], 403);
                }

            } else {
                sendJson([
                    'success' => false,
                    'message' => 'You do not have permission to access this module.'
                ], 403);
            }

            // Resolve and verify the stored file location.
            $storageDirectory = realpath(
                __DIR__ . '/storage/modules'
            );

            $filePath = realpath(
                __DIR__ . '/' . $module['file_path']
            );

            if (
                $storageDirectory === false ||
                $filePath === false ||
                !is_file($filePath) ||
                !is_readable($filePath) ||
                !str_starts_with(
                    $filePath,
                    $storageDirectory . DIRECTORY_SEPARATOR
                )
            ) {
                sendJson([
                    'success' => false,
                    'message' => 'Module file is unavailable.'
                ], 404);
            }

            // Record the download only when the requester is a student.
            if ($user['role'] === 'student') {

                $downloadStmt = $pdo->prepare(
                    'INSERT INTO downloads (student_id, module_id)
                     VALUES (?, ?)'
                );

                $downloadStmt->execute([
                    $user['user_id'],
                    $moduleId
                ]);
            }

            // Detect the actual file MIME type.
            $finfo = finfo_open(FILEINFO_MIME_TYPE);
            $mimeType = finfo_file($finfo, $filePath);
            finfo_close($finfo);

            if ($mimeType === false) {
                $mimeType = 'application/octet-stream';
            }

            // Prepare the filename shown to the user.
            $extension = strtolower(
                pathinfo($filePath, PATHINFO_EXTENSION)
            );

            $downloadName = $module['title'] . '.' . $extension;

            // Send the file instead of a JSON response.
            header_remove('Content-Type');

            header('Content-Type: ' . $mimeType);

            header(
                "Content-Disposition: attachment; filename*=UTF-8''"
                . rawurlencode($downloadName)
            );

            header('Content-Length: ' . filesize($filePath));
            header('X-Content-Type-Options: nosniff');

            while (ob_get_level() > 0) {
                ob_end_clean();
            }

            readfile($filePath);
            exit;

        } catch (Throwable $e) {
            sendJson([
                'success' => false,
                'message' => 'Failed to download module.'
            ], 500);
        }
    }

    // If module_id is absent, retrieve download history or statistics.
    $pagination = getPagination();

    $page = $pagination['page'];
    $limit = $pagination['limit'];
    $offset = $pagination['offset'];

    try {
        $pdo = getDB();

        if ($user['role'] === 'instructor') {

            $sql = '
                SELECT
                    m.module_id,
                    m.title,
                    m.week_number,
                    c.course_id,
                    c.course_name,
                    COUNT(d.download_id) AS download_count
                FROM modules m
                INNER JOIN courses c
                    ON m.course_id = c.course_id
                LEFT JOIN downloads d
                    ON m.module_id = d.module_id
                WHERE c.instructor_id = ?
                GROUP BY
                    m.module_id,
                    m.title,
                    m.week_number,
                    c.course_id,
                    c.course_name
                ORDER BY download_count DESC
                LIMIT ? OFFSET ?
            ';

            $stmt = $pdo->prepare($sql);

            $stmt->bindValue(1, $user['user_id'], PDO::PARAM_INT);
            $stmt->bindValue(2, $limit, PDO::PARAM_INT);
            $stmt->bindValue(3, $offset, PDO::PARAM_INT);

        } elseif ($user['role'] === 'student') {

            $sql = '
                SELECT
                    d.download_id,
                    d.module_id,
                    m.title,
                    m.week_number,
                    c.course_name,
                    DATE_FORMAT(
                        d.downloaded_at,
                        "%Y-%m-%d | %H:%i:%s"
                    ) AS downloaded_at
                FROM downloads d
                INNER JOIN modules m
                    ON d.module_id = m.module_id
                INNER JOIN courses c
                    ON m.course_id = c.course_id
                WHERE d.student_id = ?
                ORDER BY d.downloaded_at DESC
                LIMIT ? OFFSET ?
            ';


            $stmt = $pdo->prepare($sql);

            $stmt->bindValue(1, $user['user_id'], PDO::PARAM_INT);
            $stmt->bindValue(2, $limit, PDO::PARAM_INT);
            $stmt->bindValue(3, $offset, PDO::PARAM_INT);

        } else {
            sendJson([
                'success' => false,
                'message' => 'Invalid user role.'
            ], 403);
        }

        $stmt->execute();

        $downloads = $stmt->fetchAll();

        sendJson([
            'success' => true,
            'message' => 'Download records retrieved successfully.',
            'pagination' => [
                'page' => $page,
                'limit' => $limit
            ],
            'downloads' => $downloads
        ], 200);

    } catch (Throwable $e) {
        sendJson([
            'success' => false,
            'message' => 'Failed to retrieve download records.'
        ], 500);
    }


} else {

    header('Allow: GET');

    sendJson([
        'success' => false,
        'message' => 'Method not allowed.'
    ], 405);
}
