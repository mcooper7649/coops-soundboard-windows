#!/usr/bin/env node

/**
 * Test System Audio Capture Script
 * Tests the system audio capture functionality on Windows
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

console.log('🎵 Testing System Audio Capture\n');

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
  log(`\n${colors.bright}${message}${colors.reset}`, 'cyan');
  console.log('─'.repeat(message.length));
}

// Check if we're on Windows
if (os.platform() !== 'win32') {
  logError('This script is designed for Windows only');
  process.exit(1);
}

// Test 1: Check SoX availability
logHeader('SoX Availability Check');
try {
  // Try the specific path first
  const specificPath = 'C:\\Users\\koopn\\AppData\\Local\\Microsoft\\WinGet\\Packages\\ChrisBagwell.SoX_Microsoft.Winget.Source_8wekyb3d8bbwe\\sox.exe';
  
  try {
    execSync(`"${specificPath}" --version`, { stdio: 'pipe' });
    logSuccess(`SoX found at specific path: ${specificPath}`);
  } catch (error) {
    logWarning('SoX not found at specific path, trying system PATH...');
    try {
      execSync('sox --version', { stdio: 'pipe' });
      logSuccess('SoX found in system PATH');
    } catch (pathError) {
      logError('SoX not found in system PATH either');
      logInfo('Please install SoX using: winget install sox');
      process.exit(1);
    }
  }
} catch (error) {
  logError('Failed to check SoX availability');
  log(`Error: ${error.message}`);
}

// Test 2: Check Stereo Mix availability
logHeader('Stereo Mix Check');
try {
  const stereoMixCommand = `
    Get-WmiObject -Class Win32_SoundDevice | 
    Where-Object {$_.Name -like "*Stereo Mix*" -or $_.Name -like "*What U Hear*" -or $_.Name -like "*Loopback*"} |
    Select-Object Name, DeviceID, Status | 
    ConvertTo-Json
  `;
  
  const stereoMixOutput = execSync(`powershell -Command "${stereoMixCommand}"`, {
    stdio: 'pipe',
    encoding: 'utf8'
  });
  
  const cleanOutput = stereoMixOutput.trim();
  if (!cleanOutput) {
    logWarning('Stereo Mix device not found');
    logInfo('Stereo Mix needs to be enabled for system audio capture');
    logInfo('Right-click speaker icon → Recording devices → Right-click empty space → Show Disabled Devices → Enable Stereo Mix');
  } else {
    try {
      const stereoMixDevices = JSON.parse(cleanOutput);
      const stereoMixArray = Array.isArray(stereoMixDevices) ? stereoMixDevices : [stereoMixDevices];
      
      if (stereoMixArray.length > 0 && stereoMixArray[0].Name) {
        logSuccess('Stereo Mix device found!');
        log(`  📡 ${stereoMixArray[0].Name} (${stereoMixArray[0].DeviceID})`);
        logInfo('This device can capture system audio for recording');
      }
    } catch (parseError) {
      logError('Failed to parse Stereo Mix output as JSON');
      log(`Raw output: ${cleanOutput.substring(0, 200)}...`);
    }
  }
} catch (error) {
  logError('Failed to check for Stereo Mix devices');
  log(`Error: ${error.message}`);
}

// Test 3: Test SoX recording
logHeader('SoX Recording Test');
try {
  const testDir = path.join(os.homedir(), 'Documents', 'SoundboardApp', 'clips');
  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
  }
  
  const testFile = path.join(testDir, `test_system_audio_${Date.now()}.wav`);
  logInfo(`Testing recording to: ${testFile}`);
  
  // Start a test recording - use system PATH version
  const recordingProcess = spawn('sox', [
    '-t', 'waveaudio',  // Use waveaudio driver for Windows
    '-d',               // Default input device
    testFile,           // Output file
    'trim', '0', '5'   // Record for 5 seconds
  ], {
    stdio: ['pipe', 'pipe', 'pipe']
  });
  
  logInfo('Recording started... (5 seconds)');
  
  recordingProcess.on('error', (error) => {
    logError(`SoX recording error: ${error.message}`);
  });
  
  recordingProcess.on('exit', (code, signal) => {
    logInfo(`SoX recording process exited with code: ${code}, signal: ${signal}`);
    
    // Wait a moment for file to be written
    setTimeout(() => {
      if (fs.existsSync(testFile)) {
        const stats = fs.statSync(testFile);
        if (stats.size > 1000) {
          logSuccess(`Recording successful! File size: ${stats.size} bytes`);
          logInfo(`File saved to: ${testFile}`);
          
          // Clean up test file
          try {
            fs.unlinkSync(testFile);
            logInfo('Test file cleaned up');
          } catch (error) {
            logWarning(`Failed to clean up test file: ${error.message}`);
          }
        } else {
          logWarning(`Recording file is too small: ${stats.size} bytes (likely silent)`);
          logInfo('This suggests no audio input is being captured');
        }
      } else {
        logError('Recording file not found after recording');
      }
    }, 1000);
  });
  
  // Stop recording after 6 seconds (to ensure 5 second recording completes)
  setTimeout(() => {
    if (recordingProcess && !recordingProcess.killed) {
      logInfo('Stopping test recording...');
      recordingProcess.kill('SIGTERM');
    }
  }, 6000);
  
} catch (error) {
  logError('Failed to test SoX recording');
  log(`Error: ${error.message}`);
}

log('\n🎯 System audio capture test completed!');
log('Check the results above to see if system audio capture is working.', 'blue');
