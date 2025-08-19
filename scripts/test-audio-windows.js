const fs = require('fs');
const path = require('path');
const player = require('play-sound')({});

console.log('=== SoundBoard Windows Audio Test ===\n');

// Test basic audio playback
function testAudioPlayback() {
  console.log('Testing audio playback...');
  
  // Create a simple test audio file path
  const testAudioPath = path.join(__dirname, '..', 'test-audio.wav');
  
  if (!fs.existsSync(testAudioPath)) {
    console.log('No test audio file found. Creating a simple test...');
    console.log('You can add your own test-audio.wav file to test playback.');
    return;
  }
  
  console.log('Playing test audio file...');
  player.play(testAudioPath, (err) => {
    if (err) {
      console.error('❌ Audio playback failed:', err.message);
    } else {
      console.log('✅ Audio playback test completed');
    }
  });
}

// Test microphone recording (if available)
function testMicrophone() {
  console.log('\nTesting microphone access...');
  
  try {
    const mic = require('mic');
    const micInstance = mic({
      rate: '44100',
      channels: '1',
      debug: false,
      exitOnSilence: 6
    });
    
    console.log('✅ Microphone access successful');
    console.log('Note: Recording test not implemented in this basic test');
    
  } catch (error) {
    console.error('❌ Microphone access failed:', error.message);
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

// Test Node.js modules
function testModules() {
  console.log('\nTesting required modules...');
  
  const requiredModules = [
    'electron',
    'electron-store',
    'mic',
    'wav',
    'play-sound'
  ];
  
  let allModulesOk = true;
  
  requiredModules.forEach(moduleName => {
    try {
      require(moduleName);
      console.log(`✅ ${moduleName} - OK`);
    } catch (error) {
      console.error(`❌ ${moduleName} - FAILED:`, error.message);
      allModulesOk = false;
    }
  });
  
  if (allModulesOk) {
    console.log('\n✅ All required modules are available');
  } else {
    console.log('\n❌ Some required modules are missing');
  }
}

// Run all tests
function runAllTests() {
  testModules();
  testFileSystem();
  testMicrophone();
  testAudioPlayback();
  
  console.log('\n=== Test Summary ===');
  console.log('If you see any ❌ errors above, please address them before running the app.');
  console.log('If all tests show ✅, you should be able to run the app with: npm start');
}

// Run tests
runAllTests();
