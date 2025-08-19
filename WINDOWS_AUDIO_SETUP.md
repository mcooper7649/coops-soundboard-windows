# Windows Audio Setup Guide for SoundBoard

This guide will help you set up audio input devices and system audio capture on Windows for the SoundBoard application.

## Prerequisites

- Windows 10 or later
- SoX (Sound eXchange) audio utility installed
- Working audio drivers

## Installing SoX

SoX is required for audio recording and playback on Windows. Install it using one of these methods:

### Method 1: Using winget (Recommended)
```powershell
winget install sox
```

### Method 2: Manual Installation
1. Download SoX from [https://sox.sourceforge.net/](https://sox.sourceforge.net/)
2. Extract to a folder (e.g., `C:\Program Files\SoX`)
3. Add the folder to your system PATH

## Audio Device Types

The SoundBoard app detects three types of audio devices:

### 1. Output Devices (🔊)
- Speakers, headphones, and audio outputs
- Used for playing back recorded clips

### 2. Input Devices (🎤)
- Microphones and audio inputs
- Used for recording audio from external sources

### 3. Monitor Devices (📡)
- System audio capture devices
- **Crucial for recording system audio** (what you hear through speakers)

## Enabling System Audio Capture

### Option 1: Enable Stereo Mix (Recommended)

Stereo Mix is a Windows feature that captures all audio playing through your speakers.

#### Steps to Enable:
1. Right-click the speaker icon in your taskbar
2. Select "Recording devices"
3. Right-click in the empty space of the recording devices window
4. Check "Show Disabled Devices"
5. Right-click "Stereo Mix" and select "Enable"
6. Right-click "Stereo Mix" again and select "Set as Default Device"
7. Click "OK" to save changes
8. Restart the SoundBoard app

#### Troubleshooting Stereo Mix:
- **Stereo Mix not visible**: Your audio driver may not support it
- **Update audio drivers** from your motherboard/PC manufacturer
- **Some USB audio interfaces** don't support Stereo Mix

### Option 2: Use VB-Cable Virtual Audio Device

VB-Cable creates a virtual audio cable that can route system audio.

#### Installation:
1. Download VB-Cable from [https://vb-audio.com/Cable/](https://vb-audio.com/Cable/)
2. Run the installer as Administrator
3. Restart your computer
4. The virtual device will appear in your audio devices

#### Setup:
1. Set VB-Cable as your default playback device
2. Use VB-Cable as the input device in SoundBoard
3. All system audio will be routed through VB-Cable

### Option 3: Windows Audio Loopback

Some audio drivers support native loopback functionality.

## Testing Your Setup

### Run the Input Device Test
```bash
node scripts/test-input-devices-windows.js
```

This script will:
- Detect all available audio devices
- Check for Stereo Mix availability
- Verify input device detection
- Provide setup recommendations

### Test System Audio Capture
1. Open SoundBoard
2. Go to Settings → Audio Devices
3. Check that input devices are detected
4. Enable "System Audio Capture" in settings
5. Try recording system audio

## Common Issues and Solutions

### Issue: "No input devices available"
**Solution:**
- Check Windows microphone permissions
- Verify audio drivers are up to date
- Ensure microphone is not muted in Windows

### Issue: "System audio capture failed"
**Solution:**
- Enable Stereo Mix (see steps above)
- Check if SoX is properly installed
- Verify audio device permissions

### Issue: "Recording is silent"
**Solution:**
- Check microphone levels in Windows
- Ensure correct input device is selected
- Test microphone in Windows Sound settings

### Issue: "SoX not found"
**Solution:**
- Install SoX using `winget install sox`
- Add SoX to system PATH
- Restart terminal/command prompt

## Advanced Configuration

### Custom Audio Device Selection
You can manually select specific audio devices in the SoundBoard settings:

1. Open Settings → Audio Devices
2. Choose your preferred input device for system audio capture
3. Select your preferred output device for playback
4. Save settings

### Audio Quality Settings
- **Sample Rate**: 44.1 kHz (CD quality) or 48 kHz (professional)
- **Bit Depth**: 16-bit (standard) or 24-bit (high quality)
- **Channels**: Mono (1) or Stereo (2)

## Troubleshooting Checklist

- [ ] SoX is installed and accessible
- [ ] Audio drivers are up to date
- [ ] Microphone permissions are granted
- [ ] Stereo Mix is enabled (if using)
- [ ] Correct audio devices are selected
- [ ] Windows audio settings are configured
- [ ] SoundBoard app is restarted after changes

## Getting Help

If you continue to experience issues:

1. Run the diagnostic script: `node scripts/test-input-devices-windows.js`
2. Check the Windows Event Viewer for audio-related errors
3. Verify audio works in other applications
4. Try running SoundBoard as Administrator
5. Check Windows privacy settings for microphone access

## Alternative Solutions

If system audio capture still doesn't work:

1. **Use a USB audio interface** with loopback support
2. **Install third-party audio routing software** like Voicemeeter
3. **Use OBS Studio** for system audio capture, then import audio files
4. **Use Windows Game Bar** recording feature, then import audio

## Performance Tips

- Close unnecessary applications to reduce audio conflicts
- Use dedicated audio devices when possible
- Keep audio drivers updated
- Monitor system resources during recording
- Use SSD storage for better audio file performance

---

**Note**: The quality of system audio capture depends heavily on your Windows audio configuration and hardware support. Stereo Mix is the most reliable method for most users.
