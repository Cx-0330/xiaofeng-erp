@echo off
cd /d "%~dp0"
set PORT=8089
where python >nul 2>nul
if errorlevel 1 goto try_py
start "Xiaofeng ERP Server" /min python -m http.server %PORT% --bind 127.0.0.1
goto open_browser
:try_py
where py >nul 2>nul
if errorlevel 1 goto open_file
start "Xiaofeng ERP Server" /min py -m http.server %PORT% --bind 127.0.0.1
goto open_browser
:open_file
start "" "index.html"
exit /b
:open_browser
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:%PORT%/?demo=1"
