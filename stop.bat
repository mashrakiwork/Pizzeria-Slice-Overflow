@echo off
setlocal enabledelayedexpansion
title SliceOverflow - stop

:: Stops what launch.bat started. Everything is scoped to this folder
:: (%~dp0), so Python or Node work elsewhere on the machine is never touched.

set "ROOT=%~dp0"
set "SO_ROOT=%ROOT%"
set "ANY="
set "LEFT=0"
set "PORTS=0"

echo ============================================================
echo  Stopping SliceOverflow
echo ============================================================
echo.

:: 1. The two windows launch.bat opened. /T takes their child processes
::    with them - uvicorn's reloader runs the server in a child, which
::    would otherwise keep holding the port after its parent is gone.
for %%W in ("SliceOverflow API" "SliceOverflow web") do (
  set "FOUND="
  for /f "delims=" %%L in ('tasklist /FI "WINDOWTITLE eq %%~W*" /NH /FO CSV 2^>nul ^| findstr /i cmd.exe') do set "FOUND=1"
  if defined FOUND (
    taskkill /FI "WINDOWTITLE eq %%~W*" /T /F >nul 2>&1
    echo   closed the %%~W window
    set "ANY=1"
  )
)

:: 2. Servers whose window was closed by hand keep running on their own.
::    This is also what does the work when the windows have no title to
::    match on. Only a uvicorn started from this folder's virtualenv, or a
::    Vite started from this folder's frontend, is matched - never any other
::    Python or Node process.
for /f %%N in ('powershell -NoProfile -ExecutionPolicy Bypass -Command "$root=$env:SO_ROOT.ToLower(); $p=@(Get-CimInstance Win32_Process | Where-Object { ($_.Name -eq 'python.exe' -and $_.ExecutablePath -and $_.ExecutablePath.ToLower().StartsWith($root) -and $_.CommandLine -match 'uvicorn') -or ($_.Name -eq 'node.exe' -and $_.CommandLine -and $_.CommandLine.ToLower().Contains($root) -and $_.CommandLine -match 'vite') }); foreach ($x in $p) { $null = taskkill /PID $x.ProcessId /T /F }; $p.Count"') do set "LEFT=%%N"
if not "%LEFT%"=="0" (
  echo   stopped %LEFT% server process^(es^) running from this folder
  set "ANY=1"
)

:: 3. Last resort: whatever still holds the two ports. Restricted to
::    Python and Node so an unrelated program keeping the port is left
::    alone and reported below instead.
for /f %%N in ('powershell -NoProfile -ExecutionPolicy Bypass -Command "$n=0; foreach ($port in 8000,5188) { foreach ($c in @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)) { $pr = Get-Process -Id $c.OwningProcess -ErrorAction SilentlyContinue; if ($pr -and ($pr.ProcessName -eq 'python' -or $pr.ProcessName -eq 'node')) { $null = taskkill /PID $pr.Id /T /F; $n++ } } }; $n"') do set "PORTS=%%N"
if not "%PORTS%"=="0" (
  echo   released %PORTS% port^(s^) still held by a stray server
  set "ANY=1"
)

if not defined ANY echo   nothing was running.

echo.
call :report 8000 "backend   "
call :report 5188 "storefront"
echo.
echo ============================================================
pause
exit /b 0

:report
set "BUSY="
for /f %%P in ('netstat -an ^| findstr /r /c:":%~1 " ^| findstr LISTENING') do set "BUSY=1"
if defined BUSY (
  echo   %~2 port %~1 : STILL IN USE by something else
) else (
  echo   %~2 port %~1 : free
)
exit /b 0
