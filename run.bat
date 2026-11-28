@echo off
cd /d "%~dp0"
echo ===================================================
echo   MiyabiAddressBookApp...
echo ===================================================
echo.

REM Check if port 8000 is already in use
netstat -ano | findstr :8000 | findstr LISTENING >nul
if not errorlevel 1 (
    echo Server is already running on port 8000.
    echo Opening browser...
    start http://127.0.0.1:8000
    goto :eof
)

REM Install requirements
python -m pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to install requirements.
    echo Please make sure Python is installed and added to your PATH.
    pause
    exit /b %errorlevel%
)

echo.
echo Starting application server...
python app/main.py %*
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to start the application.
    pause
)