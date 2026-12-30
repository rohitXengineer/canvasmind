@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || goto fail
if not exist node_modules\@ffmpeg-installer\ffmpeg call npm ci
if errorlevel 1 goto fail
call npm run model
if errorlevel 1 goto fail
echo Open http://127.0.0.1:3000 in your browser. Keep this window open.
node server.mjs local
if not errorlevel 1 exit /b
:fail
echo Check Node 24, your internet connection and available disk space.
pause
