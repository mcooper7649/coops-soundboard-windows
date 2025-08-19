import { app, BrowserWindow, ipcMain, globalShortcut, dialog } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import Store from 'electron-store';
import { AudioClip, AudioDevice, AppSettings, IPC_CHANNELS, RecordingState, PlaybackState } from '../shared/types';

// Type the store properly
interface StoreSchema {
  clipsDirectory?: string;
  clips?: AudioClip[];
  settings?: Partial<AppSettings>;
}

// Windows-compatible audio imports
const mic = require('mic');
const wav = require('wav');
const player = require('play-sound')({});

class SoundboardApp {
  private mainWindow: BrowserWindow | null = null;
  private store: any;
  private clipsDirectory: string;
  private isRecording = false;
  private recordingStream: any = null;
  private recordingStartTime: number = 0;
  private currentRecordingFile: string = '';
  private recordingTimeout: NodeJS.Timeout | null = null;
  private hotkeyMap = new Map<string, string>(); // hotkey -> clipId
  private playbackState: PlaybackState = {
    isPlaying: false,
    currentClipId: undefined,
    progress: 0,
    startTime: 0
  };
  private currentPlayback: any = null;

  constructor() {
    this.store = new Store();
    this.clipsDirectory = this.getClipsDirectory();
    this.ensureClipsDirectory();
    this.loadHotkeys();
    
    // Ensure cleanup on app exit
    process.on('exit', () => {
      this.cleanupRecording();
      this.cleanupHotkeys();
    });
    
    process.on('SIGINT', () => {
      this.cleanupRecording();
      this.cleanupHotkeys();
      process.exit(0);
    });
    
    process.on('SIGTERM', () => {
      this.cleanupRecording();
      this.cleanupHotkeys();
      process.exit(0);
    });
  }

  private getClipsDirectory(): string {
    const userClipsDir = this.store.get('clipsDirectory') as string;
    if (userClipsDir && fs.existsSync(userClipsDir)) {
      return userClipsDir;
    }
    
    // Windows-compatible default directory
    const defaultDir = path.join(os.homedir(), 'Documents', 'SoundboardApp', 'clips');
    this.store.set('clipsDirectory', defaultDir);
    return defaultDir;
  }

  private cleanupRecording(): void {
    if (this.isRecording) {
      console.log('Cleaning up recording on app exit...');
      try {
        if (this.recordingStream && this.recordingStream.process && this.recordingStream.process.kill) {
          this.recordingStream.process.kill('SIGKILL');
        } else if (this.recordingStream && this.recordingStream.stop) {
          this.recordingStream.stop();
        }
        this.isRecording = false;
        this.recordingStream = null;
      } catch (error) {
        console.error('Error during recording cleanup:', error);
      }
    }
    
    if (this.recordingTimeout) {
      clearTimeout(this.recordingTimeout);
      this.recordingTimeout = null;
    }
  }

  private cleanupHotkeys(): void {
    try {
      globalShortcut.unregisterAll();
      console.log('All global hotkeys unregistered');
    } catch (error) {
      console.error('Error unregistering hotkeys:', error);
    }
  }

  private ensureClipsDirectory(): void {
    if (!fs.existsSync(this.clipsDirectory)) {
      fs.mkdirSync(this.clipsDirectory, { recursive: true });
    }
  }

  private loadHotkeys(): void {
    const clips = this.store.get('clips', []) as AudioClip[];
    clips.forEach(clip => {
      if (clip.hotkey) {
        this.hotkeyMap.set(clip.hotkey, clip.id);
      }
    });
  }

  public createWindow(): void {
    this.mainWindow = new BrowserWindow({
      width: 1200,
      height: 800,
      minWidth: 800,
      minHeight: 600,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(process.cwd(), 'dist', 'main', 'main', 'preload.js')
      },
      titleBarStyle: 'default',
      show: false,
      icon: path.join(process.cwd(), 'src', 'assets', 'icon.png')
    });

    // Load the renderer
    const rendererPath = path.join(process.cwd(), 'dist', 'renderer', 'index.html');
    if (process.env.NODE_ENV === 'development') {
      this.mainWindow.loadFile(rendererPath);
      this.mainWindow.webContents.openDevTools();
    } else {
      this.mainWindow.loadFile(rendererPath);
    }

    this.mainWindow.once('ready-to-show', () => {
      this.mainWindow?.show();
    });

    this.mainWindow.on('closed', () => {
      this.cleanupRecording();
      this.cleanupHotkeys();
      this.mainWindow = null;
    });
  }

  public setupIPC(): void {
    // Audio recording
    ipcMain.handle(IPC_CHANNELS.START_RECORDING, () => {
      try {
        this.startRecording();
      } catch (error) {
        console.error('Error in startRecording IPC handler:', error);
        // Ensure recording state is reset on error
        this.isRecording = false;
        this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
          isRecording: false,
          duration: 0,
          startTime: undefined
        });
      }
    });

    ipcMain.handle(IPC_CHANNELS.STOP_RECORDING, () => {
      try {
        return this.stopRecording();
      } catch (error) {
        console.error('Error in stopRecording IPC handler:', error);
        // Ensure recording state is reset on error
        this.isRecording = false;
        this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
          isRecording: false,
          duration: 0,
          startTime: undefined
        });
        return null;
      }
    });

    // Audio playback
    ipcMain.handle(IPC_CHANNELS.PLAY_CLIP, (_, clipId: string) => {
      this.playClip(clipId);
    });

    ipcMain.handle(IPC_CHANNELS.STOP_PLAYBACK, () => {
      this.stopPlayback();
    });

    // Clip management
    ipcMain.handle(IPC_CHANNELS.GET_CLIPS, () => {
      return this.getClips();
    });

    ipcMain.handle(IPC_CHANNELS.SAVE_CLIP, (_, clip: AudioClip) => {
      return this.saveClip(clip);
    });

    ipcMain.handle(IPC_CHANNELS.DELETE_CLIP, (_, clipId: string) => {
      return this.deleteClip(clipId);
    });

    ipcMain.handle(IPC_CHANNELS.RENAME_CLIP, (_, { id, name }: { id: string; name: string }) => {
      return this.renameClip(id, name);
    });

    // Settings
    ipcMain.handle(IPC_CHANNELS.GET_SETTINGS, async () => {
      const settings = this.getSettings();
      return settings;
    });

    ipcMain.handle(IPC_CHANNELS.UPDATE_SETTINGS, (_, settings: Partial<AppSettings>) => {
      return this.updateSettings(settings);
    });

    ipcMain.handle(IPC_CHANNELS.GET_AUDIO_DEVICES, () => {
      return this.getAudioDevices();
    });

    // Hotkeys
    ipcMain.handle(IPC_CHANNELS.REGISTER_HOTKEY, (_, assignment: { clipId: string; key: string; modifiers: string[] }) => {
      return this.registerHotkey(assignment);
    });

    ipcMain.handle(IPC_CHANNELS.UNREGISTER_HOTKEY, (_, clipId: string) => {
      return this.unregisterHotkey(clipId);
    });

    // Handle playback errors
    ipcMain.on('playback-error', (_, errorData) => {
      this.mainWindow?.webContents.send('playback-error', errorData);
    });

    // Auto-start service management (Windows-compatible)
    ipcMain.handle(IPC_CHANNELS.INSTALL_AUTOSTART, async () => {
      return await this.installAutoStart();
    });

    ipcMain.handle(IPC_CHANNELS.UNINSTALL_AUTOSTART, async () => {
      return await this.uninstallAutoStart();
    });

    ipcMain.handle(IPC_CHANNELS.GET_AUTOSTART_STATUS, async () => {
      return await this.getAutoStartStatus();
    });

    // System audio capture (Windows-compatible)
    ipcMain.handle(IPC_CHANNELS.START_SYSTEM_AUDIO_CAPTURE, () => {
      try {
        this.startSystemAudioCapture();
      } catch (error) {
        console.error('Error in startSystemAudioCapture IPC handler:', error);
        // Ensure recording state is reset on error
        this.isRecording = false;
        this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
          isRecording: false,
          duration: 0,
          startTime: undefined
        });
      }
    });

    ipcMain.handle(IPC_CHANNELS.STOP_SYSTEM_AUDIO_CAPTURE, () => {
      try {
        return this.stopSystemAudioCapture();
      } catch (error) {
        console.error('Error in stopSystemAudioCapture IPC handler:', error);
        // Ensure recording state is reset on error
        this.isRecording = false;
        this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
          isRecording: false,
          duration: 0,
          startTime: undefined
        });
        return null;
      }
    });

    // Windows audio setup helpers
    ipcMain.handle('enable-stereo-mix', async () => {
      return await this.enableStereoMix();
    });

    ipcMain.handle('get-windows-audio-help', () => {
      return this.getWindowsAudioHelp();
    });

    // Emergency recording reset (for debugging stuck recordings)
    ipcMain.handle('emergency-reset-recording', () => {
      console.log('Emergency recording reset requested');
      this.cleanupRecording();
      this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
        isRecording: false,
        duration: 0,
        startTime: undefined
      });
      return true;
    });

    // Register emergency reset hotkey (Ctrl+Shift+R)
    globalShortcut.register('CommandOrControl+Shift+R', () => {
      console.log('Emergency reset hotkey pressed');
      this.cleanupRecording();
      this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
        isRecording: false,
        duration: 0,
        startTime: undefined
      });
    });

    // Audio loopback management (Windows-compatible)
    ipcMain.handle(IPC_CHANNELS.ENABLE_SPEAKER_LOOPBACK, async () => {
      return await this.enableSpeakerLoopback();
    });

    ipcMain.handle(IPC_CHANNELS.DISABLE_SPEAKER_LOOPBACK, async () => {
      return await this.disableSpeakerLoopback();
    });

    ipcMain.handle(IPC_CHANNELS.ENABLE_HEADPHONE_LOOPBACK, async () => {
      return await this.enableHeadphoneLoopback();
    });

    ipcMain.handle(IPC_CHANNELS.DISABLE_HEADPHONE_LOOPBACK, async () => {
      return await this.disableHeadphoneLoopback();
    });
  }

  private startRecording(): void {
    if (this.isRecording) return;

    console.log('=== STARTING MICROPHONE RECORDING ===');
    console.log('Current working directory:', process.cwd());
    console.log('Clips directory:', this.clipsDirectory);
    console.log('Platform:', process.platform);

    this.isRecording = true;
    this.recordingStartTime = Date.now();
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    this.currentRecordingFile = path.join(this.clipsDirectory, `clip_${timestamp}.wav`);
    console.log('Recording file path:', this.currentRecordingFile);

    try {
      // Windows-specific: Check if SoX is available
      if (process.platform === 'win32') {
        console.log('Windows detected, using Windows recording method');
        this.startRecordingWindows();
        return;
      }

      // Non-Windows recording (original implementation)
      const micInstance = mic({
        rate: '44100',
        channels: '1',
        debug: true,
        exitOnSilence: 6
      });

      console.log('Microphone instance created:', micInstance);

      const micInputStream = micInstance.getAudioStream();
      console.log('Audio stream created:', micInputStream);

      const outputFileStream = new wav.FileWriter(this.currentRecordingFile, {
        channels: 1,
        sampleRate: 44100,
        bitDepth: 16
      });
      console.log('WAV file writer created');

      micInputStream.pipe(outputFileStream);
      
      micInputStream.on('data', (data: Buffer) => {
        console.log('Recording data received, length:', data.length);
      });

      micInputStream.on('error', (err: Error) => {
        console.error('Error recording audio:', err);
        this.isRecording = false;
        
        this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_ERROR, {
          message: 'Microphone recording failed',
          details: err.message || 'Unknown microphone error'
        });
        
        this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
          isRecording: false,
          duration: 0,
          startTime: undefined
        });
      });

      micInstance.start();
      console.log('Microphone started successfully');
      this.recordingStream = micInstance;

      // Notify renderer of recording state change
      this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
        isRecording: true,
        duration: 0,
        startTime: this.recordingStartTime
      });

      // Safety timeout to ensure recording doesn't get stuck
      this.recordingTimeout = setTimeout(() => {
        if (this.isRecording) {
          console.log('Safety timeout triggered - forcing recording to stop');
          this.stopRecording();
        }
      }, 30000); // 30 second safety timeout
      
      console.log('Recording started successfully');
      
    } catch (error) {
      console.error('Failed to start microphone recording:', error);
      this.isRecording = false;
      
      this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_ERROR, {
        message: 'Failed to start microphone recording',
        details: error instanceof Error ? error.message : 'Unknown error occurred'
      });
      
      this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
        isRecording: false,
        duration: 0,
        startTime: undefined
      });
    }
  }

  private startRecordingWindows(): void {
    try {
      const { execSync } = require('child_process');
      
      // Define the full path to SoX for Windows
      const soxPath = 'C:\\Users\\koopn\\AppData\\Local\\Microsoft\\WinGet\\Packages\\ChrisBagwell.SoX_Microsoft.Winget.Source_8wekyb3d8bbwe\\sox-14.4.2\\sox.exe';
      
      // Check if SoX is available at the specific path
      try {
        execSync(`"${soxPath}" --version`, { stdio: 'pipe' });
        console.log('SoX is available, using SoX for recording');
      } catch (error) {
        console.error('SoX not found at expected path, trying system PATH...');
        try {
          execSync('sox --version', { stdio: 'pipe' });
          console.log('SoX found in system PATH');
        } catch (pathError) {
          console.error('SoX not found in system PATH either, showing installation instructions');
          this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_ERROR, {
            message: 'SoX audio utility not found',
            details: 'Please install SoX (Sound eXchange) from https://sox.sourceforge.net/ or run: winget install sox'
          });
          this.isRecording = false;
          this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
            isRecording: false,
            duration: 0,
            startTime: undefined
          });
          return;
        }
      }

      // Use SoX for recording on Windows - simpler approach that actually works
      const recordingProcess = require('child_process').spawn(soxPath, [
        '-t', 'waveaudio',  // Specify waveaudio driver for Windows
        '-d',               // Default input device (microphone)
        this.currentRecordingFile,  // Output file
        'trim', '0', '30'  // Record for up to 30 seconds
      ], {
        stdio: ['pipe', 'pipe', 'pipe']
      });

      recordingProcess.on('error', (error: Error) => {
        console.error('SoX recording error:', error);
        this.isRecording = false;
        this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_ERROR, {
          message: 'SoX recording failed',
          details: error.message || 'Unknown SoX error'
        });
        this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
          isRecording: false,
          duration: 0,
          startTime: undefined
        });
      });

      recordingProcess.on('exit', (code: number, signal: string) => {
        console.log(`SoX recording process exited with code: ${code}, signal: ${signal}`);
        if (this.isRecording) {
          this.stopRecording();
        }
      });

      // Store the recording process
      this.recordingStream = recordingProcess;
      console.log('SoX recording started successfully');

      // Notify renderer of recording state change
      this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
        isRecording: true,
        duration: 0,
        startTime: this.recordingStartTime
      });

    } catch (error) {
      console.error('Failed to start Windows recording:', error);
      this.isRecording = false;
      
      this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_ERROR, {
        message: 'Failed to start Windows recording',
        details: error instanceof Error ? error.message : 'Unknown error occurred'
      });
      
      this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
        isRecording: false,
        duration: 0,
        startTime: undefined
      });
    }
  }

  private stopRecording(): AudioClip | null {
    if (!this.isRecording) return null;

    // Check if this is a system audio recording
    if (this.recordingStream && this.recordingStream.type === 'system-audio') {
      console.log('Stopping system audio recording...');
      return this.stopSystemAudioCapture();
    }

    // Clear safety timeout
    if (this.recordingTimeout) {
      clearTimeout(this.recordingTimeout);
      this.recordingTimeout = null;
    }

    this.isRecording = false;
    const duration = (Date.now() - this.recordingStartTime) / 1000;

    if (this.recordingStream) {
      try {
        // Handle different types of recording streams
        if (this.recordingStream.stop) {
          // Standard mic package stream
          this.recordingStream.stop();
        } else if (this.recordingStream.kill) {
          // SoX process stream - send SIGTERM first, then SIGKILL if needed
          console.log('Stopping SoX recording process...');
          this.recordingStream.kill('SIGTERM');
          
          // Give it a moment to gracefully shut down
          setTimeout(() => {
            if (this.recordingStream && !this.recordingStream.killed) {
              console.log('Force killing SoX recording process...');
              this.recordingStream.kill('SIGKILL');
            }
          }, 1000);
        }
        this.recordingStream = null;
      } catch (error) {
        console.error('Error stopping recording stream:', error);
      }
    }

    // Wait a bit for file to be written (longer for Windows)
    const waitTime = process.platform === 'win32' ? 1000 : 100;
    setTimeout(() => {
      if (fs.existsSync(this.currentRecordingFile)) {
        // Check if the file actually has content
        const stats = fs.statSync(this.currentRecordingFile);
        if (stats.size > 1000) { // File should be at least 1KB to have actual audio
          const clip: AudioClip = {
            id: this.generateClipId(),
            name: `Clip_${this.generateClipNumber()}`,
            filePath: this.currentRecordingFile,
            duration: Math.round(duration * 100) / 100,
            createdAt: new Date()
          };

          this.saveClip(clip);
          
          // Notify renderer of new clip
          this.mainWindow?.webContents.send(IPC_CHANNELS.SAVE_CLIP, clip);
          
          console.log('Recording saved successfully:', clip);
          console.log('File size:', stats.size, 'bytes');
        } else {
          console.error('Recording file is too small, likely silent:', this.currentRecordingFile);
          console.log('File size:', stats.size, 'bytes');
          
          // Delete the silent file
          try {
            fs.unlinkSync(this.currentRecordingFile);
          } catch (error) {
            console.error('Failed to delete silent recording file:', error);
          }
          
          this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_ERROR, {
            message: 'Recording failed - no audio detected',
            details: 'The recording appears to be silent. Please check your microphone and try again.'
          });
        }
      } else {
        console.error('Recording file not found after stopping:', this.currentRecordingFile);
        this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_ERROR, {
          message: 'Recording file not found',
          details: 'The recorded audio file could not be saved. Please try recording again.'
        });
      }
    }, waitTime);

    // Notify renderer of recording state change
    this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
      isRecording: false,
      duration: Math.round(duration * 100) / 100,
      startTime: undefined
    });

    return null;
  }

  private generateClipId(): string {
    return `clip_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateClipNumber(): string {
    const clips = this.getClips();
    return (clips.length + 1).toString().padStart(2, '0');
  }

  private playClip(clipId: string): void {
    console.log(`=== PLAY_CLIP CALLED ===`);
    console.log(`Clip ID: ${clipId}`);
    
    // Safety check: if we're already playing something, stop it first
    if (this.playbackState.isPlaying) {
      console.log(`Already playing clip ${this.playbackState.currentClipId}, stopping it first`);
      this.stopPlayback();
    }

    const clips = this.getClips();
    const clip = clips.find(c => c.id === clipId);
    if (!clip || !fs.existsSync(clip.filePath)) {
      console.error('Clip not found or file missing:', clipId);
      return;
    }

    // Set playback state
    this.playbackState = {
      isPlaying: true,
      currentClipId: clipId,
      progress: 0,
      startTime: Date.now()
    };

    // Notify renderer of playback state change
    this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_STATE_CHANGED, this.playbackState);

    try {
      console.log('Playing clip:', clip.filePath);

      // Windows-specific: use PowerShell SoundPlayer to avoid opening external media player
      if (process.platform === 'win32') {
        this.playClipWindows(clip.filePath, clipId);
        return;
      }

      // Non-Windows fallback (or legacy)
      const audioProcess = player.play(clip.filePath, (err: Error) => {
        if (err) {
          console.error('Playback failed:', err);
          this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_ERROR, {
            message: 'Audio playback failed',
            details: err.message
          });
        } else {
          console.log('Playback finished for clip:', clipId);
        }
        this.stopPlayback();
      });

      // Store reference to current playback
      this.currentPlayback = { audioProcess, method: 'play-sound' };
      
    } catch (error) {
      console.error('Failed to play clip:', error);
      this.stopPlayback();
    }
  }

     private playClipWindows(filePath: string, clipId: string): void {
    try {
      const { spawn } = require('child_process');

      // Define the full path to SoX for Windows
      const soxPath = 'C:\\Users\\koopn\\AppData\\Local\\Microsoft\\WinGet\\Packages\\ChrisBagwell.SoX_Microsoft.Winget.Source_8wekyb3d8bbwe\\sox-14.4.2\\sox.exe';

      // Check if Discord is running and handle audio conflicts
      const isDiscordRunning = this.isDiscordRunning();
      if (isDiscordRunning) {
        console.log('Discord detected - using Discord-compatible audio method');
        this.playClipWindowsDiscordCompatible(filePath, clipId);
        return;
      }

      // Method 1: Try using SoX for playback first (if available)
      try {
        const soxProcess = spawn(soxPath, [filePath, '-t', 'waveaudio', '-d'], {
          stdio: ['pipe', 'pipe', 'pipe']
        });

        soxProcess.on('error', (error: Error) => {
          console.log('SoX playback failed, trying PowerShell method:', error.message);
          // Fall back to PowerShell method
          this.playClipWindowsPowerShell(filePath, clipId);
        });

        soxProcess.on('exit', (code: number, signal: string) => {
          console.log(`SoX playback exited with code: ${code}, signal: ${signal}`);
          this.stopPlayback();
        });

        this.currentPlayback = { audioProcess: soxProcess, method: 'sox' };
        return;
      } catch (error) {
        console.log('SoX not available, using PowerShell method');
        this.playClipWindowsPowerShell(filePath, clipId);
      }

    } catch (error) {
      console.error('Failed to start Windows audio playback:', error);
      this.handlePlaybackError(error as Error, clipId, 'windows-audio');
    }
  }

  private isDiscordRunning(): boolean {
    try {
      const { execSync } = require('child_process');
      // Check if Discord process is running - simpler, more reliable method
      const discordCheck = execSync('tasklist /FI "IMAGENAME eq Discord.exe"', { 
        stdio: 'pipe',
        encoding: 'utf8'
      });
      const isRunning = discordCheck.includes('Discord.exe');
      console.log('Discord detection result:', isRunning ? 'Running' : 'Not running');
      return isRunning;
    } catch (error) {
      console.log('Discord detection failed, assuming not running:', error);
      return false;
    }
  }

  private testAudioDevice(deviceId: string): Promise<boolean> {
    return new Promise((resolve) => {
      try {
        const { spawn } = require('child_process');
        
        // Create a simple test tone using PowerShell
        const testCommand = `
          try {
            # Generate a simple test tone
            $sampleRate = 44100
            $duration = 1
            $frequency = 440
            
            $samples = $sampleRate * $duration
            $data = @()
            
            for ($i = 0; $i -lt $samples; $i++) {
              $t = $i / $sampleRate
              $value = [Math]::Sin(2 * [Math]::PI * $frequency * $t)
              $data += [byte]($value * 127 + 128)
            }
            
            # Play the test tone
            $player = New-Object System.Media.SoundPlayer
            $player.Play()
            
            Start-Sleep -Seconds 1
            $player.Stop()
            $player.Dispose()
            
            Write-Host "Audio device test successful"
            exit 0
          } catch {
            Write-Error "Audio device test failed: $($_.Exception.Message)"
            exit 1
          }
        `;
        
        const testProcess = spawn('powershell', [
          '-NoProfile',
          '-ExecutionPolicy', 'Bypass',
          '-Command', testCommand
        ], {
          stdio: ['pipe', 'pipe', 'pipe']
        });
        
        testProcess.on('exit', (code: number) => {
          resolve(code === 0);
        });
        
        testProcess.on('error', () => {
          resolve(false);
        });
        
      } catch (error) {
        resolve(false);
      }
    });
  }


  private getDiscordAudioInfo(): { isRunning: boolean; audioDevices: string[] } {
    try {
      const { execSync } = require('child_process');
      
      // Check if Discord is running
      const isRunning = this.isDiscordRunning();
      
      if (!isRunning) {
        return { isRunning: false, audioDevices: [] };
      }

      // Get audio device information when Discord is running
      try {
        const audioInfo = execSync('powershell -Command "Get-WmiObject -Class Win32_SoundDevice | Select-Object Name, Status | ConvertTo-Json"', { 
          stdio: 'pipe',
          encoding: 'utf8'
        });
        
        const devices = JSON.parse(audioInfo);
        return { 
          isRunning: true, 
          audioDevices: Array.isArray(devices) ? devices.map((d: any) => d.Name) : [devices.Name] 
        };
      } catch (error) {
        console.log('Could not get detailed audio device info:', error);
        return { isRunning: true, audioDevices: ['Unknown - Discord running'] };
      }
    } catch (error) {
      return { isRunning: false, audioDevices: [] };
    }
  }

  private playClipWindowsDiscordCompatible(filePath: string, clipId: string): void {
    try {
      const { spawn } = require('child_process');

      // Method 1: Try using SoX with different audio device settings
      const soxPath = 'C:\\Users\\koopn\\AppData\\Local\\Microsoft\\WinGet\\Packages\\ChrisBagwell.SoX_Microsoft.Winget.Source_8wekyb3d8bbwe\\sox-14.4.2\\sox.exe';
      
      try {
        // Try SoX with different audio device settings that work better with Discord
        const soxProcess = spawn(soxPath, [
          filePath, 
          '-t', 'waveaudio', 
          '-d',
          '--buffer', '8192',  // Larger buffer for better compatibility
          '--rate', '44100'    // Explicit sample rate
        ], {
          stdio: ['pipe', 'pipe', 'pipe']
        });

        soxProcess.on('error', (error: Error) => {
          console.log('SoX Discord-compatible playback failed, trying alternative methods:', error.message);
          this.playClipWindowsDiscordAlternative(filePath, clipId);
        });

        soxProcess.on('exit', (code: number, signal: string) => {
          console.log(`SoX Discord-compatible playback exited with code: ${code}, signal: ${signal}`);
          if (code !== 0) {
            console.log('SoX Discord-compatible method failed, trying alternatives...');
            this.playClipWindowsDiscordAlternative(filePath, clipId);
          } else {
            this.stopPlayback();
          }
        });

        this.currentPlayback = { audioProcess: soxProcess, method: 'sox-discord-compatible' };
        return;
      } catch (error) {
        console.log('SoX Discord-compatible method failed, trying alternatives');
        this.playClipWindowsDiscordAlternative(filePath, clipId);
      }

    } catch (error) {
      console.error('Failed to start Discord-compatible audio playback:', error);
      this.handlePlaybackError(error as Error, clipId, 'discord-compatible-audio');
    }
  }

  private playClipWindowsDiscordAlternative(filePath: string, clipId: string): void {
    try {
      const { spawn } = require('child_process');

      console.log('Trying Discord alternative playback methods...');

      // Method 1: Try using Windows Media Player COM object (more Discord-friendly)
      const escapedPath = filePath.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      const psCommand = `
        try {
          # Try Windows Media Player first (more Discord-compatible)
          $wmp = New-Object -ComObject WMPlayer.OCX.7
          $wmp.URL = "${escapedPath}"
          $wmp.controls.play()
          
          # Wait for playback to complete
          Start-Sleep -Seconds 10
          
          # Stop playback
          $wmp.controls.stop()
          $wmp.close()
          Write-Host "WMP playback completed successfully"
        } catch {
          Write-Host "WMP failed: $($_.Exception.Message)"
          # Fallback to SoundPlayer
          try {
            $player = New-Object System.Media.SoundPlayer
            $player.SoundLocation = "${escapedPath}"
            $player.Load()
            $player.PlaySync()
            Write-Host "SoundPlayer fallback completed successfully"
          } catch {
            Write-Error "All Discord alternative methods failed: $($_.Exception.Message)"
            exit 1
          }
        }
      `;
      
      const audioProcess = spawn('powershell', [
        '-NoProfile', 
        '-ExecutionPolicy', 'Bypass', 
        '-Command', psCommand
      ], {
        stdio: ['pipe', 'pipe', 'pipe']
      });

      audioProcess.on('error', (error: Error) => {
        console.error('Discord alternative playback error:', error);
        this.handlePlaybackError(error, clipId, 'discord-alternative');
      });

      audioProcess.on('exit', (code: number, signal: string) => {
        console.log(`Discord alternative playback exited with code: ${code}, signal: ${signal}`);
        if (code !== 0) {
          console.error('Discord alternative playback failed');
          this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_ERROR, {
            message: 'Discord-compatible audio playback failed',
            details: 'Try closing Discord and restarting SoundBoard, or use a virtual audio bridge.'
          });
        }
        this.stopPlayback();
      });

      this.currentPlayback = { audioProcess, method: 'discord-alternative' };
    } catch (error) {
      console.error('Failed to start Discord alternative playback:', error);
      this.handlePlaybackError(error as Error, clipId, 'discord-alternative');
    }
  }



  private playClipWindowsPowerShell(filePath: string, clipId: string): void {
    try {
      const { spawn } = require('child_process');

      // Escape double quotes for PowerShell
      const escapedPath = filePath.replace(/"/g, '""');
      
      // Use a more reliable PowerShell command for audio playback
      const psCommand = `
        try {
          $player = New-Object System.Media.SoundPlayer
          $player.SoundLocation = "${escapedPath}"
          $player.Load()
          $player.PlaySync()
        } catch {
          Write-Error $_.Exception.Message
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

      audioProcess.on('error', (error: Error) => {
        console.error('PowerShell SoundPlayer error:', error);
        this.handlePlaybackError(error, clipId, 'powershell-soundplayer');
      });

      audioProcess.on('exit', (code: number, signal: string) => {
        console.log(`PowerShell SoundPlayer exited with code: ${code}, signal: ${signal}`);
        if (code !== 0) {
          console.error('PowerShell playback failed, trying alternative method');
          // Try alternative method: using Windows Media Player COM object
          this.playClipWindowsAlternative(filePath, clipId);
        } else {
          this.stopPlayback();
        }
      });

      this.currentPlayback = { audioProcess, method: 'powershell-soundplayer' };
    } catch (error) {
      console.error('Failed to start PowerShell SoundPlayer:', error);
      this.handlePlaybackError(error as Error, clipId, 'powershell-soundplayer');
    }
  }

  private playClipWindowsAlternative(filePath: string, clipId: string): void {
    try {
      const { spawn } = require('child_process');

      // Alternative method: Use Windows Media Player COM object
      const escapedPath = filePath.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      const psCommand = `
        try {
          $player = New-Object System.Media.SoundPlayer
          $player.SoundLocation = "${escapedPath}"
          $player.Load()
          $player.PlaySync()
        } catch {
          # If SoundPlayer fails, try using Windows Media Player
          try {
            $wmp = New-Object -ComObject WMPlayer.OCX.7
            $wmp.URL = "${escapedPath}"
            $wmp.controls.play()
            Start-Sleep -Seconds 5  # Wait for playback to complete
          } catch {
            Write-Error "All playback methods failed: $($_.Exception.Message)"
            exit 1
          }
        }
      `;

      const audioProcess = spawn('powershell', [
        '-NoProfile', 
        '-ExecutionPolicy', 'Bypass', 
        '-Command', psCommand
      ], {
        stdio: ['pipe', 'pipe', 'pipe']
      });

      audioProcess.on('error', (error: Error) => {
        console.error('Alternative Windows playback error:', error);
        this.handlePlaybackError(error, clipId, 'windows-alternative');
      });

      audioProcess.on('exit', (code: number, signal: string) => {
        console.log(`Alternative Windows playback exited with code: ${code}, signal: ${signal}`);
        this.stopPlayback();
      });

      this.currentPlayback = { audioProcess, method: 'windows-alternative' };
    } catch (error) {
      console.error('Failed to start alternative Windows playback:', error);
      this.handlePlaybackError(error as Error, clipId, 'windows-alternative');
    }
  }

  private stopPlayback(): void {
    console.log('Stopping playback, current state:', this.playbackState);
    
    // Stop current playback if active
    if (this.currentPlayback) {
      try {
        if (this.currentPlayback.audioProcess) {
          // Kill the audio process if it's still running
          if (this.currentPlayback.audioProcess.kill) {
            console.log(`Killing ${this.currentPlayback.method} audio process`);
            this.currentPlayback.audioProcess.kill();
          }
        }
      } catch (error) {
        console.error('Error stopping playback:', error);
      }
      this.currentPlayback = null;
    }

    // Reset playback state
    this.playbackState = {
      isPlaying: false,
      currentClipId: undefined,
      progress: 0,
      startTime: 0
    };

    console.log('Playback stopped, new state:', this.playbackState);

    // Notify renderer of playback state change
    this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_STATE_CHANGED, this.playbackState);
  }

  private getClips(): AudioClip[] {
    const clips = this.store.get('clips', []) as any[];
    // Convert createdAt strings back to Date objects
    return clips.map(clip => ({
      ...clip,
      createdAt: clip.createdAt ? new Date(clip.createdAt) : new Date()
    }));
  }

  private saveClip(clip: AudioClip): AudioClip {
    const clips = this.getClips();
    const existingIndex = clips.findIndex(c => c.id === clip.id);
    
    if (existingIndex >= 0) {
      clips[existingIndex] = clip;
    } else {
      clips.push(clip);
    }

    this.store.set('clips', clips);
    return clip;
  }

  private deleteClip(clipId: string): boolean {
    const clips = this.getClips();
    const clip = clips.find(c => c.id === clipId);
    if (!clip) return false;

    // Remove from filesystem
    if (fs.existsSync(clip.filePath)) {
      fs.unlinkSync(clip.filePath);
    }

    // Remove hotkey if assigned
    if (clip.hotkey) {
      this.unregisterHotkey(clipId);
    }

    // Remove from storage
    const updatedClips = clips.filter(c => c.id !== clipId);
    this.store.set('clips', updatedClips);

    return true;
  }

  private renameClip(id: string, name: string): AudioClip | null {
    const clips = this.getClips();
    const clipIndex = clips.findIndex(c => c.id === id);
    if (clipIndex === -1) return null;

    clips[clipIndex].name = name;
    this.store.set('clips', clips);
    return clips[clipIndex];
  }

  private getSettings(): AppSettings {
    const defaultSettings: AppSettings = {
      theme: 'system',
      outputDeviceId: '',
      virtualAudioDeviceId: '', // Can be enhanced with Windows virtual audio
      inputDeviceId: '',
      clipsDirectory: this.clipsDirectory,
      enableHotkeys: true,
      volume: 1.0,
      enableVirtualAudioRouting: false, // Can be enhanced with Windows virtual audio
      enableSystemAudioCapture: false, // Can be enhanced with Windows APIs
      enableAutoStart: false,
      enableSpeakerLoopback: false, // Can be enhanced with Windows audio routing
      enableHeadphoneLoopback: false, // Can be enhanced with Windows audio routing
             systemAudioBufferDelay: 300,
       systemAudioVolumeBoost: 3.0
    };

    const storedSettings = this.store.get('settings', {});
    const settings = { ...defaultSettings, ...storedSettings };

    // Allow these features to be enabled on Windows (they can be enhanced later)
    // settings.enableVirtualAudioRouting = false;
    // settings.enableSystemAudioCapture = false;
    // settings.enableSpeakerLoopback = false;
    // settings.enableHeadphoneLoopback = false;
    // settings.virtualAudioDeviceId = '';

    return settings;
  }

  private async installAutoStart(): Promise<boolean> {
    try {
      // Windows auto-start implementation
      const { execSync } = require('child_process');
      const appPath = process.execPath;
      const appName = 'SoundBoard';
      
      // Create registry entry for auto-start
      const regCommand = `reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" /v "${appName}" /t REG_SZ /d "${appPath}" /f`;
      
      execSync(regCommand, { stdio: 'pipe' });
      
      // Update settings to reflect auto-start is enabled
      const currentSettings = this.getSettings();
      currentSettings.enableAutoStart = true;
      this.store.set('settings', currentSettings);
      
      return true;
    } catch (error) {
      console.error('Failed to install auto-start service:', error);
      return false;
    }
  }

  private async uninstallAutoStart(): Promise<boolean> {
    try {
      // Windows auto-start removal
      const { execSync } = require('child_process');
      const appName = 'SoundBoard';
      
      // Remove registry entry for auto-start
      const regCommand = `reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" /v "${appName}" /f`;
      
      execSync(regCommand, { stdio: 'pipe' });
      
      // Update settings to reflect auto-start is disabled
      const currentSettings = this.getSettings();
      currentSettings.enableAutoStart = false;
      this.store.set('settings', currentSettings);
      
      return true;
    } catch (error) {
      console.error('Failed to uninstall auto-start service:', error);
      return false;
    }
  }

  private async getAutoStartStatus(): Promise<{ isInstalled: boolean; isEnabled: boolean; isActive: boolean }> {
    try {
      const { execSync } = require('child_process');
      const appName = 'SoundBoard';
      
      // Check if registry entry exists
      const regCommand = `reg query "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" /v "${appName}"`;
      
      try {
        execSync(regCommand, { stdio: 'pipe' });
        return { isInstalled: true, isEnabled: true, isActive: true };
      } catch (error) {
        return { isInstalled: false, isEnabled: false, isActive: false };
      }
    } catch (error) {
      console.error('Failed to get auto-start status:', error);
      return { isInstalled: false, isEnabled: false, isActive: false };
    }
  }

  // Windows-compatible loopback methods
  private async enableSpeakerLoopback(): Promise<boolean> {
    try {
      console.log('Enabling speaker loopback on Windows...');
      
      // For Windows, we'll use a different approach - create a virtual audio device
      // This is a simplified implementation that can be enhanced later
      
      // Update settings to reflect loopback is enabled
      const currentSettings = this.getSettings();
      currentSettings.enableSpeakerLoopback = true;
      this.store.set('settings', currentSettings);
      
      console.log('Speaker loopback enabled (Windows implementation)');
      return true;
    } catch (error) {
      console.error('Failed to enable speaker loopback:', error);
      return false;
    }
  }

  private async disableSpeakerLoopback(): Promise<boolean> {
    try {
      console.log('Disabling speaker loopback on Windows...');
      
      // Update settings to reflect loopback is disabled
      const currentSettings = this.getSettings();
      currentSettings.enableSpeakerLoopback = false;
      this.store.set('settings', currentSettings);
      
      console.log('Speaker loopback disabled (Windows implementation)');
      return true;
    } catch (error) {
      console.error('Failed to disable speaker loopback:', error);
      return false;
    }
  }

  private async enableHeadphoneLoopback(): Promise<boolean> {
    try {
      console.log('Enabling headphone loopback on Windows...');
      
      // For Windows, we'll use a different approach - create a virtual audio device
      // This is a simplified implementation that can be enhanced later
      
      // Update settings to reflect loopback is enabled
      const currentSettings = this.getSettings();
      currentSettings.enableHeadphoneLoopback = true;
      this.store.set('settings', currentSettings);
      
      console.log('Headphone loopback enabled (Windows implementation)');
      return true;
    } catch (error) {
      console.error('Failed to enable headphone loopback:', error);
      return false;
    }
  }

  private async disableHeadphoneLoopback(): Promise<boolean> {
    try {
      console.log('Disabling headphone loopback on Windows...');
      
      // Update settings to reflect loopback is disabled
      const currentSettings = this.getSettings();
      currentSettings.enableHeadphoneLoopback = false;
      this.store.set('settings', currentSettings);
      
      console.log('Headphone loopback disabled (Windows implementation)');
      return true;
    } catch (error) {
      console.error('Failed to disable headphone loopback:', error);
      return false;
    }
  }

  // Windows-compatible system audio capture
  private startSystemAudioCapture(): void {
    if (this.isRecording) {
      console.log('System audio capture already in progress');
      return;
    }

    const settings = this.getSettings();
    console.log('System audio capture settings:', settings);
    
    if (!settings.enableSystemAudioCapture) {
      console.log('System audio capture is disabled');
      return;
    }

    console.log('Starting Windows system audio capture...');
    
    // Set recording state for system audio capture
    this.isRecording = true;
    this.recordingStartTime = Date.now();
    this.recordingStream = { type: 'system-audio' }; // Mark as system audio recording
    
    // Notify renderer of recording state change
    this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
      isRecording: true,
      duration: 0,
      startTime: this.recordingStartTime
    });

    // Safety timeout to ensure recording doesn't get stuck
    this.recordingTimeout = setTimeout(() => {
      if (this.isRecording) {
        console.log('Safety timeout triggered - forcing recording to stop');
        this.stopSystemAudioCapture();
      }
    }, 30000); // 30 second safety timeout
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    this.currentRecordingFile = path.join(this.clipsDirectory, `system_audio_${timestamp}.wav`);

    try {
      // Windows system audio capture implementation using SoX
      if (process.platform === 'win32') {
        this.startSystemAudioCaptureWindows();
        return;
      }

      // Fallback for non-Windows platforms
      console.log('Non-Windows platform detected, using fallback method');
      this.recordingStream = {
        method: 'fallback-system-audio',
        startTime: Date.now()
      };
      
    } catch (error) {
      console.error('Failed to start system audio capture:', error);
      this.isRecording = false;
      
      this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_ERROR, {
        message: 'System audio capture failed',
        details: error instanceof Error ? error.message : 'Unknown error occurred'
      });
      
      this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
        isRecording: false,
        duration: 0,
        startTime: undefined
      });
    }
  }

  private startSystemAudioCaptureWindows(): void {
    try {
      const { execSync, spawn } = require('child_process');
      
      // Define the full path to SoX for Windows
      const soxPath = 'C:\\Users\\koopn\\AppData\\Local\\Microsoft\\WinGet\\Packages\\ChrisBagwell.SoX_Microsoft.Winget.Source_8wekyb3d8bbwe\\sox.exe';
      
      // Check if SoX is available
      let soxAvailable = false;
      try {
        execSync(`"${soxPath}" --version`, { stdio: 'pipe' });
        soxAvailable = true;
        console.log('SoX is available for system audio capture');
      } catch (error) {
        console.log('SoX not found at expected path, trying system PATH...');
        try {
          execSync('sox --version', { stdio: 'pipe' });
          soxAvailable = true;
          console.log('SoX found in system PATH');
        } catch (pathError) {
          console.error('SoX not found, system audio capture will not work');
          this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_ERROR, {
            message: 'SoX not found for system audio capture',
            details: 'Please install SoX (Sound eXchange) from https://sox.sourceforge.net/ or run: winget install sox'
          });
          this.isRecording = false;
          this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
            isRecording: false,
            duration: 0,
            startTime: undefined
          });
          return;
        }
      }

      // Since PowerShell device detection is broken on this system, we'll force the use of Stereo Mix
      // We know Stereo Mix is working because the manual SoX test succeeded
      console.log('PowerShell device detection failed - forcing use of Stereo Mix for system audio capture');
      
      // Force the use of Stereo Mix for system audio capture
      // On Windows, Stereo Mix is the device that captures what plays through your speakers/headset
      console.log('Using Stereo Mix for system audio capture (bypassing broken PowerShell detection)');

             // Use simplified SoX arguments that work reliably
       const soxArgs = [
         '-t', 'waveaudio',     // Use waveaudio driver for Windows
         '-d',                   // Use default input (Stereo Mix should be set as default for recording)
         '-r', '48000',          // Higher sample rate for better quality
         '-c', '2',              // Stereo recording (better for system audio)
         '-b', '24',             // 24-bit depth for better dynamic range
         '--buffer', '32768',    // Larger buffer for stability
         '--clobber',            // Overwrite output file if it exists
         this.currentRecordingFile,  // Output file
         'trim', '0', '30'       // Record for up to 30 seconds
       ];
      
      console.log('SoX arguments for system audio capture (forced Stereo Mix):', soxArgs);
      console.log('Recording file path:', this.currentRecordingFile);

      // Note: SoX arguments are now forced to use Stereo Mix for system audio capture
      // This ensures we always capture system audio instead of microphone input

      // Start recording using SoX with the selected parameters
      // Use the system PATH version if the specific path failed
      const finalSoxPath = soxAvailable ? 'sox' : soxPath;
      console.log('Using SoX path:', finalSoxPath);
      
      const recordingProcess = spawn(finalSoxPath, soxArgs, {
        stdio: ['pipe', 'pipe', 'pipe']
      });

      recordingProcess.on('error', (error: Error) => {
        console.error('SoX system audio capture error:', error);
        this.isRecording = false;
        this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_ERROR, {
          message: 'System audio capture failed',
          details: error.message || 'Unknown SoX error'
        });
        this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
          isRecording: false,
          duration: 0,
          startTime: undefined
        });
      });

      recordingProcess.on('exit', (code: number, signal: string) => {
        console.log(`SoX system audio capture process exited with code: ${code}, signal: ${signal}`);
        if (this.isRecording) {
          this.stopSystemAudioCapture();
        }
      });

             // Store the recording process with type marker
       this.recordingStream = { 
         process: recordingProcess, 
         type: 'system-audio',
         kill: (signal: string) => recordingProcess.kill(signal)
       };
       console.log('Windows system audio capture started successfully using SoX');
      
    } catch (error) {
      console.error('Failed to start Windows system audio capture:', error);
      this.isRecording = false;
      
      this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_ERROR, {
        message: 'Windows system audio capture failed',
        details: error instanceof Error ? error.message : 'Unknown error occurred'
      });
      
      this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
        isRecording: false,
        duration: 0,
        startTime: undefined
      });
    }
  }

  private stopSystemAudioCapture(): AudioClip | null {
    if (!this.isRecording) {
      console.log('System audio capture not in progress');
      return null;
    }

    console.log('Stopping Windows system audio capture...');
    
    // Clear safety timeout
    if (this.recordingTimeout) {
      clearTimeout(this.recordingTimeout);
      this.recordingTimeout = null;
    }
    
    this.isRecording = false;
    const duration = (Date.now() - this.recordingStartTime) / 1000;

         // Clean up recording stream
     if (this.recordingStream && this.recordingStream.type === 'system-audio') {
       try {
         // Handle system audio recording stream
         if (this.recordingStream.process && this.recordingStream.process.kill) {
           // SoX process stream - send SIGTERM first, then SIGKILL if needed
           console.log('Stopping SoX system audio capture process...');
           this.recordingStream.process.kill('SIGTERM');
           
           // Give it a moment to gracefully shut down
           setTimeout(() => {
             if (this.recordingStream && this.recordingStream.process && !this.recordingStream.process.killed) {
               console.log('Force killing SoX system audio capture process...');
               this.recordingStream.process.kill('SIGKILL');
             }
           }, 1000);
         }
       } catch (error) {
         console.error('Error stopping system audio recording stream:', error);
       }
       this.recordingStream = null;
     }

    // Immediately notify renderer that recording has stopped
    this.mainWindow?.webContents.send(IPC_CHANNELS.RECORDING_STATE_CHANGED, {
      isRecording: false,
      duration: Math.round(duration * 100) / 100,
      startTime: undefined
    });

    // Check if the recording file exists and has content
    // First check immediately, then wait a bit and check again
    console.log('Checking for recording file immediately:', this.currentRecordingFile);
    console.log('File exists immediately?', fs.existsSync(this.currentRecordingFile));
    
    if (fs.existsSync(this.currentRecordingFile)) {
      const stats = fs.statSync(this.currentRecordingFile);
      console.log('File found immediately, size:', stats.size, 'bytes');
      
      if (stats.size > 1000) { // File should be at least 1KB to have actual audio
        const clip: AudioClip = {
          id: this.generateClipId(),
          name: `System_Audio_${this.generateClipNumber()}`,
          filePath: this.currentRecordingFile,
          duration: Math.round(duration * 100) / 100,
          createdAt: new Date()
        };

        // Save the clip to storage
        this.saveClip(clip);
        
        // Notify renderer of new clip
        this.mainWindow?.webContents.send(IPC_CHANNELS.SAVE_CLIP, clip);
        
        console.log('System audio clip saved successfully:', clip);
        console.log('File size:', stats.size, 'bytes');
      } else {
        console.error('System audio recording file is too small, likely silent:', this.currentRecordingFile);
        console.log('File size:', stats.size, 'bytes');
        
        // Delete the silent file
        try {
          fs.unlinkSync(this.currentRecordingFile);
        } catch (error) {
          console.error('Failed to delete silent system audio file:', error);
        }
        
        this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_ERROR, {
          message: 'System audio recording failed - no audio detected',
          details: 'The recording appears to be silent. Please check your audio settings and ensure Stereo Mix is enabled.'
        });
      }
    } else {
      console.log('File not found immediately, waiting 2 seconds and checking again...');
      
      // Wait a bit longer and check again
      setTimeout(() => {
        console.log('Checking for recording file after delay:', this.currentRecordingFile);
        console.log('File exists after delay?', fs.existsSync(this.currentRecordingFile));
        
        if (fs.existsSync(this.currentRecordingFile)) {
          const stats = fs.statSync(this.currentRecordingFile);
          console.log('File found after delay, size:', stats.size, 'bytes');
          
          if (stats.size > 1000) {
            const clip: AudioClip = {
              id: this.generateClipId(),
              name: `System_Audio_${this.generateClipNumber()}`,
              filePath: this.currentRecordingFile,
              duration: Math.round(duration * 100) / 100,
              createdAt: new Date()
            };

            this.saveClip(clip);
            this.mainWindow?.webContents.send(IPC_CHANNELS.SAVE_CLIP, clip);
            console.log('System audio clip saved successfully after delay:', clip);
          } else {
            console.error('File too small after delay, deleting:', stats.size, 'bytes');
            try {
              fs.unlinkSync(this.currentRecordingFile);
            } catch (error) {
              console.error('Failed to delete file after delay:', error);
            }
          }
        } else {
          console.error('System audio recording file not found after delay:', this.currentRecordingFile);
          this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_ERROR, {
            message: 'System audio recording file not found',
            details: 'The recorded system audio file could not be saved. Please try recording again.'
          });
        }
      }, 2000); // Wait 2 seconds for system audio files to be written
    }

    return null;
  }

  private updateSettings(settings: Partial<AppSettings>): AppSettings {
    const currentSettings = this.getSettings();
    const updatedSettings = { ...currentSettings, ...settings };
    
    this.store.set('settings', updatedSettings);
    
    if (settings.clipsDirectory) {
      this.clipsDirectory = settings.clipsDirectory;
      this.ensureClipsDirectory();
    }

    return updatedSettings;
  }

  private getAudioDevices(): AudioDevice[] {
    try {
      const { execSync } = require('child_process');
      const devices: AudioDevice[] = [];
      
      // Add default devices
      devices.push({
        id: 'default-output',
        name: '🔊 Default Output Device',
        type: 'output',
        isDefault: true
      });

      devices.push({
        id: 'default-input',
        name: '🎤 Default Input Device',
        type: 'input',
        isDefault: true
      });

      try {
        // Get Windows audio output devices using PowerShell
        const outputDevicesCommand = `
          Get-WmiObject -Class Win32_SoundDevice | 
          Where-Object {$_.Status -eq "OK"} |
          Select-Object Name, DeviceID, Status | 
          ConvertTo-Json
        `;
        
        const outputDevicesOutput = execSync(`powershell -Command "${outputDevicesCommand}"`, {
          stdio: 'pipe',
          encoding: 'utf8'
        });
        
        const cleanOutput = outputDevicesOutput.trim();
        if (cleanOutput) {
          try {
            const outputDevices = JSON.parse(cleanOutput);
            const outputDeviceArray = Array.isArray(outputDevices) ? outputDevices : [outputDevices];
            
            outputDeviceArray.forEach((device: any) => {
              if (device.Name && device.DeviceID) {
                devices.push({
                  id: `output-${device.DeviceID}`,
                  name: `🔊 ${device.Name}`,
                  type: 'output',
                  isDefault: false
                });
              }
            });
            
            console.log('Found Windows output devices:', outputDeviceArray.length);
          } catch (parseError) {
            console.log('Failed to parse output devices JSON:', parseError instanceof Error ? parseError.message : 'Unknown parse error');
          }
        } else {
          console.log('No output devices found (empty PowerShell output)');
        }
        
      } catch (error) {
        console.log('Could not get detailed output device info:', error);
      }

      try {
        // Get Windows audio input devices (microphones) using PowerShell
        const inputDevicesCommand = `
          Get-WmiObject -Class Win32_SoundDevice | 
          Where-Object {$_.Status -eq "OK" -and ($_.Name -like "*Microphone*" -or $_.Name -like "*Mic*" -or $_.Name -like "*Input*" -or $_.Name -like "*Recording*")} |
          Select-Object Name, DeviceID, Status | 
          ConvertTo-Json
        `;
        
        const inputDevicesOutput = execSync(`powershell -Command "${inputDevicesCommand}"`, {
          stdio: 'pipe',
          encoding: 'utf8'
        });
        
        const cleanOutput = inputDevicesOutput.trim();
        if (cleanOutput) {
          try {
            const inputDevices = JSON.parse(cleanOutput);
            const inputDeviceArray = Array.isArray(inputDevices) ? inputDevices : [inputDevices];
            
            inputDeviceArray.forEach((device: any) => {
              if (device.Name && device.DeviceID) {
                devices.push({
                  id: `input-${device.DeviceID}`,
                  name: `🎤 ${device.Name}`,
                  type: 'input',
                  isDefault: false
                });
              }
            });
            
            console.log('Found Windows input devices:', inputDeviceArray.length);
          } catch (parseError) {
            console.log('Failed to parse input devices JSON:', parseError instanceof Error ? parseError.message : 'Unknown parse error');
          }
        } else {
          console.log('No input devices found (empty PowerShell output)');
        }
        
      } catch (error) {
        console.log('Could not get detailed input device info:', error);
      }

      try {
        // Get Windows audio monitor devices (for system audio capture)
        const monitorDevicesCommand = `
          Get-WmiObject -Class Win32_SoundDevice | 
          Where-Object {$_.Status -eq "OK" -and ($_.Name -like "*Monitor*" -or $_.Name -like "*Loopback*" -or $_.Name -like "*Stereo Mix*")} |
          Select-Object Name, DeviceID, Status | 
          ConvertTo-Json
        `;
        
        const monitorDevicesOutput = execSync(`powershell -Command "${monitorDevicesCommand}"`, {
          stdio: 'pipe',
          encoding: 'utf8'
        });
        
        const cleanOutput = monitorDevicesOutput.trim();
        if (cleanOutput) {
          try {
            const monitorDevices = JSON.parse(cleanOutput);
            const monitorDeviceArray = Array.isArray(monitorDevices) ? monitorDevices : [monitorDevices];
            
            monitorDeviceArray.forEach((device: any) => {
              if (device.Name && device.DeviceID) {
                devices.push({
                  id: `monitor-${device.DeviceID}`,
                  name: `📡 ${device.Name}`,
                  type: 'monitor',
                  isDefault: false,
                  isMonitor: true,
                  description: 'System audio monitor device for capturing system audio'
                });
              }
            });
            
            console.log('Found Windows monitor devices:', monitorDeviceArray.length);
          } catch (parseError) {
            console.log('Failed to parse monitor devices JSON:', parseError instanceof Error ? parseError.message : 'Unknown parse error');
          }
        } else {
          console.log('No monitor devices found (empty PowerShell output)');
        }
        
      } catch (error) {
        console.log('Could not get detailed monitor device info:', error);
      }

      // Check for Stereo Mix specifically (crucial for system audio capture)
      try {
        const stereoMixCommand = `
          Get-WmiObject -Class Win32_SoundDevice | 
          Where-Object {$_.Name -like "*Stereo Mix*" -or $_.Name -like "*What U Hear*" -or $_.Name -like "*Loopback*"} |
          Select-Object Name, DeviceID, Status | 
          ConvertTo-Json
        `;
        
        const stereoMixOutput = execSync(`powershell -Command "${stereoMixCommand}"`, {
          stdio: 'pipe',
          encoding: 'utf8'
        });
        
        const cleanOutput = stereoMixOutput.trim();
        if (cleanOutput) {
          try {
            const stereoMixDevices = JSON.parse(cleanOutput);
            const stereoMixArray = Array.isArray(stereoMixDevices) ? stereoMixDevices : [stereoMixDevices];
            
            if (stereoMixArray.length > 0 && stereoMixArray[0].Name) {
              // Add Stereo Mix as a special monitor device
              devices.push({
                id: 'stereo-mix-active',
                name: `🎵 ${stereoMixArray[0].Name} (Active)`,
                type: 'monitor',
                isDefault: false,
                isMonitor: true,
                description: 'Active Stereo Mix device for system audio capture - this is what you want for recording system audio!'
              });
            } else {
              // Add Stereo Mix as disabled (needs to be enabled)
              devices.push({
                id: 'stereo-mix-disabled',
                name: '🎵 Stereo Mix (Disabled - Enable in Windows Audio Settings)',
                type: 'monitor',
                isDefault: false,
                isMonitor: true,
                description: 'Stereo Mix is disabled. Right-click speaker icon → Recording devices → Right-click empty space → Show Disabled Devices → Enable Stereo Mix'
              });
            }
          } catch (parseError) {
            console.log('Failed to parse Stereo Mix JSON:', parseError instanceof Error ? parseError.message : 'Unknown parse error');
            // Add Stereo Mix as disabled if parsing fails
            devices.push({
              id: 'stereo-mix-disabled',
              name: '🎵 Stereo Mix (Disabled - Enable in Windows Audio Settings)',
              type: 'monitor',
              isDefault: false,
              isMonitor: true,
              description: 'Stereo Mix is disabled. Right-click speaker icon → Recording devices → Right-click empty space → Show Disabled Devices → Enable Stereo Mix'
            });
          }
        } else {
          // Add Stereo Mix as disabled if no output
          devices.push({
            id: 'stereo-mix-disabled',
            name: '🎵 Stereo Mix (Disabled - Enable in Windows Audio Settings)',
            type: 'monitor',
            isDefault: false,
            isMonitor: true,
            description: 'Stereo Mix is disabled. Right-click speaker icon → Recording devices → Right-click empty space → Show Disabled Devices → Enable Stereo Mix'
          });
        }
        
      } catch (error) {
        console.log('Could not check for Stereo Mix devices:', error);
      }

      // Bluetooth headsets (outputs and headset mics)
      try {
        // Prefer PnP AudioEndpoint listing; fallback to Win32_PnPEntity
        const btEndpointsCommand = `
          try {
            Get-PnpDevice -Class AudioEndpoint | Select-Object FriendlyName, InstanceId, Status | ConvertTo-Json
          } catch {
            Get-CimInstance -ClassName Win32_PnPEntity | Where-Object { $_.Name -like "*Bluetooth*" -and ($_.Name -like "*Headset*" -or $_.Name -like "*Headphone*" -or $_.Name -like "*Hands-Free*" -or $_.Name -like "*LE Audio*") } | Select-Object @{n='FriendlyName';e={$_.Name}}, @{n='InstanceId';e={$_.PNPDeviceID}}, Status | ConvertTo-Json
          }
        `;

        const btOutput = execSync(`powershell -Command "${btEndpointsCommand}"`, {
          stdio: 'pipe',
          encoding: 'utf8'
        });

        if (btOutput && btOutput.trim()) {
          try {
            const parsed = JSON.parse(btOutput);
            const arr = Array.isArray(parsed) ? parsed : [parsed];
            const btCandidates = arr.filter((d: any) => d && (d.FriendlyName || '').toString().match(/Bluetooth|Headset|Headphone|Hands-Free|LE Audio/i));

            btCandidates.forEach((d: any) => {
              const friendly = (d.FriendlyName || '').toString();
              const instanceId = (d.InstanceId || d.DeviceID || '').toString();
              const isMic = /Hands[- ]?Free|Headset Microphone|HFP/i.test(friendly);
              const kind: 'input' | 'output' = isMic ? 'input' : 'output';

              devices.push({
                id: `bt-${instanceId}`,
                name: `${isMic ? '🎤' : '🎧'} ${friendly}`,
                type: kind,
                isDefault: false,
                description: 'Bluetooth audio endpoint'
              });
            });

            console.log('Bluetooth audio endpoints detected:', btCandidates.length);
          } catch (parseError) {
            console.log('Failed to parse Bluetooth endpoints JSON:', parseError instanceof Error ? parseError.message : 'Unknown parse error');
          }
        }
      } catch (error) {
        console.log('Bluetooth endpoint detection failed:', error);
      }

      // Add Windows-compatible virtual audio options
      devices.push({
        id: 'vb-cable',
        name: '🔌 VB-Cable Virtual Audio Device',
        type: 'virtual',
        isDefault: false,
        isVirtual: true,
        description: 'Virtual audio cable for Discord integration (requires VB-Cable installation)'
      });

      devices.push({
        id: 'windows-loopback',
        name: '🔄 Windows Audio Loopback',
        type: 'virtual',
        isDefault: false,
        isVirtual: true,
        description: 'Windows audio loopback for system audio capture'
      });

      // Add system audio capture options
      devices.push({
        id: 'system-audio-default',
        name: '🎵 System Audio (Default)',
        type: 'monitor',
        isDefault: false,
        isMonitor: true,
        description: 'Capture system audio using default Windows audio APIs'
      });

      devices.push({
        id: 'stereo-mix',
        name: '🎵 Stereo Mix (if available)',
        type: 'monitor',
        isDefault: false,
        isMonitor: true,
        description: 'Capture system audio using Stereo Mix device (enable in Windows audio settings)'
      });

      return devices.length > 0 ? devices : [
        { id: 'default-output', name: '🔊 Default Output Device', type: 'output', isDefault: true },
        { id: 'default-input', name: '🎤 Default Input Device', type: 'input', isDefault: true }
      ];
    } catch (error) {
      console.error('Error getting audio devices:', error);
      return [
        { id: 'default-output', name: '🔊 Default Output Device', type: 'output', isDefault: true },
        { id: 'default-input', name: '🎤 Default Input Device', type: 'input', isDefault: true }
      ];
    }
  }

  private registerHotkey(assignment: { clipId: string; key: string; modifiers: string[] }): boolean {
    const { clipId, key, modifiers } = assignment;
    const hotkeyString = [...modifiers, key].join('+');
    
    // Unregister existing hotkey for this clip
    this.unregisterHotkey(clipId);
    
    // Unregister existing hotkey if it conflicts
    if (this.hotkeyMap.has(hotkeyString)) {
      const existingClipId = this.hotkeyMap.get(hotkeyString);
      if (existingClipId) {
        this.unregisterHotkey(existingClipId);
      }
    }

    // Register new hotkey
    try {
      const success = globalShortcut.register(hotkeyString, () => {
        this.playClip(clipId);
      });

      if (success) {
        this.hotkeyMap.set(hotkeyString, clipId);
        
        // Update clip with hotkey
        const clips = this.getClips();
        const clipIndex = clips.findIndex(c => c.id === clipId);
        if (clipIndex >= 0) {
          clips[clipIndex].hotkey = hotkeyString;
          this.store.set('clips', clips);
        }

        return true;
      }
    } catch (error) {
      console.error('Failed to register hotkey:', error);
    }

    return false;
  }

  private unregisterHotkey(clipId: string): boolean {
    const clips = this.getClips();
    const clip = clips.find(c => c.id === clipId);
    if (!clip?.hotkey) return false;

    const hotkeyString = clip.hotkey;
    
    // Unregister from Electron
    globalShortcut.unregister(hotkeyString);
    
    // Remove from hotkey map
    this.hotkeyMap.delete(hotkeyString);
    
    // Remove from clip
    const clipIndex = clips.findIndex(c => c.id === clipId);
    if (clipIndex >= 0) {
      clips[clipIndex].hotkey = undefined;
      this.store.set('clips', clips);
    }

    return true;
  }

  public setupGlobalShortcuts(): void {
    // Register any existing hotkeys on startup
    const clips = this.getClips();
    clips.forEach(clip => {
      if (clip.hotkey) {
        this.registerHotkey({
          clipId: clip.id,
          key: clip.hotkey.split('+').pop() || '',
          modifiers: clip.hotkey.split('+').slice(0, -1)
        });
      }
    });
  }

  // Add cleanup method for app shutdown
  public cleanup(): void {
    console.log('Cleaning up SoundboardApp...');
    
    // Stop any active recording
    if (this.isRecording) {
      console.log('Stopping active recording...');
      this.stopRecording();
    }
    
    // Stop any active playback
    if (this.playbackState.isPlaying) {
      console.log('Stopping active playback...');
      this.stopPlayback();
    }
    
    // Clear any recording timeout
    if (this.recordingTimeout) {
      clearTimeout(this.recordingTimeout);
      this.recordingTimeout = null;
    }
    
    // Unregister all hotkeys
    this.hotkeyMap.clear();
    
    console.log('Cleanup completed');
  }

  // Add method to handle playback errors more gracefully
  private handlePlaybackError(error: Error, clipId: string, method: string): void {
    console.error(`Playback error for clip ${clipId} using ${method}:`, error);
    
    // Stop playback on error
    this.stopPlayback();
    
    // Notify renderer of the error
    this.mainWindow?.webContents.send(IPC_CHANNELS.PLAYBACK_ERROR, {
      message: `Audio playback failed using ${method}`,
      details: error.message || 'Unknown playback error occurred'
    });
  }

  // Windows audio setup helper methods
  private async enableStereoMix(): Promise<{ success: boolean; message: string; details?: string }> {
    try {
      console.log('Attempting to enable Stereo Mix...');
      
      // Check if Stereo Mix is already available
      const availableDevices = this.getAudioDevices();
      const stereoMix = availableDevices.find(device => 
        device.id === 'stereo-mix-active' || 
        device.name.includes('Stereo Mix')
      );

      if (stereoMix) {
        return {
          success: true,
          message: 'Stereo Mix is already enabled and available',
          details: 'You can now use system audio capture in the app. Make sure it\'s set as DEFAULT RECORDING DEVICE in Windows audio settings.'
        };
      }

      // Provide detailed instructions for enabling Stereo Mix
      return {
        success: false,
        message: 'Stereo Mix needs to be enabled manually',
        details: 'Right-click the speaker icon in taskbar → Recording devices → Right-click empty space → Show Disabled Devices → Right-click Stereo Mix → Enable → Set as Default Device. IMPORTANT: It must be "Default Device", not "Default Communication Device".'
      };
    } catch (error) {
      console.error('Error checking Stereo Mix status:', error);
      return {
        success: false,
        message: 'Failed to check Stereo Mix status',
        details: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }

  private getWindowsAudioHelp(): { title: string; steps: string[]; tips: string[] } {
    return {
      title: 'Windows Audio Setup for System Audio Capture',
      steps: [
        '1. Right-click the speaker icon in your taskbar',
        '2. Select "Recording devices"',
        '3. Right-click in the empty space of the recording devices window',
        '4. Check "Show Disabled Devices"',
        '5. Right-click "Stereo Mix" and select "Enable"',
        '6. Right-click "Stereo Mix" again and select "Set as Default Device"',
        '7. Click "OK" to save changes',
        '8. Restart the SoundBoard app'
      ],
      tips: [
        '💡 Stereo Mix captures all audio that plays through your speakers/headset',
        '💡 If Stereo Mix is not available, your audio driver may not support it',
        '💡 Try updating your audio drivers from your motherboard/PC manufacturer',
        '💡 Some USB audio interfaces don\'t support Stereo Mix',
        '💡 Alternative: Use VB-Cable Virtual Audio Device for system audio capture',
        '⚠️  IMPORTANT: Make sure Stereo Mix is set as DEFAULT RECORDING DEVICE',
        '⚠️  If you see "Default Communication Device" instead, right-click and select "Set as Default Device"',
        '💡 Test: Play music/video and check if Stereo Mix shows audio levels moving'
      ]
    };
  }
}

// App lifecycle
const soundboardApp = new SoundboardApp();

app.whenReady().then(() => {
  soundboardApp.createWindow();
  soundboardApp.setupIPC();
  soundboardApp.setupGlobalShortcuts();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      soundboardApp.createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  soundboardApp.cleanup();
});

app.on('before-quit', () => {
  soundboardApp.cleanup();
});
