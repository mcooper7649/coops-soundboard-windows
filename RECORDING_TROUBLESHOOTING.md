# SoundBoard Recording Troubleshooting Guide

If you're experiencing issues with recording (silent clips, recording not working, etc.), follow this guide to diagnose and fix the problem.

## Quick Diagnosis

### 1. Test SoX Installation
First, check if SoX is properly installed:

```bash
sox --version
```

**Expected output:** SoX version information
**If you get an error:** SoX is not installed or not in PATH

### 2. Test Basic Recording
Run the recording test script:

```bash
npm run test:recording
```

This will:
- Verify SoX is working
- Test microphone recording
- Test audio playback
- Show detailed error messages

## Common Issues and Solutions

### Issue 1: "SoX audio utility not found"

**Symptoms:**
- Recording button doesn't work
- Error message about SoX not found
- Silent or corrupted audio files

**Solution:**
1. Install SoX using winget:
   ```bash
   winget install sox
   ```

2. Restart your terminal/command prompt

3. Verify installation:
   ```bash
   sox --version
   ```

4. If winget fails, try manual installation:
   - Download from: https://sox.sourceforge.net/
   - Or use Chocolatey: `choco install sox`
   - Or use Scoop: `scoop install sox`

### Issue 2: Silent Recordings

**Symptoms:**
- Recording appears to work
- Files are created but contain no sound
- File sizes are very small (< 1KB)

**Causes:**
- Microphone not set as default device
- Windows microphone permissions disabled
- Microphone muted or volume too low
- SoX configuration issues

**Solutions:**

1. **Check Windows Microphone Settings:**
   - Right-click speaker icon in taskbar
   - Select "Open Sound settings"
   - Under "Input", ensure your microphone is selected
   - Click "Device properties" and verify it's working

2. **Check Microphone Permissions:**
   - Go to Windows Settings > Privacy & Security > Microphone
   - Ensure "Microphone access" is turned On
   - Ensure "Let apps access your microphone" is turned On

3. **Test Microphone in Windows:**
   - In Sound settings, click "Test your microphone"
   - Speak and watch the volume bar move
   - If no movement, your microphone isn't working

4. **Check Microphone Volume:**
   - In Sound settings, click "Device properties"
   - Adjust "Input volume" to at least 50%
   - Ensure "Disable" is not checked

### Issue 3: Recording Process Fails

**Symptoms:**
- Recording starts but immediately stops
- Error messages in console
- App crashes during recording

**Solutions:**

1. **Run as Administrator:**
   - Right-click Command Prompt/PowerShell
   - Select "Run as administrator"
   - Navigate to project directory
   - Run the app

2. **Check Antivirus Software:**
   - Some antivirus software blocks audio recording
   - Add SoundBoard to antivirus exceptions
   - Temporarily disable antivirus for testing

3. **Check Windows Audio Service:**
   - Press Win+R, type `services.msc`
   - Find "Windows Audio" service
   - Ensure it's running and set to "Automatic"

### Issue 4: File Permission Errors

**Symptoms:**
- "Access denied" errors
- Cannot create recording files
- Files created but cannot be saved

**Solutions:**

1. **Check Directory Permissions:**
   - Navigate to `Documents/SoundboardApp/clips/`
   - Right-click folder > Properties > Security
   - Ensure your user account has "Full control"

2. **Create Directory Manually:**
   ```bash
   mkdir "%USERPROFILE%\Documents\SoundboardApp\clips"
   ```

3. **Run as Administrator** (see above)

## Advanced Troubleshooting

### Check SoX Configuration

1. **List Audio Devices:**
   ```bash
   sox --help
   ```

2. **Test Specific Device:**
   ```bash
   sox -l
   ```

3. **Test Recording with Specific Device:**
   ```bash
   sox -d -r 44100 -c 1 test.wav trim 0 5
   ```

### Debug SoundBoard Recording

1. **Check Console Output:**
   - Open SoundBoard
   - Press F12 to open DevTools
   - Look for error messages in Console tab

2. **Check Main Process Logs:**
   - Look at the terminal where you ran `npm start`
   - Look for recording-related log messages

3. **Test Step by Step:**
   - Run `npm run test:recording` first
   - If that works, the issue is in the app
   - If that fails, the issue is with SoX/microphone

### Alternative Recording Methods

If SoX continues to cause issues, you can try:

1. **Use Windows Built-in Recording:**
   - Windows has built-in audio recording capabilities
   - Can be accessed via PowerShell or Windows APIs

2. **Use Different Audio Libraries:**
   - `node-record-lpcm16` for Node.js
   - `@discordjs/voice` for Discord integration
   - Windows Media Foundation APIs

## Testing Checklist

Before reporting an issue, ensure you've tested:

- [ ] SoX is installed and accessible (`sox --version`)
- [ ] Microphone is set as default input device
- [ ] Microphone permissions are enabled
- [ ] Microphone volume is adequate
- [ ] Recording test script works (`npm run test:recording`)
- [ ] Running as administrator
- [ ] Antivirus software exceptions
- [ ] Windows audio service is running

## Getting Help

If you're still experiencing issues:

1. **Run the test script and share output:**
   ```bash
   npm run test:recording
   ```

2. **Check Windows version and audio drivers:**
   - Windows version: `winver`
   - Audio drivers: Device Manager > Sound, video and game controllers

3. **Share error messages:**
   - Console output from SoundBoard
   - Error messages from test scripts
   - Windows Event Viewer logs

4. **Try on a different machine:**
   - Test if the issue is specific to your system
   - Helps isolate hardware vs. software issues

## Prevention

To avoid recording issues in the future:

1. **Keep SoX updated:**
   ```bash
   winget upgrade sox
   ```

2. **Regular microphone testing:**
   - Use Windows built-in microphone test
   - Run `npm run test:recording` periodically

3. **Monitor Windows updates:**
   - Some Windows updates can affect audio drivers
   - Check for audio driver updates after major updates

4. **Backup working configurations:**
   - Save working SoX configurations
   - Document working microphone settings
