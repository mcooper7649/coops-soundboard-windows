#!/usr/bin/env node

/**
 * Windows Input Device Detection Test Script
 * Tests the enhanced audio device detection for SoundBoard on Windows
 */

const { execSync } = require('child_process');
const os = require('os');

console.log('🎤 SoundBoard Windows Input Device Detection Test');
console.log('================================================\n');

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

function logWarning(message) {
  log(`⚠️  ${message}`, 'yellow');
}

function logInfo(message) {
  log(`ℹ️  ${message}`, 'blue');
}

function logHeader(message) {
  log(`\n${colors.bright}${message}${colors.reset}`, 'cyan');
  console.log('─'.repeat(message.length));
}

// Check if we're on Windows
if (os.platform() !== 'win32') {
  logError('This script is designed for Windows only');
  process.exit(1);
}

logHeader('System Information');
log(`OS: ${os.platform()} ${os.release()}`);
log(`Architecture: ${os.arch()}`);
log(`Node.js Version: ${process.version}`);

// Test 1: Basic Audio Device Enumeration
logHeader('Basic Audio Device Detection');
try {
        const basicDevicesCommand = 'Get-WmiObject -Class Win32_SoundDevice | Select-Object Name, DeviceID, Status | ConvertTo-Json';
  
  const basicDevicesOutput = execSync(`powershell -Command "${basicDevicesCommand}"`, {
    encoding: 'utf8'
  });
  
  // Clean up the output and parse JSON
  const cleanOutput = basicDevicesOutput.trim();
  if (!cleanOutput) {
    logWarning('No output from PowerShell command');
    return;
  }
  
  try {
    const basicDevices = JSON.parse(cleanOutput);
    const basicDeviceArray = Array.isArray(basicDevices) ? basicDevices : [basicDevices];
    
    logSuccess(`Found ${basicDeviceArray.length} total audio devices`);
    
    basicDeviceArray.forEach((device, index) => {
      if (device.Name && device.DeviceID) {
        log(`  ${index + 1}. ${device.Name} (${device.DeviceID}) - Status: ${device.Status}`);
      }
    });
  } catch (parseError) {
    logError('Failed to parse PowerShell output as JSON');
    log(`Raw output: ${cleanOutput.substring(0, 200)}...`);
    log(`Parse error: ${parseError.message}`);
  }
  
} catch (error) {
  logError('Failed to enumerate basic audio devices');
  log(`Error: ${error.message}`);
}

// Test 2: Input Device Detection
logHeader('Input Device (Microphone) Detection');
try {
        // Use PowerShell script for input device detection
        const inputDevicesOutput = execSync(`powershell -ExecutionPolicy Bypass -File scripts/get-audio-devices.ps1 -Type input`, {
          stdio: 'pipe',
          encoding: 'utf8'
        });
        
        // Clean up the output and parse JSON
        const cleanOutput = inputDevicesOutput.trim();
        if (!cleanOutput) {
          logWarning('No input devices found (empty output)');
          logInfo('This is normal on Windows - Win32_SoundDevice detects hardware, not input/output capabilities');
          logInfo('Your microphone should still work for recording');
          return;
        }
        
        try {
          const inputDevices = JSON.parse(cleanOutput);
          const inputDeviceArray = Array.isArray(inputDevices) ? inputDevices : [inputDevices];
          
          if (inputDeviceArray.length > 0) {
            logSuccess(`Found ${inputDeviceArray.length} input devices`);
            inputDeviceArray.forEach((device, index) => {
              log(`  ${index + 1}. 🎤 ${device.Name} (${device.DeviceID})`);
            });
          } else {
            logWarning('No input devices found');
            logInfo('This is normal on Windows - Win32_SoundDevice detects hardware, not input/output capabilities');
            logInfo('Your microphone should still work for recording');
          }
        } catch (parseError) {
          logError('Failed to parse input devices output as JSON');
          log(`Raw output: ${cleanOutput.substring(0, 200)}...`);
          log(`Parse error: ${parseError.message}`);
        }
  
} catch (error) {
  logError('Failed to detect input devices');
  log(`Error: ${error.message}`);
}

// Test 3: Monitor Device Detection (for system audio capture)
logHeader('Monitor Device Detection (System Audio Capture)');
try {
        const monitorDevicesCommand = 'Get-WmiObject -Class Win32_SoundDevice | Where-Object {$_.Status -eq \'OK\' -and ($_.Name -like \'*Monitor*\' -or $_.Name -like \'*Loopback*\' -or $_.Name -like \'*Stereo Mix*\')} | Select-Object Name, DeviceID, Status | ConvertTo-Json';
  
  const monitorDevicesOutput = execSync(`powershell -Command "${monitorDevicesCommand}"`, {
    encoding: 'utf8'
  });
  
  // Clean up the output and parse JSON
  const cleanOutput = monitorDevicesOutput.trim();
  if (!cleanOutput) {
    logWarning('No monitor devices found (empty output)');
    return;
  }
  
  try {
    const monitorDevices = JSON.parse(cleanOutput);
    const monitorDeviceArray = Array.isArray(monitorDevices) ? monitorDevices : [monitorDevices];
    
    if (monitorDeviceArray.length > 0) {
      logSuccess(`Found ${monitorDeviceArray.length} monitor devices`);
      monitorDeviceArray.forEach((device, index) => {
        log(`  ${index + 1}. 📡 ${device.Name} (${device.DeviceID})`);
      });
    } else {
      logWarning('No monitor devices found');
    }
  } catch (parseError) {
    logError('Failed to parse monitor devices output as JSON');
    log(`Raw output: ${cleanOutput.substring(0, 200)}...`);
    log(`Parse error: ${parseError.message}`);
  }
  
} catch (error) {
  logError('Failed to detect monitor devices');
  log(`Error: ${error.message}`);
}

// Test 4: Stereo Mix Specific Check
logHeader('Stereo Mix Device Check');
try {
        const stereoMixCommand = 'Get-WmiObject -Class Win32_SoundDevice | Where-Object {$_.Name -like \'*Stereo Mix*\' -or $_.Name -like \'*What U Hear*\' -or $_.Name -like \'*Loopback*\'} | Select-Object Name, DeviceID, Status | ConvertTo-Json';
  
  const stereoMixOutput = execSync(`powershell -Command "${stereoMixCommand}"`, {
    encoding: 'utf8'
  });
  
  // Clean up the output and parse JSON
  const cleanOutput = stereoMixOutput.trim();
  if (!cleanOutput) {
    logWarning('Stereo Mix device not found (empty output)');
    logInfo('Stereo Mix needs to be enabled for system audio capture');
    return;
  }
  
  try {
    const stereoMixDevices = JSON.parse(cleanOutput);
    const stereoMixArray = Array.isArray(stereoMixDevices) ? stereoMixDevices : [stereoMixDevices];
    
    if (stereoMixArray.length > 0 && stereoMixArray[0].Name) {
      logSuccess('Stereo Mix device found!');
      log(`  📡 ${stereoMixArray[0].Name} (${stereoMixArray[0].DeviceID})`);
      logInfo('This device can capture system audio for recording');
    } else {
      logWarning('Stereo Mix device not found');
      logInfo('Stereo Mix needs to be enabled for system audio capture');
    }
  } catch (parseError) {
    logError('Failed to parse Stereo Mix output as JSON');
    log(`Raw output: ${cleanOutput.substring(0, 200)}...`);
    log(`Parse error: ${parseError.message}`);
  }
  
} catch (error) {
  logError('Failed to check for Stereo Mix devices');
  log(`Error: ${error.message}`);
}

// Test 5: Windows Audio Settings Check
logHeader('Windows Audio Settings Check');
try {
  const audioSettingsCommand = `
    $outputDevices = Get-WmiObject -Class Win32_SoundDevice | Where-Object {$_.Status -eq "OK"}
    $inputDevices = Get-WmiObject -Class Win32_SoundDevice | Where-Object {$_.Status -eq "OK"}
    
    Write-Host "Output Devices: $($outputDevices.Count)"
    Write-Host "Input Devices: $($inputDevices.Count)"
    
    $defaultOutput = Get-WmiObject -Class Win32_SoundDevice | Where-Object {$_.Status -eq "OK" -and $_.Name -like "*Default*"}
    if ($defaultOutput) {
      Write-Host "Default Output: $($defaultOutput.Name)"
    }
    
    $defaultInput = Get-WmiObject -Class Win32_SoundDevice | Where-Object {$_.Status -eq "OK" -and $_.Name -like "*Default*"}
    if ($defaultInput) {
      Write-Host "Default Input: $($defaultInput.Name)"
    }
  `;
  
  const audioSettingsOutput = execSync(`powershell -Command "${audioSettingsCommand}"`, {
    encoding: 'utf8'
  });
  
  logSuccess('Windows audio settings check completed');
  console.log(audioSettingsOutput);
  
} catch (error) {
  logError('Failed to check Windows audio settings');
  log(`Error: ${error.message}`);
}

// Test 6: Recommendations
logHeader('Recommendations for System Audio Capture');

const hasInputDevices = true; // We'll determine this from the tests above
const hasStereoMix = true;    // We'll determine this from the tests above

logInfo('For system audio capture to work properly, you need:');
logInfo('1. A working microphone or audio input device');
logInfo('2. Stereo Mix enabled (for capturing system audio)');
logInfo('3. Proper Windows audio permissions');

logInfo('\nTo enable Stereo Mix:');
logInfo('1. Right-click the speaker icon in your taskbar');
logInfo('2. Select "Recording devices"');
logInfo('3. Right-click in empty space → "Show Disabled Devices"');
logInfo('4. Right-click "Stereo Mix" → "Enable"');
logInfo('5. Right-click "Stereo Mix" → "Set as Default Device"');

logInfo('\nAlternative solutions:');
logInfo('- Use VB-Cable Virtual Audio Device');
logInfo('- Use Windows Audio Loopback (if supported by your audio driver)');
logInfo('- Use a USB audio interface with loopback support');

log('\n🎯 Input device detection test completed!', 'bright');
log('Check the results above to see what devices are available for system audio capture.', 'blue');


// Test 10: Bluetooth Audio Endpoints
logHeader('Bluetooth Audio Endpoints');
try {
  const btCommand = `
    try {
      Get-PnpDevice -Class AudioEndpoint | Select-Object FriendlyName, InstanceId, Status | ConvertTo-Json
    } catch {
      Get-CimInstance -ClassName Win32_PnPEntity | Where-Object { $_.Name -like "*Bluetooth*" -and ($_.Name -like "*Headset*" -or $_.Name -like "*Headphone*" -or $_.Name -like "*Hands-Free*" -or $_.Name -like "*LE Audio*") } | Select-Object @{n='FriendlyName';e={$_.Name}}, @{n='InstanceId';e={$_.PNPDeviceID}}, Status | ConvertTo-Json
    }
  `;

  const btOutput = execSync(`powershell -Command "${btCommand}"`, { encoding: 'utf8' });
  const clean = (btOutput || '').trim();
  if (!clean) {
    logWarning('No Bluetooth audio endpoints reported');
  } else {
    try {
      const parsed = JSON.parse(clean);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const btCandidates = arr.filter(d => d && ('' + (d.FriendlyName || '')).match(/Bluetooth|Headset|Headphone|Hands-Free|LE Audio/i));
      if (btCandidates.length === 0) {
        logWarning('No Bluetooth endpoints matched audio patterns');
      } else {
        logSuccess(`Found ${btCandidates.length} Bluetooth audio endpoints:`);
        btCandidates.forEach((d, i) => {
          log(`  ${i + 1}. ${(d.FriendlyName || '').toString()} [${(d.InstanceId || '').toString()}]`);
        });
      }
    } catch (e) {
      logError('Failed to parse Bluetooth endpoints as JSON');
      log(`Raw: ${clean.substring(0, 200)}...`);
    }
  }
} catch (error) {
  logError('Failed to query Bluetooth audio endpoints');
  log(`Error: ${error.message}`);
}
