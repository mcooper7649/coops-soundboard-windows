@echo off
echo ========================================
echo    VB-Cable Virtual Audio Bridge Setup
echo ========================================
echo.

echo This script will help you install VB-Cable Virtual Audio Device
echo to resolve Discord audio conflicts permanently.
echo.

echo Step 1: Downloading VB-Cable...
echo.

REM Create temp directory
if not exist "%TEMP%\vb-cable-setup" mkdir "%TEMP%\vb-cable-setup"
cd /d "%TEMP%\vb-cable-setup"

REM Download VB-Cable (latest version)
echo Downloading VB-Cable Virtual Audio Device...
powershell -Command "& {[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri 'https://download.vb-audio.com/Download_CABLE/VBCABLE_Driver_Pack43.zip' -OutFile 'VBCABLE_Driver_Pack43.zip'}"

if not exist "VBCABLE_Driver_Pack43.zip" (
    echo Failed to download VB-Cable. Please download manually from:
    echo https://vb-audio.com/Cable/
    echo.
    pause
    exit /b 1
)

echo Download completed successfully!
echo.

echo Step 2: Extracting files...
powershell -Command "Expand-Archive -Path 'VBCABLE_Driver_Pack43.zip' -DestinationPath '.' -Force"

echo Extraction completed!
echo.

echo Step 3: Installing VB-Cable...
echo.
echo IMPORTANT: You will need to run this as Administrator!
echo Right-click this script and select "Run as administrator"
echo.

if exist "VBCABLE_Driver_Pack43\VBCABLE_Setup_x64.exe" (
    echo Found installer: VBCABLE_Setup_x64.exe
    echo.
    echo Starting installation...
    echo Please follow the installation prompts.
    echo.
    start /wait "VBCABLE_Setup_x64.exe"
    
    echo.
    echo Installation completed!
    echo.
    echo Step 4: Restart your computer when prompted
    echo After restart, VB-Cable will be available as an audio device.
    echo.
    echo Step 5: Configure SoundBoard to use VB-Cable
    echo 1. Open SoundBoard
    echo 2. Go to Settings
    echo 3. Select "VB-Cable Virtual Audio Device" as output device
    echo 4. Set Discord to use a different audio device
    echo.
    
) else (
    echo Installer not found. Please check the extracted files.
    dir
)

echo.
echo Setup script completed!
echo.
pause
