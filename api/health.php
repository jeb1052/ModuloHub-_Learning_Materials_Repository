<?php
/**
 * FILE GUIDE — DEPLOYMENT HEALTH CHECK
 *
 * Open /api/health.php in a browser. This endpoint checks that PHP can load the DB helper and run a
 * tiny SELECT 1 query. A successful result proves basic PHP-to-MySQL connectivity only; it does not
 * prove that every table, upload directory, login flow, or role permission is correct.
 */

declare(strict_types=1);

/* API HEALTH CHECK
 * A deployment diagnostic that verifies PHP can load the API and connect to MySQL.
 * A successful response confirms basic connectivity only; it does not test every feature or permission.
 */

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