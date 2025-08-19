#!/usr/bin/env node

/**
 * Check Stereo Mix Status in Windows
 * This script helps verify that Stereo Mix is properly configured
 */

const { execSync } = require('child_process');

console.log('🎵 Checking Stereo Mix Status in Windows\n');

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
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

function logWarning(message) {
  log(`⚠️  ${message}`, 'yellow');
}

function logInfo(message) {
  log(`ℹ️  ${message}`, 'blue');
}

function logHeader(message) {
  log(`\n${colors.bright}${message}${colors.reset}`);
  log('─'.repeat(message.length));
}

// Check 1: Current Recording Devices
logHeader('Current Recording Devices Status');
try {
  const recordingCommand = `
    Get-WmiObject -Class Win32_SoundDevice | 
    Where-Object {$_.Status -eq "OK" -and ($_.Name -like "*Stereo Mix*" -or $_.Name -like "*What U Hear*" -or $_.Name -like "*Loopback*")} |
    Select-Object Name, DeviceID, Status | 
    ConvertTo-Json
  `;
  
  const recordingOutput = execSync(`powershell -Command "${recordingCommand}"`, {
    stdio: 'pipe',
    encoding: 'utf8'
  });
  
  const cleanOutput = recordingOutput.trim();
  if (cleanOutput) {
    try {
      const devices = JSON.parse(cleanOutput);
      const deviceArray = Array.isArray(devices) ? devices : [devices];
      
      logSuccess(`Found ${deviceArray.length} system audio capture devices`);
      
      deviceArray.forEach((device, index) => {
        log(`🎵 ${device.Name} (${device.Status})`);
      });
      
    } catch (parseError) {
      logError('Failed to parse recording devices');
    }
  } else {
    logWarning('No system audio capture devices found');
    logInfo('This means Stereo Mix is not enabled or not available');
  }
  
} catch (error) {
  logError('Failed to get recording devices:', error.message);
}

// Check 2: Default Recording Device
logHeader('Default Recording Device Check');
try {
  const defaultCommand = `
    try {
      $defaultDevice = Get-WmiObject -Class Win32_SoundDevice | 
        Where-Object {$_.Status -eq "OK" -and $_.Name -like "*Stereo Mix*"} | 
        Select-Object Name, DeviceID, Status
      
      if ($defaultDevice) {
        Write-Host "Stereo Mix is available and enabled"
        Write-Host "Device: $($defaultDevice.Name)"
        Write-Host "Status: $($defaultDevice.Status)"
      } else {
        Write-Host "Stereo Mix not found or not enabled"
      }
    } catch {
      Write-Host "Error checking Stereo Mix: $($_.Exception.Message)"
    }
  `;
  
  const defaultOutput = execSync(`powershell -Command "${defaultCommand}"`, {
    stdio: 'pipe',
    encoding: 'utf8'
  });
  
  logInfo('Stereo Mix Status:');
  log(defaultOutput);
  
} catch (error) {
  logError('Failed to check default recording device:', error.message);
}

// Check 3: Audio Device List
logHeader('All Available Audio Devices');
try {
  const allDevicesCommand = `
    Get-WmiObject -Class Win32_SoundDevice | 
    Where-Object {$_.Status -eq "OK"} |
    Select-Object Name, DeviceID, Status | 
    ConvertTo-Json
  `;
  
  const allDevicesOutput = execSync(`powershell -Command "${allDevicesCommand}"`, {
    stdio: 'pipe',
    encoding: 'utf8'
  });
  
  const cleanOutput = allDevicesOutput.trim();
  if (cleanOutput) {
    try {
      const devices = JSON.parse(cleanOutput);
      const deviceArray = Array.isArray(devices) ? devices : [devices];
      
      logSuccess(`Found ${deviceArray.length} total audio devices`);
      
      deviceArray.forEach((device, index) => {
        const icon = device.Name.toLowerCase().includes('stereo mix') ? '🎵' : 
                    device.Name.toLowerCase().includes('microphone') ? '🎤' : 
                    device.Name.toLowerCase().includes('speaker') ? '🔊' : '🔧';
        log(`${icon} ${device.Name} (${device.Status})`);
      });
      
    } catch (parseError) {
      logError('Failed to parse all audio devices');
    }
  } else {
    logWarning('No audio devices found (empty output)');
  }
  
} catch (error) {
  logError('Failed to get all audio devices:', error.message);
}

// Instructions
logHeader('Next Steps');
log('If Stereo Mix is not working:');
log('1. Right-click the speaker icon in your taskbar');
log('2. Select "Recording devices"');
log('3. Right-click in the empty space → "Show Disabled Devices"');
log('4. Right-click "Stereo Mix" → "Enable"');
log('5. Right-click "Stereo Mix" → "Set as Default Device"');
log('6. Click "OK" to save changes');
log('7. Restart the SoundBoard app');
log('');
log('⚠️  IMPORTANT: Stereo Mix must be "Default Device", not "Default Communication Device"');
log('💡 Test: Play music/video and check if Stereo Mix shows audio levels moving');

console.log('\n🎵 Status check completed!\n');
