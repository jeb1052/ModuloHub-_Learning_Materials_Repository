<?php

declare(strict_types=1);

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