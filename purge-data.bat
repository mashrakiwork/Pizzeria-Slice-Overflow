@echo off
title SliceOverflow - delete all customer data

:: Resolved from this file's own folder (%~dp0), so it carries no
:: machine-specific paths and works from any clone location.
set ROOT=%~dp0

echo ==========================================================
echo  Delete ALL customer data
echo ==========================================================
echo.
echo  This permanently removes every user account, all of their
echo  orders, and all one-time login codes.
echo.
echo  The menu (products, deals, coupons) is left untouched.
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
cd /d "%ROOT%backend"
call .venv\Scripts\activate
python -m app.purge

echo.
pause
