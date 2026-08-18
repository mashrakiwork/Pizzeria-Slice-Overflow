@echo off
title SliceOverflow - local dev

:: Everything is resolved from this file's own folder (%~dp0), so the script
:: works from any clone location and carries no machine-specific paths.
set ROOT=%~dp0

echo =========================================
echo 1. Starting FastAPI backend...
echo =========================================
start "SliceOverflow API" cmd /k "cd /d "%ROOT%backend" && .venv\Scripts\activate && uvicorn app.main:app --reload"

echo =========================================
echo 2. Starting the frontend...
echo =========================================
start "SliceOverflow web" cmd /k "cd /d "%ROOT%frontend" && npm run dev"

echo =========================================
echo Both services are starting up.
echo.
echo   Storefront: http://localhost:5188
echo   API docs:   http://localhost:8000/docs
echo =========================================
