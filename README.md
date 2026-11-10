## My system: <# ModuloHub: Learning Materials Repository>

**Developer:** <Jeb Y. Avila> (<BSIT-3A>)

### The problem in my own words
<!-- INSTRUCTION: 2 to 4 sentences: who has the problem, what goes wrong today, and what your system will fix. -->
**ANSWER:**
- The problem occurs when the instructors share modules through different group chats and online drives. This happens because they don't have a centralized repository which makes it difficult for students to find the correct and latest files, especially when older versions are still being circulated. As a result, students may miss important learning materials or use outdated files. To address this problem, ModuloHub will provide a centralized repository where instructors can post course materials and the enrolled students can always access the latest version.

### Roles
| Role | What they can do |
| --- | --- |
| instructors | Login, Create courses, Edit courses, Delete courses, Upload modules, Replace modules, Delete modules, Monitor dowloads |
| students | Login, Download modules, view download history, search modules |

### Resources (my database tables)
| Resource | Fields |
| --- | --- |
| users | user_id, name, email, password, role |
| enrollments | enrollment_id, student_id, course_id |
| courses | course_id, course_name, description, instructor_id |
| modules | module_id, course_id, title, week_number, file_path |
| downloads | download_id, student_id, module_id, download_date |

### Key feature
<!-- 1 to 2 sentences: what the system computes or blocks, and why it has to be checked in PHP, not only in React. -->
- ModuloHub ensures that students can only download modules from courses that they are enrolled in and instructors can monitor download records to see which students have and have not downloaded. This is checked in PHP because each user has specific access rights that must be verified on the server and that is why frontend restrictions alone is not enough.

### Rules (who can do what)
# Instrutors
- <Can create and manage only their own courses and modules.>
- <Can upload, replace, and delete modules belonging to their courses.>
- <Can monitor students download for their courses.>
- <Cannot modify another instructors courses or modules.>

# Students
- <Can view courses they are enrolled in.>
- <Can access and download modules from their enrolled courses.>
- <Cannot upload, replace, or delete modules.>
- <Cannot access materials from courses they are not enrolled in.>














<!-- &&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
END NOTES:

created: Nov. 11 2026 | 6:33pm
1. naa naka dapit sa Number 4
2. sabta imong problem
3. tiwasa ni unya gabie.

continued: Nov. 11, 2026 | 9:27am
HAHAHAHAHAHAH 





&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&& -->