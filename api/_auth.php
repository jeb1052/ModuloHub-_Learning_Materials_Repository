<?php

declare(strict_types=1);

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