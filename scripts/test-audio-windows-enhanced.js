#!/usr/bin/env node

/**
 * Enhanced Windows Audio Test Script
 * Tests all audio functionality for SoundBoard on Windows
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

console.log('🎵 SoundBoard Windows Audio Test - Enhanced Version');
console.log('==================================================\n');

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

// Test 1: System Information
logHeader('System Information');
log(`OS: ${os.platform()} ${os.release()}`);
log(`Architecture: ${os.arch()}`);
log(`Node.js Version: ${process.version}`);
log(`Working Directory: ${process.cwd()}`);

// Test 2: Check SoX Installation
logHeader('SoX (Sound eXchange) Check');
let soxAvailable = false;
let soxVersion = '';

try {
  soxVersion = execSync('sox --version', { encoding: 'utf8' }).trim();
  soxAvailable = true;
  logSuccess('SoX is installed and accessible');
  log(`Version: ${soxVersion.split('\n')[0]}`);
} catch (error) {
  logError('SoX is not installed or not accessible');
  log('To install SoX, run: winget install sox');
  log('Or download from: https://sox.sourceforge.net/');
}

// Test 3: Check Audio Devices
logHeader('Audio Device Check');
try {
  const devicesOutput = execSync('powershell -Command "Get-WmiObject -Class Win32_SoundDevice | Select-Object Name, Status, DeviceID | Format-Table -AutoSize"', { encoding: 'utf8' });
  logSuccess('Audio devices found:');
  console.log(devicesOutput);
} catch (error) {
  logError('Failed to enumerate audio devices');
  log(`Error: ${error.message}`);
}

// Test 4: Check Microphone Access
logHeader('Microphone Access Check');
try {
  const micCheck = execSync('powershell -Command "Get-WmiObject -Class Win32_SoundDevice | Where-Object {$_.Name -like \"*Microphone*\" -or $_.Name -like \"*Mic*\"} | Select-Object Name, Status"', { encoding: 'utf8' });
  if (micCheck.trim()) {
    logSuccess('Microphone devices found:');
    console.log(micCheck);
  } else {
    logWarning('No microphone devices found');
  }
} catch (error) {
  logError('Failed to check microphone devices');
}

// Test 5: Test SoX Recording (if available)
if (soxAvailable) {
  logHeader('SoX Recording Test');
  const testDir = path.join(os.homedir(), 'Documents', 'SoundboardApp', 'clips');
  const testFile = path.join(testDir, 'test_recording.wav');
  
  // Ensure test directory exists
  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
    logInfo(`Created test directory: ${testDir}`);
  }
  
  logInfo('Starting 3-second test recording...');
  logInfo('Please speak into your microphone');
  
  try {
    // Record for 3 seconds
    const recordingProcess = spawn('sox', [
      '-d',           // Default input device (microphone)
      testFile,       // Output file
      'trim', '0', '3'  // Record for 3 seconds
    ], {
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    recordingProcess.on('error', (error) => {
      logError(`SoX recording error: ${error.message}`);
    });
    
    recordingProcess.on('exit', (code, signal) => {
      if (code === 0) {
        logSuccess('Test recording completed successfully');
        
        // Check if file was created
        if (fs.existsSync(testFile)) {
          const stats = fs.statSync(testFile);
          logSuccess(`Recording file created: ${testFile}`);
          log(`File size: ${(stats.size / 1024).toFixed(2)} KB`);
          
          // Test playback
          logInfo('Testing playback of recorded audio...');
          testSoXPlayback(testFile);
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
        recordingProcess.kill();
      }
    }, 4000);
    
  } catch (error) {
    logError(`Failed to start SoX recording: ${error.message}`);
  }
} else {
  logHeader('SoX Recording Test');
  logWarning('Skipping recording test - SoX not available');
}

// Test 6: Test SoX Playback (if available)
function testSoXPlayback(filePath) {
  if (!soxAvailable) {
    logWarning('Skipping playback test - SoX not available');
    return;
  }
  
  try {
    logInfo('Starting playback test...');
    const playbackProcess = spawn('sox', [filePath, '-d'], {
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    playbackProcess.on('error', (error) => {
      logError(`SoX playback error: ${error.message}`);
    });
    
    playbackProcess.on('exit', (code, signal) => {
      if (code === 0) {
        logSuccess('Playback test completed successfully');
        logInfo('You should have heard the recorded audio');
      } else {
        logError(`SoX playback process exited with code: ${code}, signal: ${signal}`);
      }
    });
    
    // Wait for playback to complete
    setTimeout(() => {
      if (playbackProcess.exitCode === null) {
        playbackProcess.kill();
      }
    }, 5000);
    
  } catch (error) {
    logError(`Failed to start SoX playback: ${error.message}`);
  }
}

// Test 7: PowerShell Audio Playback Test
logHeader('PowerShell Audio Playback Test');
const testAudioFile = path.join(__dirname, 'test-tone.wav');

// Create a simple test tone if it doesn't exist
if (!fs.existsSync(testAudioFile)) {
  logInfo('Creating test audio file...');
  try {
    // Use SoX to generate a test tone
    if (soxAvailable) {
      execSync(`sox -n "${testAudioFile}" synth 2 sine 440 vol 0.5`, { stdio: 'pipe' });
      logSuccess('Test audio file created');
    } else {
      logWarning('Cannot create test audio file - SoX not available');
    }
  } catch (error) {
    logError(`Failed to create test audio file: ${error.message}`);
  }
}

if (fs.existsSync(testAudioFile)) {
  logInfo('Testing PowerShell SoundPlayer...');
  try {
    const escapedPath = testAudioFile.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const psCommand = `
      try {
        $player = New-Object System.Media.SoundPlayer
        $player.SoundLocation = "${escapedPath}"
        $player.Load()
        $player.PlaySync()
        Write-Host "Playback completed successfully"
      } catch {
        Write-Error "Playback failed: $($_.Exception.Message)"
        exit 1
      }
    `;
    
    const audioProcess = spawn('powershell', [
      '-NoProfile', 
      '-ExecutionPolicy', 'Bypass', 
      '-Command', psCommand
    ], {
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    audioProcess.on('error', (error) => {
      logError(`PowerShell SoundPlayer error: ${error.message}`);
    });
    
    audioProcess.on('exit', (code, signal) => {
      if (code === 0) {
        logSuccess('PowerShell SoundPlayer test completed successfully');
        logInfo('You should have heard a test tone');
      } else {
        logError(`PowerShell SoundPlayer test failed with code: ${code}, signal: ${signal}`);
      }
    });
    
    // Wait for playback to complete
    setTimeout(() => {
      if (audioProcess.exitCode === null) {
        audioProcess.kill();
      }
    }, 5000);
    
  } catch (error) {
    logError(`Failed to test PowerShell SoundPlayer: ${error.message}`);
  }
} else {
  logWarning('Skipping PowerShell playback test - no test audio file available');
}

// Test 8: File System Permissions
logHeader('File System Permissions Check');
const testWriteDir = path.join(os.homedir(), 'Documents', 'SoundboardApp', 'clips');
const testWriteFile = path.join(testWriteDir, 'test_write.txt');

try {
  if (!fs.existsSync(testWriteDir)) {
    fs.mkdirSync(testWriteDir, { recursive: true });
    logInfo(`Created test directory: ${testWriteDir}`);
  }
  
  fs.writeFileSync(testWriteFile, 'Test write access');
  logSuccess('Write access test passed');
  
  fs.unlinkSync(testWriteFile);
  logSuccess('Delete access test passed');
  
} catch (error) {
  logError(`File system access test failed: ${error.message}`);
}

// Test 9: Summary and Recommendations
logHeader('Test Summary and Recommendations');

if (soxAvailable) {
  logSuccess('✅ SoX is installed and working');
} else {
  logError('❌ SoX is not installed - this will prevent recording from working');
  logInfo('Recommendation: Install SoX using: winget install sox');
}

logInfo('\n📋 Next Steps:');
if (soxAvailable) {
  logInfo('1. SoX is working - recording should function properly');
  logInfo('2. Test the SoundBoard app recording functionality');
  logInfo('3. If issues persist, check Windows microphone permissions');
} else {
  logInfo('1. Install SoX: winget install sox');
  logInfo('2. Restart your terminal/command prompt');
  logInfo('3. Run this test script again');
  logInfo('4. Test the SoundBoard app');
}

logInfo('\n🔧 Troubleshooting Tips:');
logInfo('- Make sure your microphone is set as the default recording device');
logInfo('- Check Windows privacy settings for microphone access');
logInfo('- Try running the app as administrator');
logInfo('- Check Windows audio settings and drivers');

log('\n🎯 Test completed!', 'bright');
