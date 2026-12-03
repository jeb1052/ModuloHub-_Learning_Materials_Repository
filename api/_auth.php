<?php
/**
 * FILE GUIDE — PHP SESSION AND ACCESS CONTROL
 *
 * A session is how PHP remembers a signed-in user across separate HTTP requests. The browser sends
 * the session cookie because api.js uses credentials: "include". startSession() starts/continues it.
 *
 * getCurrentUser() reads the saved user identity from the session. requireLogin() rejects requests
 * without a signed-in user. requireRole() adds a role check, for example student or instructor.
 *
 * Endpoints include this file before private work. Example: modules.php calls requireRole('instructor')
 * before accepting uploads. The frontend may hide buttons, but this backend check is the real gate.
 */

declare(strict_types=1);

/* SESSION AND AUTHENTICATION HELPERS
 * PHP sessions remember which user has signed in between HTTP requests.
 * startSession() starts the session; getCurrentUser() reads session data; requireLogin() blocks anonymous requests.
 * Endpoints include this file before performing actions that require a signed-in user.
 */

function startSession(): void
{
    if (session_status() === PHP_SESSION_NONE) {

        session_set_cookie_params([
            'httponly' => true,
            'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
            'samesite' => 'Lax'
        ]);

        session_start();
    }
}

function getCurrentUser(): ?array
{
    startSession();

    return $_SESSION['user'] ?? null;
}

function requireLogin(): array
{
    $user = getCurrentUser();

    if ($user === null) {
        http_response_code(401);

        echo json_encode([
            'success' => false,
            'message' => 'Please log in first.'
        ]);

        exit;
    }

    return $user;
}

function requireRole(string ...$allowedRoles): array
{
    $user = requireLogin();

    if (!in_array($user['role'], $allowedRoles, true)) {
        http_response_code(403);

        echo json_encode([
            'success' => false,
            'message' => 'You do not have permission to perform this action.'
        ]);

        exit;
    }

    return $user;
}