## My system: <# ModuloHub: Learning Materials Repository>

**Developer:** Jeb Y. Avila (BSIT-3A)

### The problem in my own words
<!-- INSTRUCTION: 2 to 4 sentences: who has the problem, what goes wrong today, and what your system will fix. -->
- The problem occurs when the instructors share modules through different group chats and online drives. This happens because they don't have a centralized repository which makes it difficult for students to find the correct and latest files, especially when older versions are still being circulated. As a result, students may miss important learning materials or use outdated files. To address this problem, ModuloHub will provide a centralized repository where instructors can post course materials and the enrolled students can always access the latest version.

### Roles
| Role | What they can do |
| --- | --- |
| instructors | Login, Create courses, Edit courses, Delete courses, Upload modules, Replace modules, Delete modules, Monitor dowloads |
| students | Login, Download modules, view download history, search modules |

### Resources (my database tables)
| Resource | Fields |
| --- | --- |
| users | user_id, name, email, password_hash, role, student_number, created_at |
| courses | course_id, course_code, course_name, description, instructor_id, created_at |
| enrollments | enrollment_id, student_id, course_id, enrolled_at |
| modules | module_id, course_id, title, week_number, file_path, uploaded_at, updated_at |
| downloads | download_id, student_id, module_id, downloaded_at |
| notifications | notification_id, user_id, module_id, course_id, message, created_at |

### Key feature
<!-- 1 to 2 sentences: what the system computes or blocks, and why it has to be checked in PHP, not only in React. -->
- ModuloHub ensures that students can only download modules from courses that they are enrolled in and instructors can monitor download records to see which students have and have not downloaded. This is checked in PHP because each user has specific access rights that must be verified on the server and that is why frontend restrictions alone is not enough.


### Rules (who can do what)
##### Instrutors
- Can create and manage only their own courses and materials.
- Can upload one or multiple learning-material files to a course and assign a week number.
- Can replace and delete materials belonging to their own courses.
- Can view the original material filenames and the number of times each material has been downloaded.
- Can search, filter, sort, paginate, and switch between grid and list layouts on supported lists.
- Can view enrolled students, their student IDs, the number of materials they have downloaded, their download progress, and their latest download activity.
- Can monitor download records for their own courses only.
- Cannot modify another instructor's courses or materials.
- Cannot access instructor-only functions using a student account.

##### Students
- Can search for available courses and join a course using its course code.
- Can view courses they are enrolled in.
- Can access and download materials from their enrolled courses only.
- Can download the same file that the instructor uploaded, using its original filename.
- Can view their own download history.
- Can receive update notifications when an instructor replaces a learning material in a course they joined.
- Cannot upload, replace, or delete learning materials.
- Cannot access materials or download records belonging to other students or courses they are not enrolled in.














<!-- &&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
END NOTES:

created: Nov. 8 2026 | 6:33pm
1. naa naka dapit sa Number 4
2. sabta imong problem
3. tiwasa ni unya gabie.

continued: Nov. 10, 2026 | 9:27am
HAHAHAHAHAHAH 

&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&& -->
