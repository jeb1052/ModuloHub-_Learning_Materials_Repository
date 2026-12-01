<?php
declare(strict_types=1);
require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_rules.php';
header('Content-Type: application/json; charset=utf-8');
requireHttpMethod('POST');
$input = getJsonInput();
requireFields($input, ['name', 'email', 'password', 'role']);
$name = trim((string)$input['name']);
$email = trim((string)$input['email']);
$password = (string)$input['password'];
$role = (string)$input['role'];
$studentNumber = isset($input['student_number']) ? trim((string)$input['student_number']) : '';
if (!isValidLength($name, 2, 100) || !isValidEmail($email) || strlen($password) < 8) {
    sendJson(['success'=>false,'message'=>'Enter a valid name and email. Password must be at least 8 characters.'], 400);
}
if (!in_array($role, ['student','instructor'], true)) sendJson(['success'=>false,'message'=>'Invalid account role.'], 400);
if ($role === 'student' && !preg_match('/^\d{4}-\d-\d{5}$/', $studentNumber)) {
    sendJson(['success'=>false,'message'=>'Student ID must follow the format 2024-1-06084.'], 400);
}
if ($role === 'instructor') $studentNumber = null;
try {
    $pdo = getDB();
    $stmt = $pdo->prepare('INSERT INTO users (name,email,password_hash,role,student_number) VALUES (?,?,?,?,?)');
    $stmt->execute([$name,$email,password_hash($password, PASSWORD_DEFAULT),$role,$studentNumber]);
    sendJson(['success'=>true,'message'=>ucfirst($role).' account created. You may now sign in.'], 201);
} catch (PDOException $e) {
    if ($e->getCode() === '23000') sendJson(['success'=>false,'message'=>'That email address or student ID is already registered.'], 409);
    sendJson(['success'=>false,'message'=>'Account creation failed. Check the database connection.'], 500);
}
