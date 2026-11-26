<?php

declare(strict_types=1);

require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

startSession();

header('Content-Type: application/json; charset=utf-8');

if (session_status() !== PHP_SESSION_ACTIVE) {
    sendJson([
        'success' => false,
        'message' => 'PHP session did not start.',
        'session_status' => session_status()
    ], 500);
}
// ------------------------------------------------------------------------ \\
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'POST') {
    // Login will go here. // --------------------------------------------------------------------------
    $input = getJsonInput();

    requireFields($input, ['email', 'password']);

    $email = trim($input['email']);
    $password = $input['password'];

    if (!isValidEmail($email)) {
        sendJson([
            'success' => false,
            'message' => 'Invalid email address.'
        ], 400);
    }

    if (!is_string($password) || $password === '') {
        sendJson([
            'success' => false,
            'message' => 'Password is required.'
        ], 400);
    }

    try {
        $pdo = getDB();

        $stmt = $pdo->prepare(
            'SELECT user_id, name, email, password_hash, role
             FROM users
             WHERE email = ?'
        );

        $stmt->execute([$email]);

        $user = $stmt->fetch();

        if (!$user || !password_verify($password, $user['password_hash'])) {
            sendJson([
                'success' => false,
                'message' => 'Invalid email or password.'
            ], 401);
        }

        session_regenerate_id(true);

        $_SESSION['user'] = [
            'user_id' => (int) $user['user_id'],
            'name' => $user['name'],
            'email' => $user['email'],
            'role' => $user['role']
        ];

        sendJson([
            'success' => true,
            'message' => 'Login successful.',
            'user' => $_SESSION['user']
        ], 200);

    } catch (Throwable $e) {
        sendJson([
            'success' => false,
            'message' => 'Login failed due to a server error.'
        ], 500);
    }

} elseif ($method === 'GET') {
    // Current user will go here.// --------------------------------------------------------------------------
    $user = getCurrentUser();

    if ($user === null) {
        sendJson([
            'success' => false,
            'message' => 'Not logged in.'
        ], 401);
    }

    sendJson([
        'success' => true,
        'message' => 'Currently logged in.',
        'user' => $user
    ], 200);

} elseif ($method === 'DELETE') {
    // Logout will go here. // --------------------------------------------------------------------------

    $user = requireLogin();

    $_SESSION = [];

    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();

        setcookie(
            session_name(),
            '',
            time() - 42000,
            $params['path'],
            $params['domain'],
            $params['secure'],
            $params['httponly']
        );
    }

    session_destroy();

    sendJson([
        'success' => true,
        'message' => 'Logout successful.'
    ], 200);

} else {

    header('Allow: GET, POST, DELETE');

    sendJson([
        'success' => false,
        'message' => 'Method not allowed.'
    ], 405);
}

?>