#!/usr/bin/env node

/**
 * Discord Audio Conflict Test and Fix Script
 * Tests various audio methods and provides solutions for Discord conflicts
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🎵 Discord Audio Conflict Test & Fix');
console.log('====================================\n');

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

// Test functions
function testDiscordStatus() {
  logInfo('Testing Discord status...');
  
  try {
    execSync('tasklist /FI "IMAGENAME eq Discord.exe" 2>NUL | find /I /N "Discord.exe">NUL', { stdio: 'pipe' });
    logSuccess('Discord is currently running');
    return true;
  } catch (error) {
    logInfo('Discord is not currently running');
    return false;
  }
}

function testSoXAudio() {
  logInfo('Testing SoX audio playback...');
  
  try {
    // Create a test audio file if none exists
    const testFile = path.join(__dirname, 'test_audio.wav');
    if (!fs.existsSync(testFile)) {
      logInfo('Creating test audio file...');
      execSync('sox -n -r 44100 -c 1 -b 16 test_audio.wav trim 0.0 1.0 : newfile : trim 0.0 1.0', { 
        stdio: 'pipe',
        cwd: __dirname
      });
    }
    
    // Test basic SoX playback
    execSync('sox test_audio.wav -d', { stdio: 'pipe', cwd: __dirname });
    logSuccess('SoX basic audio playback works');
    return true;
  } catch (error) {
    logError(`SoX basic audio playback failed: ${error.message}`);
    return false;
  }
}

function testSoXWaveaudio() {
  logInfo('Testing SoX with waveaudio driver...');
  
  try {
    const testFile = path.join(__dirname, 'test_audio.wav');
    execSync('sox test_audio.wav -t waveaudio -d', { stdio: 'pipe', cwd: __dirname });
    logSuccess('SoX waveaudio playback works');
    return true;
  } catch (error) {
    logError(`SoX waveaudio playback failed: ${error.message}`);
    return false;
  }
}

function testPowerShellAudio() {
  logInfo('Testing PowerShell SoundPlayer...');
  
  try {
    const testFile = path.join(__dirname, 'test_audio.wav');
    const psCommand = `
      $player = New-Object System.Media.SoundPlayer
      $player.SoundLocation = "${testFile.replace(/\\/g, '\\\\')}"
      $player.Load()
      $player.PlaySync()
    `;
    
    execSync(`powershell -Command "${psCommand}"`, { stdio: 'pipe', cwd: __dirname });
    logSuccess('PowerShell SoundPlayer works');
    return true;
  } catch (error) {
    logError(`PowerShell SoundPlayer failed: ${error.message}`);
    return false;
  }
}

function testWindowsMediaPlayer() {
  logInfo('Testing Windows Media Player COM...');
  
  try {
    const testFile = path.join(__dirname, 'test_audio.wav');
    const psCommand = `
      try {
        $wmp = New-Object -ComObject WMPlayer.OCX.7
        $wmp.URL = "${testFile.replace(/\\/g, '\\\\')}"
        $wmp.controls.play()
        Start-Sleep -Seconds 2
        $wmp.controls.stop()
        $wmp.close()
        Write-Host "WMP test successful"
      } catch {
        Write-Error $_.Exception.Message
        exit 1
      }
    `;
    
    execSync(`powershell -Command "${psCommand}"`, { stdio: 'pipe', cwd: __dirname });
    logSuccess('Windows Media Player COM works');
    return true;
  } catch (error) {
    logError(`Windows Media Player COM failed: ${error.message}`);
    return false;
  }
}

function checkAudioDevices() {
  logInfo('Checking audio devices...');
  
  try {
    const audioInfo = execSync('powershell -Command "Get-WmiObject -Class Win32_SoundDevice | Select-Object Name, Status | ConvertTo-Json"', { 
      stdio: 'pipe',
      encoding: 'utf8'
    });
    
    const devices = JSON.parse(audioInfo);
    logSuccess(`Found ${Array.isArray(devices) ? devices.length : 1} audio device(s)`);
    
    if (Array.isArray(devices)) {
      devices.forEach((device, index) => {
        log(`  ${index + 1}. ${device.Name} (${device.Status})`, 'cyan');
      });
    } else {
      log(`  1. ${devices.Name} (${devices.Status})`, 'cyan');
    }
    
    return true;
  } catch (error) {
    logError(`Failed to get audio device info: ${error.message}`);
    return false;
  }
}

function suggestSolutions() {
  logInfo('\n🔧 Suggested Solutions:');
  
  log('\n1. **Immediate Fixes:**', 'yellow');
  log('   - Close Discord completely');
  log('   - Restart SoundBoard');
  log('   - Test audio playback');
  
  log('\n2. **Discord Settings:**', 'yellow');
  log('   - Open Discord → User Settings → Voice & Video');
  log('   - Set "Audio Subsystem" to "Standard"');
  log('   - Disable "Echo Cancellation", "Noise Suppression", "Automatic Gain Control"');
  
  log('\n3. **Windows Audio Settings:**', 'yellow');
  log('   - Right-click speaker icon → Sound settings');
  log('   - Ensure "App volume and device preferences" is enabled');
  log('   - Check that Discord and SoundBoard use the same output device');
  
  log('\n4. **Virtual Audio Bridge (Advanced):**', 'yellow');
  log('   - Install VB-Cable Virtual Audio Device');
  log('   - Route SoundBoard through virtual device');
  log('   - Set Discord to use different audio device');
  
  log('\n5. **Audio Driver Update:**', 'yellow');
  log('   - Update motherboard audio drivers');
  log('   - Consider using generic Windows audio drivers');
}

function runAllTests() {
  log('Starting Discord audio conflict tests...\n', 'bright');
  
  const results = {
    discordRunning: testDiscordStatus(),
    soxBasic: testSoXAudio(),
    soxWaveaudio: testSoXWaveaudio(),
    powershell: testPowerShellAudio(),
    wmp: testWindowsMediaPlayer(),
    audioDevices: checkAudioDevices()
  };
  
  log('\n📊 Test Results:', 'bright');
  log(`Discord Status: ${results.discordRunning ? 'Running' : 'Not Running'}`, results.discordRunning ? 'yellow' : 'green');
  log(`SoX Basic: ${results.soxBasic ? 'Working' : 'Failed'}`, results.soxBasic ? 'green' : 'red');
  log(`SoX Waveaudio: ${results.soxWaveaudio ? 'Working' : 'Failed'}`, results.soxWaveaudio ? 'green' : 'red');
  log(`PowerShell: ${results.powershell ? 'Working' : 'Failed'}`, results.powershell ? 'green' : 'red');
  log(`Windows Media Player: ${results.wmp ? 'Working' : 'Failed'}`, results.wmp ? 'green' : 'red');
  log(`Audio Devices: ${results.audioDevices ? 'Found' : 'Failed'}`, results.audioDevices ? 'green' : 'red');
  
  // Clean up test file
  try {
    const testFile = path.join(__dirname, 'test_audio.wav');
    if (fs.existsSync(testFile)) {
      fs.unlinkSync(testFile);
    }
  } catch (error) {
    // Ignore cleanup errors
  }
  
  suggestSolutions();
}

// Run the tests
runAllTests();
