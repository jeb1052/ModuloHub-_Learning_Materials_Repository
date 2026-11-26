<?php

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);

    echo json_encode([
        'success' => false,
        'message' => 'Method not allowed.'
    ]);

    exit;
}

try {
    require_once __DIR__ . '/_db.php';

    $pdo = getDB();
    $pdo->query('SELECT 1');

    http_response_code(200);

    echo json_encode([
        'success' => true,
        'message' => 'ModuloHub API is running.',
        'database' => 'connected'
    ]);

} catch (Throwable $e) {
    http_response_code(500);

    echo json_encode([
        'success' => false,
        'message' => 'Database connection failed.'
    ]);
}