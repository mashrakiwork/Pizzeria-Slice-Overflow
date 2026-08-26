@echo off
title SliceOverflow - delete all customer data

:: Resolved from %~dp0 - this file's own folder - so the script carries no
:: machine-specific paths and works from any clone location.
set "ROOT=%~dp0"
set "PY=%ROOT%backend\.venv\Scripts\python.exe"

if not exist "%PY%" (
  echo.
  echo ERROR: no Python virtualenv found at %ROOT%backend\.venv
  echo Create it with:  py -m venv backend\.venv
  echo.
  pause
  exit /b 1
)

echo ==========================================================
echo  Delete ALL customer data
echo ==========================================================
echo.
echo  This permanently removes every user account, all of their
echo  orders, and all one-time login codes.
echo.
echo  The menu - products, deals, coupons - is left untouched.
echo  This cannot be undone.
echo.

set /p CONFIRM=Type YES to continue:
if /I not "%CONFIRM%"=="YES" (
  echo.
  echo Cancelled. Nothing was deleted.
  pause
  exit /b 1
)

echo.
:: Run from backend/ so app.purge is importable; the venv interpreter is
:: addressed by its own absolute path, derived from ROOT.
cd /d "%ROOT%backend"
"%PY%" -m app.purge

echo.
pause
