# Discord Audio Conflict Troubleshooting Guide

If your SoundBoard audio stops working when Discord is open, this guide will help you resolve the issue.

## Why This Happens

Discord can interfere with SoundBoard audio for several reasons:

1. **Audio Device Exclusivity**: Discord may take exclusive control of audio devices
2. **Audio Driver Conflicts**: Discord's audio processing can conflict with other applications
3. **Sample Rate Mismatches**: Different applications may use different audio sample rates
4. **Windows Audio Session Management**: Discord can change how Windows manages audio sessions

## What We've Fixed

The updated SoundBoard now:

✅ **Automatically detects when Discord is running**  
✅ **Uses Discord-compatible audio methods** when Discord is detected  
✅ **Falls back to alternative playback methods** if conflicts occur  
✅ **Provides better error handling** for Discord-related audio issues  

## Quick Solutions

### 1. Restart SoundBoard After Opening Discord
- Close SoundBoard completely
- Open Discord
- Reopen SoundBoard
- This allows SoundBoard to detect Discord and use compatible audio methods

### 2. Check Windows Audio Settings
- Right-click the speaker icon in the taskbar
- Select "Open Sound settings"
- Under "Advanced sound options", ensure "App volume and device preferences" is enabled
- Check that Discord and SoundBoard aren't set to use different output devices

### 3. Update Discord Audio Settings
- In Discord, go to User Settings → Voice & Video
- Set "Audio Subsystem" to "Standard" (not "Legacy")
- Ensure "Use our advanced technology to capture and transmit your audio" is enabled
- Set "Audio Processing" to "Standard"

## Advanced Solutions

### 1. Use Different Audio Output Devices
- Set Discord to use one audio device (e.g., headphones)
- Set SoundBoard to use a different device (e.g., speakers)
- This prevents device conflicts

### 2. Adjust Windows Audio Quality
- Right-click speaker icon → Sound settings → Advanced sound options
- Click "App volume and device preferences"
- Set both Discord and SoundBoard to use the same sample rate (e.g., 44.1 kHz)

### 3. Disable Discord Audio Processing
- In Discord: User Settings → Voice & Video
- Disable "Echo Cancellation"
- Disable "Noise Suppression"
- Disable "Automatic Gain Control"
- This reduces Discord's audio interference

## Testing Audio Compatibility

### Test 1: Basic Playback
1. Close Discord completely
2. Open SoundBoard and test audio playback
3. If it works, the issue is Discord-related

### Test 2: Discord Detection
1. Open Discord
2. Open SoundBoard
3. Check the console for "Discord detected - using Discord-compatible audio method"
4. Test audio playback

### Test 3: Alternative Methods
If Discord-compatible methods fail, SoundBoard will automatically try:
1. SoX with Discord-optimized settings
2. Windows Media Player COM object
3. PowerShell SoundPlayer
4. Fallback methods

## Console Messages to Look For

When Discord is running, you should see:
```
Discord detected - using Discord-compatible audio method
SoX Discord-compatible playback started
```

If there are conflicts:
```
SoX Discord-compatible playback failed, trying alternative methods
Discord alternative playback started
```

## Still Having Issues?

### 1. Check Windows Event Viewer
- Press `Win + R`, type `eventvwr.msc`
- Look for audio-related errors in Windows Logs → System

### 2. Update Audio Drivers
- Update your motherboard's audio drivers
- Update Windows to the latest version
- Consider using generic audio drivers if manufacturer drivers cause issues

### 3. Use Virtual Audio Bridge
- **Recommended:** Install VB-Cable Virtual Audio Device
- **Alternative:** Enable Windows Stereo Mix
- **Advanced:** Use Voicemeeter Banana
- See `VIRTUAL_AUDIO_BRIDGE_SETUP.md` for detailed setup instructions

### 4. Contact Support
If none of the above solutions work:
1. Check the console for specific error messages
2. Note which audio methods are failing
3. Provide the error details for further assistance

## Prevention Tips

1. **Always restart SoundBoard after opening Discord** (until the issue is fully resolved)
2. **Use consistent audio settings** across all applications
3. **Avoid changing audio devices** while applications are running
4. **Keep Discord and SoundBoard updated** to the latest versions

## Technical Details

The Discord-aware audio system works by:

1. **Process Detection**: Checks if `Discord.exe` is running
2. **Audio Method Selection**: Chooses the most compatible playback method
3. **Fallback Chain**: Automatically tries alternative methods if conflicts occur
4. **Error Handling**: Provides detailed logging for troubleshooting

This ensures maximum compatibility while maintaining audio quality.
