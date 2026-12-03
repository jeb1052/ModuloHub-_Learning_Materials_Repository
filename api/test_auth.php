<?php
/**
 * FILE GUIDE — AUTHENTICATION TEST/DIAGNOSTIC SCRIPT
 *
 * This is a development diagnostic, not a normal frontend page. It can help inspect authentication
 * behavior while developing. Do not leave diagnostic endpoints publicly accessible in production:
 * they can reveal implementation details. Remove or restrict this file before public deployment.
 */

declare(strict_types=1);

/* AUTHENTICATION TEST / DEVELOPMENT HELPER
 * Intended for controlled development checks, not as a public production diagnostic.
 * Remove it or restrict access before deploying if it reveals account/session information.
 */

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/_auth.php';

$user = getCurrentUser();

if ($user === null) {
    http_response_code(401);

    echo json_encode([
        'success' => false,
        'message' => 'Not logged in.'
    ]);

    exit;
}

echo json_encode([
    'success' => true,
    'message' => 'You are logged in.',
    'user' => $user
]);