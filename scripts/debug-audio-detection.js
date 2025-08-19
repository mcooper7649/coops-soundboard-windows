#!/usr/bin/env node

/**
 * Debug script for audio device detection
 */

const { execSync } = require('child_process');

console.log('🔍 Debugging Audio Device Detection\n');

try {
  console.log('Testing basic PowerShell command...');
  
  const command = 'Get-WmiObject -Class Win32_SoundDevice | Select-Object Name, DeviceID, Status | ConvertTo-Json';
  console.log(`Command: ${command}`);
  
  const output = execSync(`powershell -Command "${command}"`, {
    encoding: 'utf8',
    stdio: 'pipe'
  });
  
  console.log('\nRaw output length:', output.length);
  console.log('Output starts with:', output.substring(0, 100));
  console.log('Output ends with:', output.substring(output.length - 100));
  
  if (output.trim()) {
    console.log('\n✅ Command executed successfully');
    console.log('First 200 characters:');
    console.log(output.substring(0, 200));
  } else {
    console.log('\n❌ Command returned empty output');
  }
  
} catch (error) {
  console.error('❌ Error executing command:', error.message);
  console.error('Full error:', error);
}
