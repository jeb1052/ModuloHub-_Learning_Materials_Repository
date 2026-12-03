<?php
/**
 * FILE GUIDE — STUDENT NOTIFICATIONS API
 *
 * The Notifications screen asks api.js for the current student's notifications. GET returns the feed;
 * PUT marks one notification as read. PHP uses the session user ID in SQL so one student cannot alter
 * another student's notification. The JSON response updates React state and the unread badge.
 */
// Student notification feed and read-state endpoint.
declare(strict_types=1);
/* NOTIFICATIONS API ENDPOINT
 * Returns notifications belonging to the current user and updates their read status.
 * PHP identifies the user from the session and uses MySQL to retrieve/update the correct rows.
 */
require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';
header('Content-Type: application/json; charset=utf-8');
startSession();
$user = requireRole('student');
try  {
    $pdo = getDB();
    // GET: return only notifications whose user_id matches the signed-in student.
    if ($_SERVER['REQUEST_METHOD'] === 'GET')  {
        // Return both the old and new names so the update is understandable at a glance.
        $stmt = $pdo->prepare('SELECT n.notification_id,n.message,n.is_read,DATE_FORMAT(n.created_at, "%Y-%m-%d | %H:%i:%s") AS created_at,n.module_id,n.course_id,n.old_title,n.new_title,m.title AS module_title,c.course_name FROM notifications n LEFT JOIN modules m ON m.module_id=n.module_id LEFT JOIN courses c ON c.course_id=n.course_id WHERE n.user_id=? ORDER BY n.created_at DESC LIMIT 50');
        $stmt->execute([$user['user_id']]);
        $items = $stmt->fetchAll();
        $unread = 0;
        foreach ($items as $item) if (!(int)$item['is_read']) $unread++;
        sendJson(['success'=>true, 'notifications'=>$items, 'unread_count'=>$unread]);
    }
    // PUT: mark one notification as read. Both notification_id and user_id are checked for ownership.
    if ($_SERVER['REQUEST_METHOD'] === 'PUT')  {
        $input = getJsonInput();
        $notificationId = (int)($input['notification_id'] ?? 0);
        if ($notificationId <= 0) sendJson(['success'=>false, 'message'=>'Invalid notification.'], 400);
        // Ownership check prevents one student from marking another student's notification as read.
        $stmt = $pdo->prepare('UPDATE notifications SET is_read=1 WHERE notification_id=? AND user_id=?');
        $stmt->execute([$notificationId, $user['user_id']]);
        $find = $pdo->prepare('SELECT notification_id,module_id,course_id FROM notifications WHERE notification_id=? AND user_id=?');
        $find->execute([$notificationId, $user['user_id']]);
        $notification = $find->fetch();
        if (!$notification) sendJson(['success'=>false, 'message'=>'Notification not found.'], 404);
        sendJson(['success'=>true, 'notification'=>$notification]);
    }
    header('Allow: GET, PUT');
    sendJson(['success'=>false, 'message'=>'Method not allowed.'], 405);
}
catch (Throwable $e)  {
    sendJson(['success'=>false, 'message'=>'Could not process notifications.'], 500);
}
