/*
 * FILE GUIDE — LOGIN AND REGISTRATION SCREEN
 *
 * This component collects form values and displays feedback. It does not verify passwords itself.
 * When the form is submitted, it calls onLogin or onRegister — functions passed down by App.jsx.
 * App.jsx calls api.js, api.js sends the request to auth.php or register.php, and PHP checks or
 * creates the account in MySQL. The server response travels back to App.jsx and then to this page.
 *
 * useState: each state variable stores one part of the form or screen (mode, name, email, password,
 * student number, role, errors, and success message). setState functions update the visible screen.
 *
 * revealAccount(): the hidden instructor registration switch is a UI convenience only. It is NOT
 * security. The PHP API must still enforce which roles may register; never trust a browser-only role.
 *
 * demoAccounts: these are public classroom sample credentials. Anyone who can see this page can
 * read them. Use only for evaluation data, never for real/private accounts or personal information.
 */
// LOGIN AND ACCOUNT CREATION PAGE
// Collects credentials and calls callbacks supplied by App.jsx. App.jsx connects those callbacks to api.js.
// PHP auth.php/register.php validate credentials and query/insert users in MySQL.
// Demo credentials below are for classroom evaluation only; never put real users' passwords in frontend code.
import { useState } from "react";
// This page handles sign-in and student account registration.
export default function Login({ onLogin, onRegister, busy, error }) {
    // mode decides whether the form is showing login fields or registration fields.
    const [mode, setMode] = useState("login");

    // Each useState below stores the current value of one form field.
    // The value prop on each input reads this state; onChange updates this state.
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [studentNumber, setStudentNumber] = useState("");
    const [role, setRole] = useState("student");

    // clicks counts clicks on the account button. It is only a demo UI switch,
    // not a security feature. The API must enforce role permissions on the server.
    const [clicks, setClicks] = useState(0);

    // localError belongs to this component. error is passed down from App.jsx.
    const [localError, setLocalError] = useState("");
    const [success, setSuccess] = useState("");

    // Reveal the registration form first. Repeated clicks unlock the instructor
    // registration option for the classroom demo, if the current implementation allows it.
    function revealAccount() {
        if (mode !== "register") {
            setMode("register");
            setRole("student");
            setClicks(1);
            return;
        }

        const nextClickCount = clicks + 1;
        setClicks(nextClickCount);

        if (nextClickCount >= 10) {
            setRole("instructor");
            setLocalError("Instructor registration unlocked.");
        }
    }

    // The form's onSubmit event calls this function.
    // preventDefault() stops the browser from navigating/reloading the page.
    async function submit(event) {
        event.preventDefault();

        // Clear old messages before processing the new submission.
        setLocalError("");
        setSuccess("");

        if (mode === "login") {
            // onLogin is a prop supplied by App.jsx.
            // App.jsx calls api.login(), and api.js sends POST /api/auth.php.
            onLogin(email, password);
            return;
        }

        try {
            // onRegister is also supplied by App.jsx. It calls api.register(),
            // which sends POST /api/register.php to create the account in MySQL.
            // Student number is only included for student accounts.
            await onRegister({
                name,
                email,
                password,
                role,
                student_number: role === "student" ? studentNumber : undefined,
            });

            // Clear the registration fields after the server confirms success.
            setMode("login");
            setName("");
            setPassword("");
            setStudentNumber("");
            setClicks(0);
            setRole("student");
            setSuccess("Your account was created. You can now sign in.");
        } catch (submitError) {
            // Show the message returned through App.jsx from the PHP API.
            setLocalError(submitError.message);
        }
    }

    // Prefer this component's own error; otherwise show the error passed by App.jsx.
    const message = localError || error;

    // These are public classroom evaluation accounts inserted by the demo SQL script.
    // They are displayed on the login page so an evaluator can test both user roles.
    // Never put real users' passwords or private accounts in frontend source code.
    const demoAccounts = [
        {
            role: "Student",
            email: "student@gmail.com",
            id: "2024-1-06084",
            password: "student@12#",
        },
        // {
        //     role: "Student",
        //     email: "student1@gmail.com",
        //     id: "2024-1-12345",
        //     password: "student@12#",
        // },
        // {
        //     role: "Student",
        //     email: "student2@gmail.com",
        //     id: "2024-1-54321",
        //     password: "student@12#",
        // },
        {
            role: "Instructor",
            email: "instructor@gmail.com",
            id: "Email login only",
            password: "instructor@12#",
        },
        // {
        //     role: "Instructor",
        //     email: "instructor1@gmail.com",
        //     id: "Email login only",
        //     password: "instructor@12#",
        // },
    ];

    // JSX below describes what the browser should display.
    // className values connect these elements to CSS selectors in styles/App.css.
    return (
        <main className="login-screen">
            {/* Left-side branding and introduction. This section does not submit data. */}
            <section className="login-art">
                <div className="login-brand">
                    <div className="brand-mark">M</div>
                    <strong>ModuloHub</strong>
                </div>

                <div className="login-message">
                    <span className="eyebrow">LEARN · SHARE · GROW</span>
                    <h1>
                        Your learning materials,
                        <br />
                        all in one place.
                    </h1>
                    <p>
                        A simpler way for instructors to share resources and for
                        students to stay up to date.
                    </p>
                </div>

                <div className="login-decoration">
                    <span>📚</span>
                    <span>✦</span>
                    <span>▤</span>
                </div>

                <small className="login-footnote">
                    ModuloHub · Learning Materials Repository
                </small>
            </section>

            {/* Right-side form. Submitting this form calls the submit() function above. */}
            <section className="login-panel">
                <form className="login-form" onSubmit={submit}>
                    <div className="mobile-login-brand">
                        <div className="brand-mark">M</div>
                        <strong>ModuloHub</strong>
                    </div>

                    {/* The heading changes depending on login/register mode and role. */}
                    <span className="eyebrow">
                        {mode === "login" ? "WELCOME BACK" : "JOIN MODULOHUB"}
                    </span>
                    <h2>
                        {mode === "login"
                            ? "Sign in to your account"
                            : role === "instructor"
                                ? "Instructor registration"
                                : "Create your student account"}
                    </h2>
                    <p className="muted">
                        {mode === "login"
                            ? "Students may use their email or student ID. Instructors use their email."
                            : "Create an account to access your course materials."}
                    </p>

                    {/* Error/success boxes only appear when there is a message to show. */}
                    {message && <div className="alert alert-error">{message}</div>}
                    {success && <div className="alert alert-success">{success}</div>}

                    {/* Full name is required only while creating a new account. */}
                    {mode === "register" && (
                        <label className="field-label">
                            Full name
                            <input
                                value={name}
                                onChange={(event) => setName(event.target.value)}
                                required
                                minLength="2"
                                maxLength="100"
                                placeholder="Your full name"
                                autoComplete="name"
                            />
                        </label>
                    )}

                    {/* Login accepts email or student ID. Registration requires an email. */}
                    <label className="field-label">
                        {mode === "login" ? "Email address or Student ID" : "Email address"}
                        <input
                            type={mode === "login" ? "text" : "email"}
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            required
                            placeholder={
                                mode === "login"
                                    ? "you@example.com or 2024-1-06084"
                                    : "you@example.com"
                            }
                            autoComplete="username"
                        />
                    </label>

                    {/* Student ID appears only for student registration. The pattern checks
                        the expected format in the browser; register.php checks it again. */}
                    {mode === "register" && role === "student" && (
                        <label className="field-label">
                            Student ID number
                            <input
                                value={studentNumber}
                                onChange={(event) => setStudentNumber(event.target.value)}
                                required
                                pattern="[0-9]{4}-[0-9]-[0-9]{5}"
                                placeholder="2024-1-06084"
                            />
                            <small className="field-help">
                                Required format: 2024-1-06084
                            </small>
                        </label>
                    )}

                    {/* The browser masks the password characters while the user types. */}
                    <label className="field-label">
                        Password
                        <input
                            type="password"
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            required
                            minLength="8"
                            placeholder={
                                mode === "login"
                                    ? "Enter your password"
                                    : "At least 8 characters"
                            }
                            autoComplete={
                                mode === "login" ? "current-password" : "new-password"
                            }
                        />
                    </label>

                    {/* busy comes from App.jsx. It disables the button while PHP is responding. */}
                    <button
                        className="button button-primary login-submit"
                        disabled={busy}
                    >
                        {busy
                            ? mode === "login"
                                ? "Signing in..."
                                : "Creating account..."
                            : mode === "login"
                                ? "Sign in"
                                : role === "instructor"
                                    ? "Create instructor account"
                                    : "Create student account"}
                        <span>→</span>
                    </button>

                    {/* Switch between login and registration without leaving the page. */}
                    {mode === "login" ? (
                        <p className="login-note">
                            Don't have an account?{" "}
                            <button
                                type="button"
                                className="text-button"
                                onClick={revealAccount}
                            >
                                Create account
                            </button>
                        </p>
                    ) : (
                        <>
                            <p className="login-note">
                                Already registered?{" "}
                                <button
                                    type="button"
                                    className="text-button"
                                    onClick={() => {
                                        setMode("login");
                                        setRole("student");
                                        setClicks(0);
                                    }}
                                >
                                    Sign in
                                </button>
                            </p>
                            <button
                                type="button"
                                className="instructor-unlock"
                                onClick={revealAccount}
                            >
                                Create account
                            </button>
                        </>
                    )}

                    {/* Demo accounts are visible only on the login screen. map() creates
                        one display card for each object in the demoAccounts array. */}
                    {mode === "login" && (
                        <section className="demo-accounts">
                            <div className="demo-heading">
                                <strong>Demo accounts</strong>
                                <small>For system evaluation</small>
                            </div>

                            <div className="demo-account-list">
                                {demoAccounts.map((account) => (
                                    <div className="demo-account" key={account.email}>
                                        <span className={`demo-role ${account.role.toLowerCase()}`}>
                                            {account.role}
                                        </span>
                                        <strong>{account.email}</strong>
                                        <small>{account.id}</small>
                                        <small>
                                            Password: <strong>{account.password}</strong>
                                        </small>
                                    </div>
                                ))}
                            </div>

                            <p>
                                These are shared classroom evaluation accounts. Do not use
                                them for personal data.
                            </p>
                        </section>
                    )}
                </form>
            </section>
        </main>
    );
}
