#!/usr/bin/env node

/**
 * Audio Device Detection Test Script
 * Tests Windows audio device detection and Discord compatibility
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🎵 Audio Device Detection Test');
console.log('==============================\n');

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logSuccess(message) {
  log(`✅ ${message}`, 'green');
}

function logError(message) {
  log(`❌ ${message}`, 'red');
}

function logInfo(message) {
  log(`ℹ️  ${message}`, 'blue');
}

function logWarning(message) {
  log(`⚠️  ${message}`, 'yellow');
}

// Test 1: Check Discord Status
console.log('1. Discord Status Check');
console.log('----------------------');
try {
  // Use a simpler Discord detection method
  const discordCheck = execSync('tasklist /FI "IMAGENAME eq Discord.exe"', { 
    stdio: 'pipe',
    encoding: 'utf8'
  });
  const isRunning = discordCheck.includes('Discord.exe');
  
  if (isRunning) {
    logSuccess('Discord is running');
    logWarning('Audio conflicts may occur - using Discord-compatible methods');
  } else {
    logSuccess('Discord is not running');
    logInfo('Standard audio methods should work normally');
  }
} catch (error) {
  // If tasklist fails, Discord is probably not running
  logSuccess('Discord is not running (or tasklist failed)');
  logInfo('Standard audio methods should work normally');
}
console.log('');

// Test 2: Check Windows Audio Devices
console.log('2. Windows Audio Device Detection');
console.log('--------------------------------');
try {
  // Use a direct PowerShell command for audio device detection
  const audioDevicesOutput = execSync(`powershell -Command "Get-WmiObject -Class Win32_SoundDevice | Select-Object Name, DeviceID, Status | ConvertTo-Json"`, {
    stdio: 'pipe',
    encoding: 'utf8'
  });
  
  const audioDevices = JSON.parse(audioDevicesOutput.trim());
  const deviceArray = Array.isArray(audioDevices) ? audioDevices : [audioDevices];
  
  if (deviceArray.length > 0 && deviceArray[0].Name) {
    logSuccess(`Found ${deviceArray.length} audio devices:`);
    deviceArray.forEach((device, index) => {
      console.log(`   ${index + 1}. ${device.Name} (ID: ${device.DeviceID})`);
    });
  } else {
    logWarning('No audio devices found or detection failed');
    logInfo('This might be normal on some Windows systems');
  }
  
} catch (error) {
  logWarning('Failed to detect audio devices');
  logInfo('This might be normal on some Windows systems');
  console.error(error);
}
console.log('');

// Test 3: Check SoX Availability
console.log('3. SoX Audio Utility Check');
console.log('---------------------------');
try {
  const soxPath = 'C:\\Users\\koopn\\AppData\\Local\\Microsoft\\WinGet\\Packages\\ChrisBagwell.SoX_Microsoft.Winget.Source_8wekyb3d8bbwe\\sox-14.4.2\\sox.exe';
  
  if (fs.existsSync(soxPath)) {
    logSuccess('SoX found at hardcoded path');
    
    // Test SoX functionality
    try {
      execSync(`"${soxPath}" --version`, { stdio: 'pipe' });
      logSuccess('SoX is working correctly');
    } catch (error) {
      logError('SoX found but not working');
    }
  } else {
    logWarning('SoX not found at hardcoded path');
    
    // Check system PATH
    try {
      execSync('sox --version', { stdio: 'pipe' });
      logSuccess('SoX found in system PATH');
    } catch (error) {
      logError('SoX not found in system PATH either');
      logInfo('Install SoX: winget install sox');
    }
  }
} catch (error) {
  logError('Failed to check SoX');
  console.error(error);
}
console.log('');

// Test 4: Test Audio Playback Methods
console.log('4. Audio Playback Method Test');
console.log('------------------------------');

// Create a simple test audio file
const testAudioPath = path.join(__dirname, 'test-tone.wav');
const testAudioContent = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x08, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45,
  0x66, 0x6D, 0x74, 0x20, 0x10, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00,
  0x44, 0xAC, 0x00, 0x00, 0x88, 0x58, 0x01, 0x00, 0x02, 0x00, 0x10, 0x00,
  0x64, 0x61, 0x74, 0x61, 0x00, 0x08, 0x00, 0x00
]);

try {
  fs.writeFileSync(testAudioPath, testAudioContent);
  logSuccess('Test audio file created');
  
  // Test PowerShell SoundPlayer
  console.log('   Testing PowerShell SoundPlayer...');
  try {
    const psCommand = `
      try {
        $player = New-Object System.Media.SoundPlayer
        $player.SoundLocation = "${testAudioPath.replace(/\\/g, '\\\\')}"
        $player.Load()
        $player.PlaySync()
        Write-Host "SoundPlayer test successful"
        exit 0
      } catch {
        Write-Error "SoundPlayer test failed: $($_.Exception.Message)"
        exit 1
      }
    `;
    
    execSync(`powershell -Command "${psCommand}"`, { stdio: 'pipe' });
    logSuccess('PowerShell SoundPlayer working');
  } catch (error) {
    logError('PowerShell SoundPlayer failed');
  }
  
  // Test Windows Media Player COM
  console.log('   Testing Windows Media Player COM...');
  try {
    const wmpCommand = `
      try {
        $wmp = New-Object -ComObject WMPlayer.OCX.7
        $wmp.URL = "${testAudioPath.replace(/\\/g, '\\\\')}"
        $wmp.controls.play()
        Start-Sleep -Seconds 2
        $wmp.controls.stop()
        $wmp.close()
        Write-Host "WMP COM test successful"
        exit 0
      } catch {
        Write-Error "WMP COM test failed: $($_.Exception.Message)"
        exit 1
      }
    `;
    
    execSync(`powershell -Command "${wmpCommand}"`, { stdio: 'pipe' });
    logSuccess('Windows Media Player COM working');
  } catch (error) {
    logError('Windows Media Player COM failed');
  }
  
  // Clean up test file
  fs.unlinkSync(testAudioPath);
  
} catch (error) {
  logError('Failed to test audio playback methods');
  console.error(error);
}
console.log('');

// Test 5: Discord Compatibility Test
console.log('5. Discord Compatibility Test');
console.log('-----------------------------');
try {
  const discordCompatibilityCommand = `
    try {
      # Test if we can access audio when Discord might be running
      $audioDevices = Get-WmiObject -Class Win32_SoundDevice | Where-Object { $_.Status -eq "OK" }
      Write-Host "Available audio devices: $($audioDevices.Count)"
      
      # Test basic audio functionality
      $testTone = [System.Media.SystemSounds]::Asterisk
      $testTone.Play()
      Start-Sleep -Seconds 1
      
      Write-Host "Discord compatibility test successful"
      exit 0
    } catch {
      Write-Error "Discord compatibility test failed: $($_.Exception.Message)"
      exit 1
    }
  `;
  
  execSync(`powershell -Command "${discordCompatibilityCommand}"`, { stdio: 'pipe' });
  logSuccess('Discord compatibility test passed');
  
} catch (error) {
  logError('Discord compatibility test failed');
  console.error(error);
}

console.log('\n🎯 Test Summary');
console.log('===============');
logInfo('Run this script when you experience audio issues to diagnose the problem');
logInfo('Check the console output above for any failed tests');
logInfo('If Discord is running, audio conflicts are expected - this is normal');
logInfo('Consider using a virtual audio bridge for permanent Discord compatibility');
