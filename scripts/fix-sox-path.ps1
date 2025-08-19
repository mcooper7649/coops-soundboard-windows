# Fix SoX PATH Issue - PowerShell Script
# Run this as Administrator to permanently fix the PATH

Write-Host "🔧 Fixing SoX PATH Issue..." -ForegroundColor Cyan
Write-Host ""

# Get the SoX installation path
$SOX_PATH = "C:\Users\koopn\AppData\Local\Microsoft\WinGet\Packages\ChrisBagwell.SoX_Microsoft.Winget.Source_8wekyb3d8bbwe\sox-14.4.2"

# Check if SoX exists
if (-not (Test-Path "$SOX_PATH\sox.exe")) {
    Write-Host "❌ ERROR: SoX not found at expected location: $SOX_PATH" -ForegroundColor Red
    Write-Host "Please run: winget install sox" -ForegroundColor Yellow
    Read-Host "Press Enter to continue"
    exit 1
}

Write-Host "✅ SoX found at: $SOX_PATH" -ForegroundColor Green
Write-Host ""

# Add to current session PATH
$env:PATH = "$env:PATH;$SOX_PATH"
Write-Host "Added SoX to current session PATH" -ForegroundColor Yellow

# Test if it works
Write-Host ""
Write-Host "Testing SoX..." -ForegroundColor Cyan
try {
    & "$SOX_PATH\sox.exe" --version | Out-Null
    if ($LASTEXITCODE -eq 0) {
        Write-Host ""
        Write-Host "✅ SUCCESS: SoX is now accessible from command line!" -ForegroundColor Green
        Write-Host ""
        
        # Check if running as Administrator
        $isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole] "Administrator")
        
        if ($isAdmin) {
            Write-Host "🔧 Running as Administrator - attempting to fix PATH permanently..." -ForegroundColor Cyan
            
            # Get current user PATH
            $currentPath = [Environment]::GetEnvironmentVariable("PATH", "User")
            
            # Check if SoX path is already in PATH
            if ($currentPath -notlike "*$SOX_PATH*") {
                # Add SoX path to user PATH
                $newPath = "$currentPath;$SOX_PATH"
                [Environment]::SetEnvironmentVariable("PATH", $newPath, "User")
                Write-Host "✅ Successfully added SoX to permanent PATH!" -ForegroundColor Green
                Write-Host "You may need to restart your terminal for changes to take effect." -ForegroundColor Yellow
            } else {
                Write-Host "ℹ️ SoX path is already in your permanent PATH" -ForegroundColor Blue
            }
        } else {
            Write-Host "⚠️ Not running as Administrator" -ForegroundColor Yellow
            Write-Host "To make this permanent, run this script as Administrator" -ForegroundColor Yellow
            Write-Host "Or manually add this path to your system PATH:" -ForegroundColor Yellow
            Write-Host "$SOX_PATH" -ForegroundColor Cyan
        }
        
    } else {
        Write-Host "❌ ERROR: SoX test failed" -ForegroundColor Red
    }
} catch {
    Write-Host "❌ ERROR: SoX test failed with exception: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host ""
Write-Host "Current PATH now includes SoX directory" -ForegroundColor Green
Write-Host "You can now run: sox --version" -ForegroundColor Cyan
Write-Host ""
Read-Host "Press Enter to continue"
