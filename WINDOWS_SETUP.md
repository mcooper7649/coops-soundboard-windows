# SoundBoard Windows Setup Guide

This guide will help you get the SoundBoard app running on Windows.

## Prerequisites

1. **Node.js** (version 16 or higher)
   - Download from: https://nodejs.org/
   - Choose the LTS version for best compatibility

2. **SoX (Sound eXchange)** - **REQUIRED for microphone recording**
   - **Option 1 (Recommended):** `winget install sox`
   - **Option 2:** Download from https://sox.sourceforge.net/
   - **Option 3:** `choco install sox` (if you have Chocolatey)
   - **Why?** The `mic` package requires SoX for audio recording on Windows

3. **Git** (optional, for cloning the repository)
   - Download from: https://git-scm.com/

## Quick Setup

### Option 1: Enhanced Automated Setup (Recommended)
1. Double-click `scripts/setup-windows-enhanced.bat`
2. The script will automatically:
   - Check Node.js and npm installation
   - Install SoX if not present
   - Install dependencies
   - Build the application
   - Test audio functionality
   - Create a desktop shortcut
3. Follow the prompts and wait for completion
4. Run `npm start` or use the desktop shortcut

### Option 2: Basic Automated Setup
1. Install SoX: `winget install sox`
2. Double-click `scripts/setup-windows.bat`
3. Follow the prompts
4. Run `npm start` when setup is complete

### Option 2: Manual Setup
1. Install SoX: `winget install sox`
2. Open Command Prompt or PowerShell in the project directory
3. Install dependencies: `npm install`
4. Build the app: `npm run build`
5. Start the app: `npm start`

## Testing

Before running the main app, you can test if everything is working:

```bash
# Test basic functionality
node scripts/test-audio-windows.js

# Test microphone specifically
node scripts/test-microphone-windows.js

# Test recording functionality (NEW!)
npm run test:recording

# Enhanced audio test
npm run test:audio:enhanced
```

This will test:
- Required modules
- File system access
- Microphone access (requires SoX)
- Audio playback
- **Recording functionality** (most important!)

## Features Available on Windows

✅ **Working Features:**
- Basic audio clip playback
- Microphone recording (with SoX installed)
- Hotkey support
- Clip management
- Basic settings
- Audio loopback controls
- System audio capture (enhanced implementation)

❌ **Not Available on Windows:**
- Advanced virtual audio routing (can be enhanced later)

## Troubleshooting

### Common Issues

1. **"node is not recognized"**
   - Install Node.js and restart your terminal
   - Make sure Node.js is added to your PATH

2. **"npm is not recognized"**
   - Reinstall Node.js (npm comes with it)
   - Restart your terminal

3. **"spawn sox ENOENT" or "SoX audio utility not found"**
   - **This is the most common issue!**
   - Install SoX: `winget install sox`
   - Restart your terminal after installation
   - Make sure SoX is in your PATH

4. **Audio playback issues**
   - Check Windows audio settings
   - Make sure your speakers/headphones are working
   - Try running as administrator

5. **Microphone not working**
   - **Make sure SoX is installed first**
   - Check Windows microphone permissions
   - Make sure your microphone is set as default device
   - Check privacy settings in Windows

6. **Build errors**
   - Make sure you have the latest Node.js
   - Try deleting `node_modules` folder and running `npm install` again
   - Check if you have enough disk space

### Getting Help

If you encounter issues:
1. Check the console output for error messages
2. Run the test scripts to isolate the problem
3. Make sure all prerequisites are installed (especially SoX)
4. Try running as administrator

## Development

To run in development mode with hot reloading:

```bash
npm run dev
```

## Building for Distribution

To create a Windows installer:

```bash
npm run dist
```

This will create a Windows installer in the `build` folder.

## Notes

- The app stores clips in `Documents/SoundboardApp/clips/`
- Settings are stored in the app's data directory
- Hotkeys work globally (even when the app is not focused)
- The app will start automatically with Windows if you enable auto-start in settings
- **Microphone recording requires SoX to be installed and accessible**

## Support

For issues specific to Windows, check:
1. Windows version compatibility
2. Audio driver updates
3. Windows privacy settings
4. Antivirus software interference
5. **SoX installation and PATH configuration**

## Recording Issues?

If you're experiencing recording problems (silent clips, recording not working):

1. **First, test recording:**
   ```bash
   npm run test:recording
   ```

2. **Check the troubleshooting guide:**
   - See `RECORDING_TROUBLESHOOTING.md` for detailed solutions
   - Most common issue: SoX not installed or microphone permissions

3. **Quick fixes:**
   - Install SoX: `winget install sox`
   - Check Windows microphone permissions
   - Ensure microphone is set as default device
   - Try running as administrator

4. **Still having issues?**
   - Run the test scripts and share the output
   - Check Windows audio settings
   - Verify microphone works in other applications

## Discord Audio Conflicts?

If your audio stops working when Discord is open:

1. **Check the Discord troubleshooting guide:**
   - See `DISCORD_AUDIO_TROUBLESHOOTING.md` for detailed solutions
   - Most common issue: Discord taking exclusive control of audio devices

2. **Quick fixes:**
   - Restart SoundBoard after opening Discord
   - Check Windows audio device settings
   - Update Discord audio settings
   - Use different audio output devices for Discord and SoundBoard
