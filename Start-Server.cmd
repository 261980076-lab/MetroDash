@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
    python Backend\server.py
) else (
    py -3 Backend\server.py
)
if errorlevel 1 pause
