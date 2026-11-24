-- -- Your tables and sample data.
-- -- The server imports this file into YOUR database whenever it changes
-- -- (that resets the tables, so keep your sample data in here).
-- -- Do NOT add CREATE DATABASE or USE lines; the server picks the database for you.

-- CREATE TABLE notes (
--   id INT AUTO_INCREMENT PRIMARY KEY,
--   title VARCHAR(200) NOT NULL,
--   created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
-- ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- INSERT INTO notes (title) VALUES
--   ('Welcome! This note came from database.sql'),
--   ('Edit or delete me to test your API');

CREATE TABLE users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('instructor','student') NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------

CREATE TABLE courses (
  course_id INT AUTO_INCREMENT PRIMARY KEY,
  course_name VARCHAR(150) NOT NULL,
  description TEXT,
  instructor_id INT NOT NULL,

  FOREIGN KEY (instructor_id)
    REFERENCES users(user_id)
)ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------

CREATE TABLE enrollments (
  enrollment_id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  course_id INT NOT NULL,

  FOREIGN KEY (student_id)
    REFERENCES users(user_id),

  FOREIGN KEY (course_id)
    REFERENCES courses(course_id),

  UNIQUE (student_id, course_id)
)ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------

CREATE TABLE modules (
  module_id INT AUTO_INCREMENT PRIMARY KEY,
  course_id INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  week_number INT NOT NULL,
  file_path VARCHAR(255) NOT NULL,
  uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (course_id)
    REFERENCES courses(course_id)
)ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------

CREATE TABLE downloads (
  download_id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  module_id INT NOT NULL,
  downloaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (student_id)
    REFERENCES users(user_id),

  FOREIGN KEY (module_id)
    REFERENCES modules(module_id)
)ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;