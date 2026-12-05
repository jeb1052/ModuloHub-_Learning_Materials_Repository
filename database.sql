-- DATABASE STRUCTURE GUIDE — BACKEND STORAGE
-- This file defines the tables PHP endpoints use through _db.php and PDO.
-- users stores login identities and password hashes; courses stores instructor-owned courses;
-- enrollments connects students to courses; modules stores learning-material metadata and disk paths;
-- downloads records student activity; notifications stores messages shown in the React notification page.
-- Foreign keys connect related records and help MySQL maintain valid relationships.
-- IMPORTANT: this is a RESET script. The DROP TABLE statements below delete existing table data.
-- Back up first. For adding demo users to an existing database, run database/seed-demo-accounts.sql instead.

-- MODULOHUB DATABASE RESET
-- Importing this file DROPS and recreates the ModuloHub tables below.
-- Export/backup your existing database first if you need to keep its records.
-- No CREATE DATABASE or USE statements: select your database in phpMyAdmin first.

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS downloads;
DROP TABLE IF EXISTS modules;
DROP TABLE IF EXISTS enrollments;
DROP TABLE IF EXISTS courses;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
  user_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('instructor','student') NOT NULL,
  student_number VARCHAR(20) NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_student_number_role CHECK ((role='student' AND student_number IS NOT NULL) OR (role='instructor' AND student_number IS NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE courses (
  course_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  course_code VARCHAR(20) NOT NULL UNIQUE,
  course_name VARCHAR(150) NOT NULL,
  description TEXT NULL,
  instructor_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_courses_instructor FOREIGN KEY (instructor_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE enrollments (
  enrollment_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id INT UNSIGNED NOT NULL,
  course_id INT UNSIGNED NOT NULL,
  enrolled_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_student_course (student_id, course_id),
  CONSTRAINT fk_enrollments_student FOREIGN KEY (student_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_enrollments_course FOREIGN KEY (course_id) REFERENCES courses(course_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE modules (
  module_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  course_id INT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL,
  previous_title VARCHAR(200) NULL,
  week_number INT UNSIGNED NOT NULL,
  file_path VARCHAR(255) NOT NULL,
  uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_modules_course FOREIGN KEY (course_id) REFERENCES courses(course_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE downloads (
  download_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id INT UNSIGNED NOT NULL,
  module_id INT UNSIGNED NOT NULL,
  downloaded_filename VARCHAR(255) NULL,
  downloaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_downloads_module (module_id),
  CONSTRAINT fk_downloads_student FOREIGN KEY (student_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_downloads_module FOREIGN KEY (module_id) REFERENCES modules(module_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notifications (
  notification_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  module_id INT UNSIGNED NULL,
  course_id INT UNSIGNED NOT NULL,
  message VARCHAR(255) NOT NULL,
  old_title VARCHAR(200) NULL,
  new_title VARCHAR(200) NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notifications_user (user_id, created_at),
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_module FOREIGN KEY (module_id) REFERENCES modules(module_id) ON DELETE SET NULL,
  CONSTRAINT fk_notifications_course FOREIGN KEY (course_id) REFERENCES courses(course_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- CLASSROOM DEMO ACCOUNTS
-- These are evaluation-only accounts. They are inserted when this SQL file is imported.
-- Student accounts use student@12#; instructor accounts use instructor@12#.
-- The values below are PASSWORD_HASH() outputs, not plain-text passwords.
-- Students may sign in with either email OR student_number; instructors use email.
INSERT INTO users (user_id,name,email,password_hash,role,student_number) VALUES
(1,'Demo Instructor','instructor@gmail.com','$2y$12$VY2CLk6yLTJW.16lonbNn.XIDo.uafxspzAu7k6ApsW.eLoz/xflq','instructor',NULL),
-- (2,'Maria Instructor 1','instructor1@gmail.com','$2y$12$VY2CLk6yLTJW.16lonbNn.XIDo.uafxspzAu7k6ApsW.eLoz/xflq','instructor',NULL),
(2,'Demo Student','student@gmail.com','$2y$12$yiFNXwmxiXhZOu6OA73Eturk7LXSZa3JbwNNV80x75Fvsg0qAYMiW','student','2024-1-06084');
-- (4,'Kerwin Student 1','student1@gmail.com','$2y$12$yiFNXwmxiXhZOu6OA73Eturk7LXSZa3JbwNNV80x75Fvsg0qAYMiW','student','2024-1-12345'),
-- (5,'Bobet Student 2','student2@gmail.com','$2y$12$yiFNXwmxiXhZOu6OA73Eturk7LXSZa3JbwNNV80x75Fvsg0qAYMiW','student','2024-1-54321');

INSERT INTO courses (course_id,course_code,course_name,description,instructor_id) VALUES
(1,'MH-DEMO01','Introduction to ModuloHub','A sample course for testing course discovery and self-enrollment.',1);

-- A small sample text file is included at api/storage/modules/modulohub-welcome.txt.
INSERT INTO modules (module_id,course_id,title,week_number,file_path) VALUES
(1,1,'Welcome to ModuloHub.txt',1,'storage/modules/modulohub-welcome.txt');
