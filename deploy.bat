@echo off
rem BrewNote deploy launcher for Windows. Double-click this file.
rem It runs deploy.ps1 with the execution policy relaxed for this one run only.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0deploy.ps1"
echo.
pause
