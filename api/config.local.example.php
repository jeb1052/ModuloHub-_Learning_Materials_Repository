<?php
/*
 * LOCAL DATABASE CONFIGURATION TEMPLATE
 * Copy this file to config.local.php and enter your local XAMPP database settings.
 * _db.php reads config.local.php only as a fallback after checking hosted config.php and DB_* values.
 * This example contains placeholders and is safe to commit. The real config.local.php is ignored.
 */
// LOCAL DEVELOPMENT ONLY.
// Copy this file to config.local.php and change these values for your XAMPP DB.
// Do NOT upload config.local.php. The hosted app must use the host's config.php
// (outside this project folder) or DB_* environment variables instead.
return [
    'host' => '127.0.0.1',
    'dbname' => 'it304_local',
    'username' => 'root',
    'password' => '',
];
