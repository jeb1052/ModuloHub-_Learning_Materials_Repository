<?php

declare(strict_types=1);

require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_rules.php';

header('Content-Type: application/json; charset=utf-8');

// --------------------------------------------------
// 1. Allow POST requests only
// --------------------------------------------------

requireHttpMethod('POST');

// --------------------------------------------------
// 2. Receive registration information
// --------------------------------------------------

$input = getJsonInput();

requireFields($input, [
    'name',
    'email',
    'password',
    'role'
]);

// --------------------------------------------------
// 3. Validate input types
// --------------------------------------------------

if (
    !is_string($input['name']) ||
    !is_string($input['email']) ||
    !is_string($input['password']) ||
    !is_string($input['role'])
) {
    sendJson([
        'success' => false,
        'message' => 'Invalid input types.'
    ], 400);
}

// --------------------------------------------------
// 4. Clean and prepare input
// --------------------------------------------------

$name = trim($input['name']);
$email = strtolower(trim($input['email']));
$password = $input['password'];
$role = $input['role'];

// --------------------------------------------------
// 5. Validate name
// --------------------------------------------------

if (!isValidLength($name, 2, 100)) {
    sendJson([
        'success' => false,
        'message' => 'Name must be between 2 and 100 characters.'
    ], 400);
}

// --------------------------------------------------
// 6. Validate email
// --------------------------------------------------

if (!isValidEmail($email)) {
    sendJson([
        'success' => false,
        'message' => 'Invalid email address.'
    ], 400);
}

// --------------------------------------------------
// 7. Validate password
// --------------------------------------------------

if (strlen($password) < 8 || strlen($password) > 72) {
    sendJson([
        'success' => false,
        'message' => 'Password must be between 8 and 72 bytes.'
    ], 400);
}

// --------------------------------------------------
// 8. Validate role
// --------------------------------------------------

if (!in_array($role, ['student', 'instructor'], true)) {
    sendJson([
        'success' => false,
        'message' => 'Invalid account role.'
    ], 400);
}

// --------------------------------------------------
// 9. Create account
// --------------------------------------------------

try {

    $pdo = getDB();

    // Check whether email already exists

    $checkStmt = $pdo->prepare(
        'SELECT user_id
         FROM users
         WHERE email = ?'
    );

    $checkStmt->execute([$email]);

    if ($checkStmt->fetch()) {
        sendJson([
            'success' => false,
            'message' => 'Email address is already registered.'
        ], 409);
    }

    // Hash password

    $passwordHash = password_hash(
        $password,
        PASSWORD_DEFAULT
    );

    // Insert new account

    $stmt = $pdo->prepare(
        'INSERT INTO users (name, email, password_hash, role)
         VALUES (?, ?, ?, ?)'
    );

    $stmt->execute([
        $name,
        $email,
        $passwordHash,
        $role
    ]);

    // Get newly created user ID

    $userId = (int) $pdo->lastInsertId();

    // Return successful response

    sendJson([
        'success' => true,
        'message' => 'Account created successfully.',
        'user' => [
            'user_id' => $userId,
            'name' => $name,
            'email' => $email,
            'role' => $role
        ]
    ], 201);

} catch (PDOException $e) {

    if ($e->getCode() === '23000') {
        sendJson([
            'success' => false,
            'message' => 'Email address is already registered.'
        ], 409);
    }

    sendJson([
        'success' => false,
        'message' => 'Registration failed due to a server error.'
    ], 500);
}
?>