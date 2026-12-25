@echo off
setlocal
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start-TVRemote.ps1"
if errorlevel 1 (
  echo.
  echo The Sofa Remote helper stopped. Check that PowerShell is available and port 47821 is free.
  pause
)
