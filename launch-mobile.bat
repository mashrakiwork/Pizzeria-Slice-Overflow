@echo off
title SliceOverflow - local dev (reachable on your LAN)

:: Resolved from this file's own folder, so the script carries no
:: machine-specific paths and works from any clone location.
set ROOT=%~dp0

echo =========================================
echo 1. Starting FastAPI backend...
echo =========================================
:: The backend stays on localhost. Vite proxies /api to it from this machine,
:: so the phone only ever talks to the dev server.
start "SliceOverflow API" cmd /k "cd /d "%ROOT%backend" && .venv\Scripts\activate && uvicorn app.main:app --reload"

echo =========================================
echo 2. Starting the frontend, exposed on the LAN...
echo =========================================
:: --host binds Vite to every network interface so other devices can reach it.
start "SliceOverflow web" cmd /k "cd /d "%ROOT%frontend" && npm run dev -- --host"

echo =========================================
echo Both services are starting up.
echo.
echo   On this machine: http://localhost:5188
echo.
echo   On your phone:   see the "Network:" address Vite prints in the
echo                    frontend window. It is detected at run time, so it
echo                    is correct whichever network you are on.
echo.
echo Your phone has to be on the same Wi-Fi. If Windows asks about the
echo firewall for Node.js, allow it on Private networks.
echo =========================================
