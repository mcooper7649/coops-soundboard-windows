@echo off
echo Fixing SoX PATH issue...
echo.

:: Get the SoX installation path
set "SOX_PATH=C:\Users\koopn\AppData\Local\Microsoft\WinGet\Packages\ChrisBagwell.SoX_Microsoft.Winget.Source_8wekyb3d8bbwe\sox-14.4.2"

:: Check if SoX exists
if not exist "%SOX_PATH%\sox.exe" (
    echo ERROR: SoX not found at expected location: %SOX_PATH%
    echo Please run: winget install sox
    pause
    exit /b 1
)

echo SoX found at: %SOX_PATH%
echo.

:: Add to current session PATH
set "PATH=%PATH%;%SOX_PATH%"
echo Added SoX to current session PATH

:: Test if it works
echo.
echo Testing SoX...
"%SOX_PATH%\sox.exe" --version
if %errorlevel% equ 0 (
    echo.
    echo SUCCESS: SoX is now accessible from command line!
    echo.
    echo To make this permanent, you need to add this path to your system PATH:
    echo %SOX_PATH%
    echo.
    echo You can do this by:
    echo 1. Press Win+R, type "sysdm.cpl", press Enter
    echo 2. Click "Environment Variables"
    echo 3. Under "User variables", find "Path" and click "Edit"
    echo 4. Click "New" and add: %SOX_PATH%
    echo 5. Click OK on all dialogs
    echo.
    echo Or run this script as Administrator to do it automatically.
) else (
    echo ERROR: SoX test failed
)

echo.
pause
