@echo off
cd /d "%~dp0"

echo =========================================
echo   Updating files in the dist folder
echo =========================================

set DIST_DIR=dist\MiyabiAddressBookApp

if exist "%DIST_DIR%" goto UPDATE_FILES

echo %DIST_DIR% not found.
echo Automatically running python build_dist.py to perform initial build...
echo.
python build_dist.py
if errorlevel 1 goto BUILD_ERROR

echo.
echo =========================================
echo   Initial build completed!
echo =========================================
pause
exit /b 0

:BUILD_ERROR
echo.
echo [ERROR] Failed to run build_dist.py.
pause
exit /b 1

:UPDATE_FILES
echo.
echo [1/2] Copying app and docs folders...
xcopy /Y /S /E /I "app" "%DIST_DIR%\app"
if exist "docs" xcopy /Y /S /E /I "docs" "%DIST_DIR%\docs"

echo.
echo [2/2] Copying other related files...
if exist "settings.json" copy /Y "settings.json" "%DIST_DIR%\" > nul
if exist "requirements.txt" copy /Y "requirements.txt" "%DIST_DIR%\" > nul
if exist "README.md" copy /Y "README.md" "%DIST_DIR%\" > nul

echo.
echo =========================================
echo   Update completed!
echo   * If you added new libraries (requirements.txt),
echo     you need to run python build_dist.py again.
echo =========================================
pause
exit /b 0
