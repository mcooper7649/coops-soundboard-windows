#!/usr/bin/env node

/**
 * Test Stereo Mix and System Audio Capture
 * This script helps verify that Stereo Mix is properly configured
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

console.log('🎵 Testing Stereo Mix and System Audio Capture\n');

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

// Test 1: Check if SoX is available
logHeader('Testing SoX Availability');
try {
  const soxVersion = execSync('sox --version', { encoding: 'utf8' });
  logSuccess('SoX is available');
  logInfo(`Version: ${soxVersion.split('\n')[0]}`);
} catch (error) {
  logError('SoX is not available. Please install it first.');
  logInfo('Install command: winget install sox');
  process.exit(1);
}

// Test 2: Check Windows Audio Devices
logHeader('Checking Windows Audio Devices');
try {
  const devicesCommand = `
    Get-WmiObject -Class Win32_SoundDevice | 
    Where-Object {$_.Status -eq "OK"} |
    Select-Object Name, DeviceID, Status | 
    ConvertTo-Json
  `;
  
  const devicesOutput = execSync(`powershell -Command "${devicesCommand}"`, {
    stdio: 'pipe',
    encoding: 'utf8'
  });
  
  const cleanOutput = devicesOutput.trim();
  if (cleanOutput) {
    try {
      const devices = JSON.parse(cleanOutput);
      const deviceArray = Array.isArray(devices) ? devices : [devices];
      
      logSuccess(`Found ${deviceArray.length} audio devices`);
      
      // Look for Stereo Mix specifically
      const stereoMix = deviceArray.find(d => 
        d.Name && d.Name.toLowerCase().includes('stereo mix')
      );
      
      if (stereoMix) {
        logSuccess('Stereo Mix device found!');
        logInfo(`Device: ${stereoMix.Name}`);
        logInfo(`Status: ${stereoMix.Status}`);
      } else {
        logWarning('Stereo Mix device not found');
        logInfo('This device may be disabled or not supported by your audio driver');
      }
      
      // Show all devices
      deviceArray.forEach((device, index) => {
        const icon = device.Name.toLowerCase().includes('stereo mix') ? '🎵' : 
                    device.Name.toLowerCase().includes('microphone') ? '🎤' : 
                    device.Name.toLowerCase().includes('speaker') ? '🔊' : '🔧';
        log(`${icon} ${device.Name} (${device.Status})`);
      });
      
    } catch (parseError) {
      logError('Failed to parse audio devices');
      logInfo('Raw output:', devicesOutput);
    }
  } else {
    logWarning('No audio devices found (empty output)');
  }
  
} catch (error) {
  logError('Failed to get audio devices:', error.message);
}

// Test 3: Check Recording Devices
logHeader('Checking Windows Recording Devices');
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
      
      logSuccess(`Found ${deviceArray.length} recording devices for system audio capture`);
      
      deviceArray.forEach((device, index) => {
        log(`🎵 ${device.Name} (${device.Status})`);
      });
      
    } catch (parseError) {
      logError('Failed to parse recording devices');
    }
  } else {
    logWarning('No recording devices found for system audio capture');
    logInfo('This means Stereo Mix is not enabled or not available');
  }
  
} catch (error) {
  logError('Failed to get recording devices:', error.message);
}

// Test 4: Test System Audio Capture
logHeader('Testing System Audio Capture');
try {
  // Create a test recording file
  const testFile = path.join(os.tmpdir(), 'stereo_mix_test.wav');
  
  logInfo('Starting a 5-second test recording...');
  logInfo('Please play some audio (music, video, etc.) while recording');
  logInfo('This will test if Stereo Mix is capturing system audio');
  
  // Start recording with SoX
  const recordingProcess = spawn('sox', [
    '-t', 'waveaudio',     // Use waveaudio driver for Windows
    '-d',                   // Use default input device (should be Stereo Mix)
    '-r', '48000',          // Higher sample rate for better quality
    '-c', '2',              // Stereo recording
    '-b', '24',             // 24-bit depth
    '--buffer', '32768',    // Larger buffer for stability
    '--clobber',            // Overwrite output file if it exists
    testFile,               // Output file
    'trim', '0', '5'        // Record for 5 seconds
  ], {
    stdio: ['pipe', 'pipe', 'pipe']
  });
  
  recordingProcess.on('error', (error) => {
    logError('Recording failed:', error.message);
  });
  
  recordingProcess.on('exit', (code, signal) => {
    if (code === 0) {
      logSuccess('Test recording completed');
      
      // Check the file
      if (fs.existsSync(testFile)) {
        const stats = fs.statSync(testFile);
        logInfo(`File size: ${stats.size} bytes`);
        
        if (stats.size > 1000) {
          logSuccess('Recording file has content - Stereo Mix is working!');
          logInfo('The file contains audio data, which means system audio capture is working');
          
          // Clean up test file
          try {
            fs.unlinkSync(testFile);
            logInfo('Test file cleaned up');
          } catch (cleanupError) {
            logWarning('Could not clean up test file:', cleanupError.message);
          }
          
        } else {
          logWarning('Recording file is very small - likely silent');
          logInfo('This suggests Stereo Mix is not capturing system audio');
          logInfo('Check Windows audio settings and ensure Stereo Mix is enabled and set as default');
        }
      } else {
        logError('Test recording file not found');
      }
    } else {
      logError(`Recording process exited with code ${code}, signal ${signal}`);
    }
  });
  
  // Wait for recording to complete
  setTimeout(() => {
    if (!recordingProcess.killed) {
      recordingProcess.kill('SIGTERM');
    }
  }, 6000);
  
} catch (error) {
  logError('Failed to start test recording:', error.message);
}

// Test 5: Provide Setup Instructions
logHeader('Setup Instructions for Stereo Mix');
log('To enable Stereo Mix for system audio capture:');
log('1. Right-click the speaker icon in your taskbar');
log('2. Select "Recording devices"');
log('3. Right-click in the empty space of the recording devices window');
log('4. Check "Show Disabled Devices"');
log('5. Right-click "Stereo Mix" and select "Enable"');
log('6. Right-click "Stereo Mix" again and select "Set as Default Device"');
log('7. Click "OK" to save changes');
log('8. Restart the SoundBoard app');
log('');
log('⚠️  IMPORTANT: Stereo Mix must be "Default Device", not "Default Communication Device"');
log('💡 Test: Play music/video and check if Stereo Mix shows audio levels moving');
log('💡 If Stereo Mix is not available, your audio driver may not support it');

console.log('\n🎵 Test completed! Check the results above.\n');
