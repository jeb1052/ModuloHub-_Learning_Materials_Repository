/*
 * FILE GUIDE — REACT STARTUP
 *
 * index.html contains the empty element with id="root". This file finds that element and asks
 * React to render App.jsx inside it. App.jsx is the parent controller for the whole interface.
 * The CSS import loads the application's visual rules; it does not communicate with the API.
 */
// FRONTEND ENTRY POINT
// Vite loads this file first. It asks React to render App.jsx inside the root element in index.html.
// This starts the browser application; it does not connect directly to MySQL.
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles/App.css";
createRoot(document.getElementById("root")).render(<React.StrictMode><App /></React.StrictMode>);
