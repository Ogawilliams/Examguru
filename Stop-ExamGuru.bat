@echo off
setlocal
cd /d "%~dp0deployment"
docker compose down
if errorlevel 1 pause
