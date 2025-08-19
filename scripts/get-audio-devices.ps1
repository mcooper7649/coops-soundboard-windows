# PowerShell script to get audio devices for SoundBoard
param(
    [string]$Type = "all"
)

try {
    switch ($Type) {
        "input" {
            Get-WmiObject -Class Win32_SoundDevice | 
            Where-Object {$_.Status -eq "OK" -and ($_.Name -like "*Microphone*" -or $_.Name -like "*Mic*" -or $_.Name -like "*Input*" -or $_.Name -like "*Recording*")} |
            Select-Object Name, DeviceID, Status | 
            ConvertTo-Json
        }
        "monitor" {
            Get-WmiObject -Class Win32_SoundDevice | 
            Where-Object {$_.Status -eq "OK" -and ($_.Name -like "*Monitor*" -or $_.Name -like "*Loopback*" -or $_.Name -like "*Stereo Mix*")} |
            Select-Object Name, DeviceID, Status | 
            ConvertTo-Json
        }
        "stereo-mix" {
            Get-WmiObject -Class Win32_SoundDevice | 
            Where-Object {$_.Name -like "*Stereo Mix*" -or $_.Name -like "*What U Hear*" -or $_.Name -like "*Loopback*"} |
            Select-Object Name, DeviceID, Status | 
            ConvertTo-Json
        }
        default {
            Get-WmiObject -Class Win32_SoundDevice | 
            Select-Object Name, DeviceID, Status | 
            ConvertTo-Json
        }
    }
} catch {
    Write-Error "Failed to get audio devices: $($_.Exception.Message)"
    exit 1
}
