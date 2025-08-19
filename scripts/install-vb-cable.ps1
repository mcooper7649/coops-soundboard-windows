# VB-Cable Virtual Audio Bridge Setup Script
# Run as Administrator for best results

param(
    [switch]$SkipDownload,
    [switch]$SkipInstall
)

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "   VB-Cable Virtual Audio Bridge Setup" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if running as Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole] "Administrator")
if (-not $isAdmin) {
    Write-Host "⚠️  WARNING: This script is not running as Administrator" -ForegroundColor Yellow
    Write-Host "   Some operations may fail. Consider running as Administrator." -ForegroundColor Yellow
    Write-Host ""
}

# Create temp directory
$tempDir = Join-Path $env:TEMP "vb-cable-setup"
if (-not (Test-Path $tempDir)) {
    New-Item -ItemType Directory -Path $tempDir -Force | Out-Null
}
Set-Location $tempDir

Write-Host "📁 Working directory: $tempDir" -ForegroundColor Green
Write-Host ""

if (-not $SkipDownload) {
    Write-Host "Step 1: Downloading VB-Cable..." -ForegroundColor Cyan
    Write-Host ""
    
    try {
        # Set TLS 1.2 for download
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        
        $downloadUrl = "https://download.vb-audio.com/Download_CABLE/VBCABLE_Driver_Pack43.zip"
        $zipFile = "VBCABLE_Driver_Pack43.zip"
        
        Write-Host "Downloading from: $downloadUrl" -ForegroundColor Gray
        Write-Host "This may take a few minutes..." -ForegroundColor Gray
        
        Invoke-WebRequest -Uri $downloadUrl -OutFile $zipFile -UseBasicParsing
        
        if (Test-Path $zipFile) {
            $fileSize = [math]::Round((Get-Item $zipFile).Length / 1MB, 2)
            Write-Host "✅ Download completed successfully! ($fileSize MB)" -ForegroundColor Green
        } else {
            throw "Download file not found"
        }
    } catch {
        Write-Host "❌ Download failed: $($_.Exception.Message)" -ForegroundColor Red
        Write-Host ""
        Write-Host "Please download manually from:" -ForegroundColor Yellow
        Write-Host "https://vb-audio.com/Cable/" -ForegroundColor Cyan
        Write-Host ""
        Read-Host "Press Enter to continue or Ctrl+C to exit"
        return
    }
    
    Write-Host ""
}

if (Test-Path "VBCABLE_Driver_Pack43.zip") {
    Write-Host "Step 2: Extracting files..." -ForegroundColor Cyan
    Write-Host ""
    
    try {
        Expand-Archive -Path "VBCABLE_Driver_Pack43.zip" -DestinationPath "." -Force
        Write-Host "✅ Extraction completed!" -ForegroundColor Green
    } catch {
        Write-Host "❌ Extraction failed: $($_.Exception.Message)" -ForegroundColor Red
        return
    }
    
    Write-Host ""
}

if (Test-Path "VBCABLE_Driver_Pack43\VBCABLE_Setup_x64.exe") {
    Write-Host "Step 3: Installing VB-Cable..." -ForegroundColor Cyan
    Write-Host ""
    
    if (-not $isAdmin) {
        Write-Host "⚠️  WARNING: Installation may fail without Administrator privileges" -ForegroundColor Yellow
        Write-Host "   Consider running this script as Administrator" -ForegroundColor Yellow
        Write-Host ""
    }
    
    Write-Host "Found installer: VBCABLE_Setup_x64.exe" -ForegroundColor Green
    Write-Host ""
    Write-Host "Starting installation..." -ForegroundColor Gray
    Write-Host "Please follow the installation prompts." -ForegroundColor Gray
    Write-Host ""
    
    try {
        $installerPath = Join-Path $tempDir "VBCABLE_Driver_Pack43\VBCABLE_Setup_x64.exe"
        Start-Process -FilePath $installerPath -Wait
        
        Write-Host ""
        Write-Host "✅ Installation completed!" -ForegroundColor Green
        Write-Host ""
        
        Write-Host "Step 4: Next Steps" -ForegroundColor Cyan
        Write-Host "==================" -ForegroundColor Cyan
        Write-Host ""
        Write-Host "1. Restart your computer when prompted" -ForegroundColor White
        Write-Host "2. After restart, VB-Cable will be available as an audio device" -ForegroundColor White
        Write-Host "3. Configure SoundBoard to use VB-Cable:" -ForegroundColor White
        Write-Host "   - Open SoundBoard" -ForegroundColor Gray
        Write-Host "   - Go to Settings" -ForegroundColor Gray
        Write-Host "   - Select 'VB-Cable Virtual Audio Device' as output device" -ForegroundColor Gray
        Write-Host "4. Set Discord to use a different audio device" -ForegroundColor White
        Write-Host ""
        
        Write-Host "🎯 Virtual Audio Bridge Setup Complete!" -ForegroundColor Green
        Write-Host "   This should permanently resolve your Discord audio conflicts." -ForegroundColor Green
        
    } catch {
        Write-Host "❌ Installation failed: $($_.Exception.Message)" -ForegroundColor Red
        Write-Host ""
        Write-Host "Please try running the installer manually:" -ForegroundColor Yellow
        Write-Host "VBCABLE_Driver_Pack43\VBCABLE_Setup_x64.exe" -ForegroundColor Gray
    }
    
} else {
    Write-Host "❌ Installer not found. Available files:" -ForegroundColor Red
    Get-ChildItem -Recurse | Select-Object Name, Length | Format-Table -AutoSize
}

Write-Host ""
Write-Host "Setup script completed!" -ForegroundColor Green
Write-Host ""
Read-Host "Press Enter to exit"
