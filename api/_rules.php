<?php
/**
 * FILE GUIDE — SHARED API INPUT/OUTPUT RULES
 *
 * Every endpoint needs predictable input and output. This file contains reusable helpers so each
 * endpoint does not have to repeat JSON parsing, required-field checks, pagination, and JSON output.
 *
 * getJsonInput() reads the JSON body created by JSON.stringify() in frontend/src/api.js.
 * requireFields() checks that expected values were supplied. getPagination() safely limits list size.
 * sendJson() sets the HTTP status and returns JSON that api.js parses back into JavaScript.
 *
 * These helpers validate request shape; each endpoint must still enforce ownership, role, and business
 * rules before changing records. Validation in React is helpful for users but is not security.
 */

// 1 --------------------------------------------------------------------------
declare(strict_types=1);

/* SHARED API RULES AND RESPONSE HELPERS
 * These functions parse JSON, validate input, and return JSON responses consistently.
 * An endpoint calls these helpers before trusting user input or writing to the database.
 * This is server-side PHP; React does not import this file.
 */

function sendJson(array $data, int $statusCode = 200): void
{
    http_response_code($statusCode);

    header('Content-Type: application/json; charset=utf-8');

    echo json_encode($data);

    exit;
}
// 2 --------------------------------------------------------------------------
function requireHttpMethod(string ...$allowedMethods): void
{
    $currentMethod = $_SERVER['REQUEST_METHOD'];

    if (!in_array($currentMethod, $allowedMethods, true)) {
        header('Allow: ' . implode(', ', $allowedMethods));

        sendJson([
            'success' => false,
            'message' => 'Method not allowed.'
        ], 405);
    }
}
// 3 --------------------------------------------------------------------------
function getJsonInput(): array
{
    $rawBody = file_get_contents('php://input');

    if ($rawBody === false || trim($rawBody) === '') {
        sendJson([
            'success' => false,
            'message' => 'Request body is empty.'
        ], 400);
    }

    try {
        $data = json_decode(
            $rawBody,
            false,
            512,
            JSON_THROW_ON_ERROR
        );
    } catch (JsonException $e) {
        sendJson([
            'success' => false,
            'message' => 'Invalid JSON format.'
        ], 400);
    }

    if (!$data instanceof stdClass) {
        sendJson([
            'success' => false,
            'message' => 'JSON body must be an object.'
        ], 400);
    }

    return (array) $data;
}
// 4 --------------------------------------------------------------------------
function requireFields(array $data, array $fields): void
{
    foreach ($fields as $field) {

        if (
            !isset($data[$field]) ||
            (is_string($data[$field]) && trim($data[$field]) === '')
        ) {
            sendJson([
                'success' => false,
                'message' => "The {$field} field is required."
            ], 400);
        }
    }
}
// 5 --------------------------------------------------------------------------
function isValidEmail(string $email): bool
{
    return filter_var($email, FILTER_VALIDATE_EMAIL) !== false;
}
// 6 --------------------------------------------------------------------------
function isPositiveInteger(mixed $value): bool
{
    $validated = filter_var($value, FILTER_VALIDATE_INT);

    return $validated !== false && $validated > 0;
}
// 7 --------------------------------------------------------------------------
function getPagination(): array
{
    $page = filter_var(
        $_GET['page'] ?? 1,
        FILTER_VALIDATE_INT
    );

    $limit = filter_var(
        $_GET['limit'] ?? 20,
        FILTER_VALIDATE_INT
    );

    if ($page === false || $page < 1) {
        $page = 1;
    }

    if ($limit === false || $limit < 1) {
        $limit = 20;
    }

    // Prevent users from requesting too many records.
    $limit = min($limit, 100);

    $offset = ($page - 1) * $limit;

    return [
        'page' => $page,
        'limit' => $limit,
        'offset' => $offset
    ];
}
// 8 --------------------------------------------------------------------------
function isValidLength(
    string $value,
    int $minLength,
    int $maxLength
): bool {
    // Shared hosting may not enable mbstring; fall back to strlen so this helper
    // does not crash the whole API with an undefined-function fatal error.
    $length = function_exists('mb_strlen') ? mb_strlen(trim($value)) : strlen(trim($value));

    return $length >= $minLength && $length <= $maxLength;
}
