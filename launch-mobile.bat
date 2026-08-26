@echo off
title SliceOverflow - local dev (reachable on your LAN)

:: Every path below is resolved from %~dp0 - the full path of the folder this
:: launcher itself sits in. Nothing is hardcoded to one machine and nothing is
:: guessed from the current directory, so the project can be moved, renamed or
:: cloned anywhere and this still works, however it is started.
set "ROOT=%~dp0"

:: The virtualenv's interpreter is invoked directly instead of going through
:: Scripts\activate. activate.bat bakes in the absolute path the venv was
:: created at and puts it on PATH without checking it exists, so it breaks
:: silently once the project folder moves. python.exe always resolves its own
:: venv from its own location.
set "PY=%ROOT%backend\.venv\Scripts\python.exe"

if not exist "%PY%" (
  echo.
  echo ERROR: the project has not been set up yet - no virtualenv at
  echo   %ROOT%backend\.venv
  echo.
  echo Run setup.bat once, then start this again.
  echo.
  pause
  exit /b 1
)

if not exist "%ROOT%frontend\node_modules" (
  echo.
  echo ERROR: the frontend dependencies are not installed.
  echo.
  echo Run setup.bat once, then start this again.
  echo.
  pause
  exit /b 1
)

:: Refuse to start on top of an instance that is already running. The second
:: backend cannot bind the port, so its window would close on a stack trace
:: while the storefront kept talking to the first one.
call :check_port 8000 "the backend"
if errorlevel 1 exit /b 1
call :check_port 5188 "the storefront"
if errorlevel 1 exit /b 1

echo =========================================
echo 1. Starting FastAPI backend...
echo =========================================
:: The backend stays on localhost. Vite proxies /api to it from this machine,
:: so the phone only ever talks to the dev server.
:: /d sets the new window's working directory, so the command itself stays a
:: plain relative path - no nested quoting, no absolute paths.
start "SliceOverflow API" /d "%ROOT%backend" cmd /k ".venv\Scripts\python.exe -m uvicorn app.main:app --reload"

echo =========================================
echo 2. Starting the frontend, exposed on the LAN...
echo =========================================
:: --host binds Vite to every network interface so other devices can reach it.
start "SliceOverflow web" /d "%ROOT%frontend" cmd /k "npm run dev -- --host"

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

goto :eof

:check_port
:: %1 = port, %2 = what normally listens there
set "PORTBUSY="
for /f %%P in ('netstat -an ^| findstr /r /c:":%~1 " ^| findstr LISTENING') do set "PORTBUSY=1"
if defined PORTBUSY (
  echo.
  echo ERROR: port %~1 is already in use, so %~2 cannot start.
  echo.
  echo SliceOverflow is most likely already running - look for its windows and
  echo close them, then start this again.
  echo.
  pause
  exit /b 1
)
exit /b 0
