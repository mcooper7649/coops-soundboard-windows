#!/usr/bin/env node

/**
 * Simple Windows Recording Test Script
 * Tests if SoX recording is working properly
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

console.log('🎤 SoundBoard Windows Recording Test');
console.log('====================================\n');

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m'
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

// Check if SoX is available
logInfo('Checking SoX installation...');
let soxAvailable = false;

try {
  const soxVersion = execSync('sox --version', { encoding: 'utf8' }).trim();
  soxAvailable = true;
  logSuccess('SoX is installed and accessible');
  log(`Version: ${soxVersion.split('\n')[0]}`);
} catch (error) {
  logError('SoX is not installed or not accessible');
  log('To install SoX, run: winget install sox');
  log('Or download from: https://sox.sourceforge.net/');
  process.exit(1);
}

// Test recording
logInfo('\nStarting recording test...');
const testDir = path.join(os.homedir(), 'Documents', 'SoundboardApp', 'clips');
const testFile = path.join(testDir, 'test_recording.wav');

// Ensure test directory exists
if (!fs.existsSync(testDir)) {
  fs.mkdirSync(testDir, { recursive: true });
  logInfo(`Created test directory: ${testDir}`);
}

logInfo('Recording for 5 seconds...');
logInfo('Please speak into your microphone');
logInfo('Recording file will be saved to:', testFile);

// Start recording
const recordingProcess = spawn('sox', [
  '-t', 'waveaudio',  // Specify waveaudio driver for Windows
  '-d',               // Default input device (microphone)
  testFile,           // Output file
  'trim', '0', '5'   // Record for 5 seconds
], {
  stdio: ['pipe', 'pipe', 'pipe']
});

recordingProcess.on('error', (error) => {
  logError(`SoX recording error: ${error.message}`);
  process.exit(1);
});

recordingProcess.on('exit', (code, signal) => {
  if (code === 0) {
    logSuccess('Recording completed successfully');
    
    // Check if file was created
    if (fs.existsSync(testFile)) {
      const stats = fs.statSync(testFile);
      logSuccess(`Recording file created: ${testFile}`);
      log(`File size: ${(stats.size / 1024).toFixed(2)} KB`);
      
      if (stats.size > 1000) {
        logSuccess('File size looks good - should contain audio');
        
        // Test playback
        logInfo('\nTesting playback of recorded audio...');
        testPlayback(testFile);
      } else {
        logError('File is too small - likely silent recording');
        logWarning('This suggests a microphone or SoX configuration issue');
      }
    } else {
      logError('Recording file was not created');
    }
  } else {
    logError(`SoX recording process exited with code: ${code}, signal: ${signal}`);
  }
});

// Wait for recording to complete
setTimeout(() => {
  if (recordingProcess.exitCode === null) {
    logInfo('Stopping recording...');
    recordingProcess.kill();
  }
}, 6000);

function testPlayback(filePath) {
  logInfo('Starting playback test...');
  
  const playbackProcess = spawn('sox', [filePath, '-t', 'waveaudio', '-d'], {
    stdio: ['pipe', 'pipe', 'pipe']
  });
  
  playbackProcess.on('error', (error) => {
    logError(`SoX playback error: ${error.message}`);
  });
  
  playbackProcess.on('exit', (code, signal) => {
    if (code === 0) {
      logSuccess('Playback test completed successfully');
      logInfo('You should have heard the recorded audio');
      
      if (code === 0) {
        logSuccess('\n🎉 Recording test PASSED!');
        logInfo('Your microphone and SoX are working correctly');
        logInfo('SoundBoard recording should now work properly');
      }
    } else {
      logError(`SoX playback process exited with code: ${code}, signal: ${signal}`);
    }
  });
  
  // Wait for playback to complete
  setTimeout(() => {
    if (playbackProcess.exitCode === null) {
      playbackProcess.kill();
    }
  }, 6000);
}
