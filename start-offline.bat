@echo off
setlocal
cd /d "%~dp0"

if not exist "node_modules\vite\bin\vite.js" (
  echo Offline dependencies are missing. Run npm install while connected to the internet once.
  pause
  exit /b 1
)

call npm run dev -- --host 127.0.0.1 --open /
