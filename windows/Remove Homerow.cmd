@echo off
if not exist "%~dp0files\install.ps1" (
  echo Please extract the whole zip first: right-click it and choose "Extract All".
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0files\install.ps1" -Remove
if errorlevel 1 echo Something went wrong. You can still open files\app\index.html in Edge.
pause
