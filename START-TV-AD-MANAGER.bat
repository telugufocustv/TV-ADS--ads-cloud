@echo off
setlocal
cd /d "%~dp0"
title TV AD MANAGER PRO - START

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Please install Node.js 18+.
  pause
  exit /b 1
)

if not exist "node_modules\vite\bin\vite.js" (
  echo First setup: installing packages...
  call npm install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)

if not exist "node_modules\react\package.json" (
  echo Required packages are missing. Running npm install...
  call npm install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)

echo.
echo Starting Backend on http://localhost:3001 ...
start "TV AD MANAGER - BACKEND" cmd /k "cd /d "%~dp0" && node server.js"

timeout /t 2 /nobreak >nul

echo Starting Web on http://localhost:5173 ...
start "TV AD MANAGER - WEB" cmd /k "cd /d "%~dp0" && npx vite --host 0.0.0.0"

timeout /t 5 /nobreak >nul
start "" "http://localhost:5173"

echo.
echo TV AD MANAGER PRO is starting.
echo Keep the Backend and Web windows open while using the app.
exit /b 0
