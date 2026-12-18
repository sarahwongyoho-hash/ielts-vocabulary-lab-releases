@echo off
setlocal
cd /d "%~dp0"
echo ==============================================
echo IELTS Vocabulary Lab - Windows Build v0.3.0
echo ==============================================
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed or is not in PATH.
  echo Please install Node.js LTS, then reopen this window.
  pause
  exit /b 1
)
call npm install
if errorlevel 1 goto failed
call npm run dist:win
if errorlevel 1 goto failed
echo.
echo Build complete. Check the release folder.
pause
exit /b 0
:failed
echo.
echo Build failed. Please copy the error message for support.
pause
exit /b 1
