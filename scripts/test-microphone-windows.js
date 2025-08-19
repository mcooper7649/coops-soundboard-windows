const mic = require('mic');
const fs = require('fs');
const path = require('path');

console.log('=== Windows Microphone Test ===\n');

// Test basic mic package functionality
function testMicPackage() {
  console.log('Testing mic package...');
  
  try {
    // Create a mic instance
    const micInstance = mic({
      rate: '44100',
      channels: '1',
      debug: true,
      exitOnSilence: 6
    });
    
    console.log('✅ Mic instance created successfully');
    console.log('Mic instance:', micInstance);
    
    // Test getting audio stream
    const audioStream = micInstance.getAudioStream();
    console.log('✅ Audio stream created successfully');
    console.log('Audio stream:', audioStream);
    
    // Test starting the mic
    micInstance.start();
    console.log('✅ Microphone started successfully');
    
    // Stop after a short test
    setTimeout(() => {
      console.log('Stopping microphone test...');
      micInstance.stop();
      console.log('✅ Microphone stopped successfully');
      console.log('\n🎉 Microphone test completed successfully!');
      console.log('The mic package is working on Windows.');
    }, 2000);
    
  } catch (error) {
    console.error('❌ Microphone test failed:', error);
    console.log('\nTroubleshooting tips:');
    console.log('1. Make sure your microphone is connected and working');
    console.log('2. Check Windows microphone permissions');
    console.log('3. Try running as administrator');
    console.log('4. Check if microphone is set as default device');
  }
}

// Test file system access
function testFileSystem() {
  console.log('\nTesting file system access...');
  
  try {
    const testDir = path.join(process.cwd(), 'test-output');
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }
    
    const testFile = path.join(testDir, 'test.txt');
    fs.writeFileSync(testFile, 'Test file created successfully');
    
    if (fs.existsSync(testFile)) {
      fs.unlinkSync(testFile);
      fs.rmdirSync(testDir);
      console.log('✅ File system access successful');
    }
  } catch (error) {
    console.error('❌ File system access failed:', error.message);
  }
}

// Run tests
console.log('Starting microphone test...\n');
testFileSystem();
testMicPackage();
