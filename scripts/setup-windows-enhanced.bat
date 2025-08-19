@echo off
setlocal enabledelayedexpansion

echo.
echo ========================================
echo   SoundBoard Windows Setup - Enhanced
echo ========================================
echo.

:: Check if running as administrator
net session >nul 2>&1
if %errorLevel% == 0 (
    echo [INFO] Running as administrator
) else (
    echo [WARNING] Not running as administrator - some features may not work
    echo [INFO] Consider running this script as administrator for best results
    echo.
)

:: Check if Node.js is installed
echo [INFO] Checking Node.js installation...
node --version >nul 2>&1
if %errorLevel% == 0 (
    echo [SUCCESS] Node.js is installed
    for /f "tokens=*" %%i in ('node --version') do set NODE_VERSION=%%i
    echo [INFO] Node.js version: !NODE_VERSION!
) else (
    echo [ERROR] Node.js is not installed
    echo [INFO] Please install Node.js from https://nodejs.org/
    echo [INFO] Choose the LTS version for best compatibility
    pause
    exit /b 1
)

:: Check if npm is available
echo [INFO] Checking npm availability...
npm --version >nul 2>&1
if %errorLevel% == 0 (
    echo [SUCCESS] npm is available
    for /f "tokens=*" %%i in ('npm --version') do set NPM_VERSION=%%i
    echo [INFO] npm version: !NPM_VERSION!
) else (
    echo [ERROR] npm is not available
    echo [INFO] Please reinstall Node.js (npm comes with it)
    pause
    exit /b 1
)

:: Check if SoX is installed
echo.
echo [INFO] Checking SoX installation...
sox --version >nul 2>&1
if %errorLevel% == 0 (
    echo [SUCCESS] SoX is already installed
    for /f "tokens=*" %%i in ('sox --version') do set SOX_VERSION=%%i
    echo [INFO] SoX version: !SOX_VERSION!
) else (
    echo [WARNING] SoX is not installed
    echo [INFO] SoX is REQUIRED for microphone recording to work
    echo.
    echo [INFO] Attempting to install SoX using winget...
    
    :: Try to install SoX using winget
    winget install sox >nul 2>&1
    if %errorLevel% == 0 (
        echo [SUCCESS] SoX installed successfully using winget
        echo [INFO] Please restart your terminal/command prompt after installation
        echo [INFO] Then run this setup script again to verify installation
        pause
        exit /b 0
    ) else (
        echo [ERROR] Failed to install SoX using winget
        echo.
        echo [INFO] Alternative installation methods:
        echo [INFO] 1. Manual download: https://sox.sourceforge.net/
        echo [INFO] 2. Chocolatey: choco install sox
        echo [INFO] 3. Scoop: scoop install sox
        echo.
        echo [INFO] After installing SoX, restart your terminal and run this script again
        pause
        exit /b 1
    )
)

:: Verify SoX installation
echo.
echo [INFO] Verifying SoX installation...
sox --version >nul 2>&1
if %errorLevel% == 0 (
    echo [SUCCESS] SoX is working correctly
) else (
    echo [ERROR] SoX installation verification failed
    echo [INFO] Please restart your terminal and try again
    pause
    exit /b 1
)

:: Install npm dependencies
echo.
echo [INFO] Installing npm dependencies...
npm install
if %errorLevel% == 0 (
    echo [SUCCESS] Dependencies installed successfully
) else (
    echo [ERROR] Failed to install dependencies
    echo [INFO] Please check your internet connection and try again
    pause
    exit /b 1
)

:: Build the application
echo.
echo [INFO] Building the application...
npm run build
if %errorLevel% == 0 (
    echo [SUCCESS] Application built successfully
) else (
    echo [ERROR] Build failed
    echo [INFO] Please check the error messages above
    pause
    exit /b 1
)

:: Test audio functionality
echo.
echo [INFO] Testing audio functionality...
echo [INFO] Running enhanced audio test...
npm run test:audio:enhanced
if %errorLevel% == 0 (
    echo [SUCCESS] Audio test completed successfully
) else (
    echo [WARNING] Audio test had issues
    echo [INFO] Please check the test output above for details
)

:: Create desktop shortcut
echo.
echo [INFO] Creating desktop shortcut...
set DESKTOP_PATH=%USERPROFILE%\Desktop
set SHORTCUT_PATH=!DESKTOP_PATH!\SoundBoard.lnk

if exist "!SHORTCUT_PATH!" (
    echo [INFO] Desktop shortcut already exists
) else (
    echo [INFO] Creating desktop shortcut...
    powershell -Command "$WshShell = New-Object -comObject WScript.Shell; $Shortcut = $WshShell.CreateShortcut('!SHORTCUT_PATH!'); $Shortcut.TargetPath = '!CD!\dist\main\main\main.exe'; $Shortcut.WorkingDirectory = '!CD!'; $Shortcut.Description = 'SoundBoard Audio Application'; $Shortcut.Save()"
    if exist "!SHORTCUT_PATH!" (
        echo [SUCCESS] Desktop shortcut created
    ) else (
        echo [WARNING] Failed to create desktop shortcut
    )
)

:: Final instructions
echo.
echo ========================================
echo   Setup Complete!
echo ========================================
echo.
echo [SUCCESS] SoundBoard is now ready to use!
echo.
echo [INFO] Next steps:
echo [INFO] 1. Start the application: npm start
echo [INFO] 2. Or double-click the desktop shortcut
echo [INFO] 3. Test recording and playback functionality
echo.
echo [INFO] If you encounter issues:
echo [INFO] 1. Run: npm run test:audio:enhanced
echo [INFO] 2. Check Windows microphone permissions
echo [INFO] 3. Make sure SoX is working: sox --version
echo [INFO] 4. Try running as administrator
echo.
echo [INFO] For more help, check WINDOWS_SETUP.md
echo.
pause
