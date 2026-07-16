@echo off
title Launching Resume Project

echo =========================================
echo 1. Starting FastAPI Backend...
echo =========================================
:: Opens a new cmd window, navigates to backend, activates venv, and runs uvicorn
start cmd /k "cd /d C:\Projects\Pizzeria-Slice-Overflow\backend && .venv\Scripts\activate && uvicorn app.main:app --reload"

echo =========================================
echo 2. Starting Frontend...
echo =========================================
:: Opens a new cmd window, navigates to frontend, and runs the dev server
start cmd /k "cd /d C:\Projects\Pizzeria-Slice-Overflow\frontend && npm run dev"

echo =========================================
echo Both services are starting up!
echo Backend: http://127.0.0.1:8000/docs
echo Frontend: Check the second terminal window for URL.
echo =========================================
pause