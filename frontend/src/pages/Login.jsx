import { useState } from "react";

// This page handles sign-in and student account registration.
export default function Login({onLogin,onRegister,busy,error}) {
  const [mode,setMode]=useState("login");
  const [name,setName]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [studentNumber,setStudentNumber]=useState("");
  const [role,setRole]=useState("student");
  const [clicks,setClicks]=useState(0);
  const [localError,setLocalError]=useState("");
  const [success,setSuccess]=useState("");

  // Ten clicks reveal instructor registration for the classroom demo.
  function revealAccount(){
    if(mode!=="register"){setMode("register");setRole("student");setClicks(1);return;}
    const next=clicks+1;setClicks(next);
    if(next>=10){setRole("instructor");setLocalError("Instructor registration unlocked.");}
  }
  async function submit(e){
    e.preventDefault();setLocalError("");setSuccess("");
    if(mode==="login"){onLogin(email,password);return;}
    try{
      await onRegister({name,email,password,role,student_number:role==="student"?studentNumber:undefined});
      setMode("login");setName("");setPassword("");setStudentNumber("");setClicks(0);setRole("student");
      setSuccess("Your account was created. You can now sign in.");
    }catch(err){setLocalError(err.message);}
  }
  const message=localError||error;
  const demoAccounts=[
    {role:"Student",email:"student@gmail.com",id:"2024-1-06084"},
    // {role:"Student",email:"student1@gmail.com",id:"2024-1-12345"},
    // {role:"Student",email:"student2@gmail.com",id:"2024-1-54321"},
    {role:"Instructor",email:"instructor@gmail.com",id:"Email login only"},
    // {role:"Instructor",email:"instructor1@gmail.com",id:"Email login only"},
  ];
  return <main className="login-screen">
    <section className="login-art">
      <div className="login-brand"><div className="brand-mark">M</div><strong>ModuloHub</strong></div>
      <div className="login-message"><span className="eyebrow">LEARN · SHARE · GROW</span><h1>Your learning materials,<br/>all in one place.</h1><p>A simpler way for instructors to share resources and for students to stay up to date.</p></div>
      <div className="login-decoration"><span>📚</span><span>✦</span><span>▤</span></div>
      <small className="login-footnote">ModuloHub · Learning Materials Repository</small>
    </section>
    <section className="login-panel">
      <form className="login-form" onSubmit={submit}>
        <div className="mobile-login-brand"><div className="brand-mark">M</div><strong>ModuloHub</strong></div>
        <span className="eyebrow">{mode==="login"?"WELCOME BACK":"JOIN MODULOHUB"}</span>
        <h2>{mode==="login"?"Sign in to your account":role==="instructor"?"Instructor registration":"Create your student account"}</h2>
        <p className="muted">{mode==="login"?"Students may use their email or student ID. Instructors use their email.":"Create an account to access your course materials."}</p>
        {message&&<div className="alert alert-error">{message}</div>}
        {success&&<div className="alert alert-success">{success}</div>}
        {mode==="register"&&<label className="field-label">Full name<input value={name} onChange={e=>setName(e.target.value)} required minLength="2" maxLength="100" placeholder="Your full name" autoComplete="name"/></label>}
        <label className="field-label">{mode==="login"?"Email address or Student ID":"Email address"}<input type={mode==="login"?"text":"email"} value={email} onChange={e=>setEmail(e.target.value)} required placeholder={mode==="login"?"you@example.com or 2024-1-06084":"you@example.com"} autoComplete="username"/></label>
        {mode==="register"&&role==="student"&&<label className="field-label">Student ID number<input value={studentNumber} onChange={e=>setStudentNumber(e.target.value)} required pattern="[0-9]{4}-[0-9]-[0-9]{5}" placeholder="2024-1-06084"/><small className="field-help">Required format: 2024-1-06084</small></label>}
        <label className="field-label">Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength="8" placeholder={mode==="login"?"Enter your password":"At least 8 characters"} autoComplete={mode==="login"?"current-password":"new-password"}/></label>
        <button className="button button-primary login-submit" disabled={busy}>{busy?(mode==="login"?"Signing in...":"Creating account..."):mode==="login"?"Sign in":role==="instructor"?"Create instructor account":"Create student account"}<span>→</span></button>
        {mode==="login"?<p className="login-note">Don't have an account? <button type="button" className="text-button" onClick={revealAccount}>Create account</button></p>:<><p className="login-note">Already registered? <button type="button" className="text-button" onClick={()=>{setMode("login");setRole("student");setClicks(0);}}>Sign in</button></p><button type="button" className="instructor-unlock" onClick={revealAccount}>Create account</button></>}
        {mode==="login"&&<section className="demo-accounts"><div className="demo-heading"><strong>Demo accounts</strong><small>For system evaluation</small></div><div className="demo-account-list">{demoAccounts.map(a=><div className="demo-account" key={a.email}><span className={`demo-role ${a.role.toLowerCase()}`}>{a.role}</span><strong>{a.email}</strong><small>{a.id}</small></div>)}</div><p>Shared password: <strong>123456789</strong></p></section>}
      </form>
    </section>
  </main>;
}
