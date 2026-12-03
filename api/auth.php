<?php
/**
 * FILE: api/auth.php
 * PURPOSE: Login, check the current login session, and log out.
 *
 * FRONTEND CONNECTION:
 * - Login.jsx calls the onLogin() function passed down by App.jsx.
 * - App.jsx calls api.login() from frontend/src/api.js.
 * - api.js sends POST /api/auth.php with the email/student ID and password.
 *
 * BACKEND CONNECTION:
 * - _db.php supplies getDB(), which connects to MySQL using PDO.
 * - _auth.php supplies startSession() and getCurrentUser().
 * - _rules.php supplies getJsonInput(), requireFields(), and sendJson().
 * - MySQL users table stores password_hash. This endpoint verifies the password
 *   against that hash; it must never store or return a plain-text password.
 *
 * HTTP METHODS:
 * GET    = check whether the browser is already signed in.
 * POST   = verify credentials and create a PHP session.
 * DELETE = destroy the current PHP session (log out).
 */

declare(strict_types=1);

// Load the database helper so this file can call getDB().
require_once __DIR__ . '/_db.php';

// Load the session/access-control helper so this file can start and read sessions.
require_once __DIR__ . '/_auth.php';

// Load shared JSON input, field validation, and JSON response functions.
require_once __DIR__ . '/_rules.php';

// Tell the browser that normal responses from this endpoint are JSON.
header('Content-Type: application/json; charset=utf-8');

// Start the session or continue the session identified by the browser's cookie.
startSession();

// Read the HTTP method used by the frontend request: GET, POST, or DELETE.
$method = $_SERVER['REQUEST_METHOD'];

// -----------------------------------------------------------------------------
// POST: LOGIN
// -----------------------------------------------------------------------------
if ($method === 'POST') {
    // Read the JSON body sent by api.login() in frontend/src/api.js.
    // The result is a PHP associative array, for example ['email' => '...', 'password' => '...'].
    $input = getJsonInput();

    // Stop the request with HTTP 400 if email or password was not provided.
    requireFields($input, ['email', 'password']);

    // Accept either an email address or a student's student_number in this field.
    // trim() removes accidental spaces before/after the entered identifier.
    $login = trim((string) $input['email']);

    // Keep the password as a string. Do not trim it because spaces can be part of a password.
    $password = (string) $input['password'];

    // Reject empty values before making a database query.
    if ($login === '' || $password === '') {
        sendJson([
            'success' => false,
            'message' => 'Enter your email or student ID and password.',
        ], 400);
    }

    try {
        // getDB() returns the PDO connection created by api/_db.php.
        $pdo = getDB();

        // Prepare a query that searches by email OR, for student accounts, student number.
        // The question marks are placeholders. The user's input is supplied separately below.
        // This is a prepared statement, which helps prevent SQL injection.
        $sql = '
            SELECT
                user_id,
                name,
                email,
                password_hash,
                role,
                student_number
            FROM users
            WHERE email = ?
                OR (role = \'student\' AND student_number = ?)
            LIMIT 1
        ';

        // Ask PDO/MySQL to prepare the SQL statement.
        $statement = $pdo->prepare($sql);

        // Put the entered identifier into both placeholders.
        // The second value only matches student_number when the account role is student.
        $statement->execute([$login, $login]);

        // fetch() gets the matching row as an associative array, or false if no row exists.
        $user = $statement->fetch();

        // password_verify() compares the submitted password with the stored password hash.
        // It does not decrypt the hash; it securely checks whether the password matches it.
        if (!$user || !password_verify($password, $user['password_hash'])) {
            sendJson([
                'success' => false,
                'message' => 'Incorrect email or password.',
            ], 401);
        }

        // Regenerate the session ID after login to reduce session-fixation risk.
        session_regenerate_id(true);

        // Store only the user information needed by later requests in the PHP session.
        // Do not store password or password_hash in the session.
        $_SESSION['user'] = [
            'user_id' => (int) $user['user_id'],
            'name' => $user['name'],
            'email' => $user['email'],
            'role' => $user['role'],
            'student_number' => $user['student_number'],
        ];

        // Return success and the safe user details to api.js/App.jsx.
        // sendJson() prints JSON and exits, so the rest of the file will not run.
        sendJson([
            'success' => true,
            'message' => 'Login successful.',
            'user' => $_SESSION['user'],
        ]);
    } catch (Throwable $error) {
        // Save the technical error in the server's private PHP error log.
        // Do not send SQL details, file paths, or credentials to the browser.
        error_log('ModuloHub Login Error: ' . $error->getMessage());

        // Return a generic HTTP 500 response for unexpected server/database failures.
        sendJson([
            'success' => false,
            'message' => 'Login failed because of a server error.',
        ], 500);
    }
}

// -----------------------------------------------------------------------------
// GET: CHECK THE CURRENT LOGIN SESSION
// -----------------------------------------------------------------------------
if ($method === 'GET') {
    // Read the user information previously stored in $_SESSION during login.
    $user = getCurrentUser();

    // If no user is stored in the session, return HTTP 401 (not authenticated).
    if (!$user) {
        sendJson([
            'success' => false,
            'message' => 'Not logged in.',
        ], 401);
    }

    // Return the current user's safe session information to App.jsx.
    // App.jsx uses this when the browser refreshes to restore the signed-in screen.
    sendJson([
        'success' => true,
        'user' => $user,
    ]);
}

// -----------------------------------------------------------------------------
// DELETE: LOG OUT
// -----------------------------------------------------------------------------
if ($method === 'DELETE') {
    // A visitor must be signed in before asking to log out.
    requireLogin();

    // Remove all values stored in the current PHP session.
    $_SESSION = [];

    // If PHP uses cookies for sessions, expire the browser's session cookie.
    if (ini_get('session.use_cookies')) {
        // Read the cookie settings used when the session was started.
        $cookieParams = session_get_cookie_params();

        // Send an expired cookie with the same settings so the browser deletes it.
        setcookie(
            session_name(),
            '',
            time() - 42000,
            $cookieParams['path'],
            $cookieParams['domain'],
            $cookieParams['secure'],
            $cookieParams['httponly']
        );
    }

    // Destroy the server-side session data.
    session_destroy();

    // Tell React that logout completed successfully.
    sendJson([
        'success' => true,
        'message' => 'Logged out.',
    ]);
}

// If the request used another method, tell the browser which methods are supported.
header('Allow: GET, POST, DELETE');

// Return HTTP 405 because this endpoint does not support the requested method.
sendJson([
    'success' => false,
    'message' => 'Method not allowed.',
], 405);
