<?php
/**
 * DATABASE CONNECTION — shared by every PHP endpoint.
 *
 * FRONTEND -> API -> DATABASE:
 * React calls /api/auth.php, /api/courses.php, etc. Those PHP files include
 * this file and call getDB(). getDB() opens ONE PDO connection and reuses it
 * for the rest of the request. PDO sends SQL to the MySQL database.
 *
 * DEPLOYMENT CONFIG ORDER:
 * 1) ../../config.php : hosting platform's private server config (same format
 *    as the instructor template: db_host, db_name, db_user, db_pass).
 * 2) environment variables: DB_HOST, DB_NAME, DB_USER, DB_PASS.
 * 3) api/config.local.php: local XAMPP settings only; never upload this file.
 *
 * The old version always required config.local.php and always used its XAMPP
 * database credentials. That is the key deployment mismatch in this project.
 */

declare(strict_types=1);

function loadDatabaseConfig(): array
{
    $serverConfig = dirname(__DIR__, 2) . '/config.php';
    if (is_file($serverConfig)) {
        $config = require $serverConfig;
        if (is_array($config)) {
            return normalizeDatabaseConfig($config);
        }
    }

    $env = [
        'host' => getenv('DB_HOST') ?: '',
        'dbname' => getenv('DB_NAME') ?: '',
        'username' => getenv('DB_USER') ?: '',
        'password' => getenv('DB_PASS') ?: '',
    ];
    if ($env['host'] !== '' && $env['dbname'] !== '' && $env['username'] !== '') {
        return $env;
    }

    $localConfig = __DIR__ . '/config.local.php';
    if (is_file($localConfig)) {
        $config = require $localConfig;
        if (is_array($config)) {
            return normalizeDatabaseConfig($config);
        }
    }

    throw new RuntimeException('Database configuration was not found. Configure the hosting config.php or DB_* environment variables.');
}

function normalizeDatabaseConfig(array $config): array
{
    // Accept both this project's old key names and the instructor template's names.
    $normalized = [
        'host' => $config['host'] ?? $config['db_host'] ?? '',
        'dbname' => $config['dbname'] ?? $config['db_name'] ?? '',
        'username' => $config['username'] ?? $config['db_user'] ?? '',
        'password' => $config['password'] ?? $config['db_pass'] ?? '',
    ];

    if ($normalized['host'] === '' || $normalized['dbname'] === '' || $normalized['username'] === '') {
        throw new RuntimeException('Database configuration is incomplete. Check host, database name, and username.');
    }

    return $normalized;
}

function getDB(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $config = loadDatabaseConfig();
    $dsn = "mysql:host={$config['host']};dbname={$config['dbname']};charset=utf8mb4";

    $pdo = new PDO($dsn, $config['username'], $config['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    return $pdo;
}

// Any uncaught PHP/database exception becomes JSON instead of a blank HTML 500.
// The real error is written to the host's private PHP error log, not exposed to users.
set_exception_handler(function (Throwable $error): void {
    error_log('ModuloHub API: ' . $error->getMessage() . ' in ' . $error->getFile() . ':' . $error->getLine());
    if (!headers_sent()) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
    }
    echo json_encode(['success' => false, 'message' => 'A server error occurred. Check the PHP error log.']);
    exit;
});
