@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || goto fail
if not exist node_modules\@ffmpeg-installer\ffmpeg call npm ci
if errorlevel 1 goto fail
call npm run video-model
if errorlevel 1 goto fail
if not exist .venv\Scripts\python.exe py -3.12 -m venv .venv
if errorlevel 1 goto fail
set "PYTHON=%CD%\.venv\Scripts\python.exe"
if exist .venv\ready goto launch
"%PYTHON%" -m pip install torch==2.7.1 --index-url https://download.pytorch.org/whl/cpu
if errorlevel 1 goto fail
"%PYTHON%" -m pip install -r requirements.txt
if errorlevel 1 goto fail
echo installed > .venv\ready
:launch
echo Open http://127.0.0.1:3000 in your browser. Keep this window open.
set "START_VIDEO=1"
node server.mjs local
if not errorlevel 1 exit /b
:fail
echo Check Node 24, Python 3.12, internet and available disk space. See README.md
pause
