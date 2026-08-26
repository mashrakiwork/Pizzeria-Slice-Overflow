@echo off
setlocal enabledelayedexpansion
title SliceOverflow - setup

:: One-time setup for a fresh clone: creates the Python virtualenv, installs
:: the backend and frontend dependencies, applies the database migrations and
:: seeds the menu. Safe to run again - it skips whatever is already done.
::
:: Every path is resolved from %~dp0, the folder this file sits in, so the
:: project can be cloned anywhere and this still works.

set "ROOT=%~dp0"
set "VENV=%ROOT%backend\.venv"
set "PY=%VENV%\Scripts\python.exe"

echo ============================================================
echo  SliceOverflow - setup
echo ============================================================
echo.

:: -----------------------------------------------------------------
:: 1. Find an interpreter to build the virtualenv with. The venv is
::    what everything afterwards uses; this one is only the seed.
:: -----------------------------------------------------------------
set "BOOTPY="
for %%C in ("py -3" "python" "python3") do (
  if not defined BOOTPY (
    %%~C -c "import sys; sys.exit(0 if sys.version_info[:2] >= (3, 12) else 1)" >nul 2>&1
    if !errorlevel! equ 0 set "BOOTPY=%%~C"
  )
)
if not defined BOOTPY goto :no_python
for /f "usebackq delims=" %%V in (`%BOOTPY% -c "import platform; print(platform.python_version())"`) do set "PYVER=%%V"
echo [1/5] Python !PYVER!

:: -----------------------------------------------------------------
:: 2. The virtualenv.
:: -----------------------------------------------------------------
if exist "%PY%" (
  "%PY%" -c "import sys" >nul 2>&1
  if errorlevel 1 (
    echo       backend\.venv exists but its interpreter does not run - rebuilding it.
    rmdir /s /q "%VENV%"
  )
)
if exist "%PY%" (
  echo [2/5] Virtualenv already present.
) else (
  echo [2/5] Creating the virtualenv in backend\.venv ...
  %BOOTPY% -m venv "%VENV%"
  if errorlevel 1 goto :venv_failed
)

:: -----------------------------------------------------------------
:: 3. Backend dependencies, into that virtualenv.
:: -----------------------------------------------------------------
echo [3/5] Installing backend dependencies. The first run downloads them,
echo       which takes a minute.
pushd "%ROOT%backend"
"%PY%" -m pip install --upgrade pip --quiet --disable-pip-version-check
if errorlevel 1 goto :pip_failed
"%PY%" -m pip install -e ".[dev]" --disable-pip-version-check
if errorlevel 1 goto :pip_failed
popd

:: -----------------------------------------------------------------
:: 4. Database: create the schema, then fill the menu if it is empty.
::    --if-empty leaves an existing menu (and the orders that point at
::    it) alone, so running setup.bat again is harmless.
:: -----------------------------------------------------------------
echo [4/5] Preparing the database ...
pushd "%ROOT%backend"
"%PY%" -m alembic upgrade head
if errorlevel 1 goto :db_failed
:: DEBUG=false only for this command, so seeding does not dump every
:: statement it runs. setlocal keeps it out of the parent environment.
set "DEBUG=false"
"%PY%" -m app.seed --if-empty
if errorlevel 1 goto :db_failed
set "DEBUG="
popd

:: -----------------------------------------------------------------
:: 5. Frontend dependencies.
:: -----------------------------------------------------------------
where npm >nul 2>&1
if errorlevel 1 goto :no_node
for /f "usebackq delims=" %%V in (`node -v`) do set "NODEVER=%%V"
set "NODEVER=!NODEVER:v=!"
for /f "tokens=1,2 delims=." %%A in ("!NODEVER!") do (
  set "NODEMAJOR=%%A"
  set "NODEMINOR=%%B"
)
:: Vite needs ^20.19.0 or >=22.12.0.
set "NODEOK="
if !NODEMAJOR! geq 23 set "NODEOK=1"
if !NODEMAJOR! equ 22 if !NODEMINOR! geq 12 set "NODEOK=1"
if !NODEMAJOR! equ 20 if !NODEMINOR! geq 19 set "NODEOK=1"
if not defined NODEOK goto :old_node
echo [5/5] Installing frontend dependencies with npm ^(Node !NODEVER!^). The
echo       first run downloads them, which takes a few minutes.
pushd "%ROOT%frontend"
call npm install
if errorlevel 1 goto :npm_failed
popd

echo.
echo ============================================================
echo  Setup complete.
echo.
echo  Start the app:      launch.bat
echo  Reach it by phone:  launch-mobile.bat
echo ============================================================
echo.
pause
exit /b 0

:no_python
echo.
echo ERROR: no Python 3.12 or newer was found.
echo.
echo Install it from https://www.python.org/downloads/ and tick
echo "Add python.exe to PATH" in the installer, then run setup.bat again.
goto :failed

:venv_failed
echo.
echo ERROR: could not create the virtualenv at
echo   %VENV%
echo Check that the drive is writable and that the Python install is complete.
goto :failed

:pip_failed
echo.
echo ERROR: installing the backend dependencies failed - see the output above.
echo The first run needs a working internet connection.
goto :failed

:db_failed
echo.
echo ERROR: preparing the database failed - see the output above.
goto :failed

:no_node
echo.
echo ERROR: Node.js was not found.
echo Install Node.js 20.19+ or 22.12+ from https://nodejs.org/ and run
echo setup.bat again. Reopen this window afterwards so it picks up the
echo new PATH.
goto :failed

:old_node
echo.
echo ERROR: Node.js !NODEVER! is too old - Vite needs 20.19+ or 22.12+.
echo Update it from https://nodejs.org/ then run setup.bat again.
goto :failed

:npm_failed
echo.
echo ERROR: npm install failed - see the output above.
goto :failed

:failed
echo.
pause
exit /b 1
