# Virtual Audio Bridge Setup Guide

This guide will help you set up a **VB-Cable Virtual Audio Device** to permanently resolve Discord audio conflicts with SoundBoard.

## 🎯 What This Solves

- **Discord audio conflicts** - No more audio stopping when Discord is open
- **Permanent solution** - Works every time, no need to restart apps
- **Professional audio routing** - Separate audio paths for different applications

## 🚀 Quick Setup (Automated)

### Option 1: PowerShell Script (Recommended)
```powershell
# Run as Administrator for best results
.\scripts\install-vb-cable.ps1
```

### Option 2: Batch Script
```cmd
# Right-click and "Run as administrator"
scripts\install-vb-cable.bat
```

## 📋 Manual Setup Steps

### Step 1: Download VB-Cable
1. Go to: https://vb-audio.com/Cable/
2. Click "Download" for Windows
3. Save the file (usually `VBCABLE_Driver_Pack43.zip`)

### Step 2: Install VB-Cable
1. **Extract the ZIP file**
2. **Right-click** `VBCABLE_Setup_x64.exe`
3. **Select "Run as administrator"**
4. **Follow the installation prompts**
5. **Restart your computer** when prompted

### Step 3: Verify Installation
After restart, you should see new audio devices:
- **CABLE Input (VB-Audio Virtual Cable)**
- **CABLE Output (VB-Audio Virtual Cable)**

## ⚙️ Configure SoundBoard

### Step 1: Open SoundBoard Settings
1. Launch SoundBoard
2. Go to **Settings** (gear icon)
3. Look for **Audio Output Device**

### Step 2: Select VB-Cable
1. **Change Output Device** to:
   - `🔌 VB-Cable Virtual Audio Device` (if available)
   - Or `CABLE Input (VB-Audio Virtual Cable)`

### Step 3: Test Audio
1. **Record a short clip** or use existing clips
2. **Play the clip** - audio should work normally
3. **Open Discord** - audio should continue working

## 🎮 Configure Discord

### Step 1: Discord Audio Settings
1. Open **Discord**
2. Go to **User Settings** → **Voice & Video**
3. **Input Device**: Keep your microphone
4. **Output Device**: **DO NOT** select VB-Cable

### Step 2: Discord Server Settings
1. **Join a voice channel**
2. **Right-click your username**
3. **Select "User Settings"**
4. **Audio Subsystem**: Try "Standard" or "Legacy"

## 🔧 Troubleshooting

### VB-Cable Not Appearing
```powershell
# Check if VB-Cable is installed
Get-WmiObject -Class Win32_SoundDevice | Where-Object { $_.Name -like "*VB*" -or $_.Name -like "*Cable*" }
```

### Audio Still Not Working
1. **Restart SoundBoard** after changing audio device
2. **Check Windows Sound Control Panel**:
   - Right-click speaker icon → "Sound settings"
   - Click "Sound Control Panel"
   - Look for VB-Cable devices

### Discord Still Interfering
1. **Close Discord completely**
2. **Restart SoundBoard**
3. **Open Discord again**
4. **Test audio in SoundBoard**

## 🧪 Testing Your Setup

### Test 1: Basic Audio
```bash
npm run test:devices
```

### Test 2: Discord Compatibility
1. **Start SoundBoard** with VB-Cable selected
2. **Play a clip** - should work
3. **Open Discord** - audio should continue
4. **Join voice channel** - SoundBoard should still work

### Test 3: Audio Routing
1. **SoundBoard** → **VB-Cable Input**
2. **VB-Cable Output** → **Your speakers/headphones**
3. **Discord** → **Your speakers/headphones** (different device)

## 🎵 Advanced Configuration

### Multiple Virtual Cables
If you need more audio routing options:
1. **VB-Cable A** - SoundBoard → Discord
2. **VB-Cable B** - System audio → Recording
3. **VB-Cable C** - Music → Voice chat

### Audio Mixing
Use **Voicemeeter Banana** (free) for advanced audio mixing:
1. **Download**: https://vb-audio.com/Voicemeeter/
2. **Install** alongside VB-Cable
3. **Route audio** between virtual devices

## 🚨 Common Issues

### "VB-Cable not found in device list"
- **Restart computer** after installation
- **Check Windows Update** for audio driver updates
- **Reinstall VB-Cable** as Administrator

### "Audio is delayed/laggy"
- **Reduce buffer size** in SoundBoard settings
- **Close other audio applications**
- **Check Windows audio quality settings**

### "Discord still blocks audio"
- **Verify VB-Cable is selected** in SoundBoard
- **Check Discord audio settings**
- **Try different Discord audio subsystem**

## 📞 Support

If you continue having issues:
1. **Run diagnostics**: `npm run test:devices`
2. **Check console output** in SoundBoard
3. **Verify VB-Cable installation** in Device Manager
4. **Consider alternative solutions** (see below)

## 🔄 Alternative Solutions

### Option 1: Windows Stereo Mix
1. **Enable Stereo Mix** in Windows Sound settings
2. **Route audio** through Stereo Mix
3. **Less reliable** than VB-Cable

### Option 2: Voicemeeter Banana
1. **More complex** but more powerful
2. **Professional audio routing**
3. **Free version available**

### Option 3: Hardware Audio Interface
1. **USB audio interface** with loopback
2. **Professional quality**
3. **Additional cost**

## ✅ Success Checklist

- [ ] VB-Cable installed and visible in audio devices
- [ ] SoundBoard configured to use VB-Cable
- [ ] Audio plays normally in SoundBoard
- [ ] Discord open without audio conflicts
- [ ] Both applications can use audio simultaneously
- [ ] No need to restart apps when switching

## 🎯 Final Notes

- **VB-Cable is free** for personal use
- **Restart required** after installation
- **Administrator privileges** recommended for installation
- **Permanent solution** - works every time
- **Professional audio routing** capability

Once configured, you'll have a **bulletproof audio setup** that eliminates Discord conflicts permanently!
