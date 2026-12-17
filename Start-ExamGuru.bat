@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\Start-ExamGuru.ps1"
if errorlevel 1 (
  echo.
  echo ExamGuru could not start. Read the message above and try again.
  pause
)
