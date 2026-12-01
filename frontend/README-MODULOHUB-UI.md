# ModuloHub frontend

This is the React + Vite frontend for the ModuloHub PHP/MySQL application.

## Run on Windows

1. Start Apache and MySQL in XAMPP.
2. Confirm the database `modulo_hub` has been imported from the root `database.sql`.
3. Open a terminal in this `frontend` folder.
4. Run `npm install`.
5. Run `npm run dev`.
6. Open the local Vite URL printed by the terminal (normally `http://localhost:5173`).

The Vite proxy forwards relative `/api/...` requests to the PHP project under XAMPP `htdocs`. Do not hardcode a localhost URL in React API calls.

## Features

- Student and instructor sign-in and registration.
- Student registration requires an ID such as `2024-1-06084`.
- Instructor registration is revealed after 10 clicks on the registration control.
- Course discovery by course code/name and student self-enrollment.
- Student Home shows enrolled course cards only; students open a course card to view its learning materials.
- Course cards show the instructor name instead of student-count numbers.
- Instructor course details show enrolled students and per-student material download status.
- Upload titles are derived from the selected filename (without the extension); stored file names do not use UUIDs.
- Student-only in-app notifications after a material file is replaced.
- Instructor download monitoring can be filtered by course and enrolled student.
- Search, filters, accurate 20-record pagination, and responsive desktop/mobile layouts with larger text.

See the root `README.md` for database reset instructions, demo accounts, endpoint details, and the testing checklist.
