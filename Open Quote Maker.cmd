@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -Command "try { $page = Invoke-WebRequest -Uri 'http://127.0.0.1:4174' -UseBasicParsing -TimeoutSec 2; if ($page.Content.Contains('Keshwani Computers')) { Start-Process 'http://127.0.0.1:4174'; exit 0 } } catch {} exit 1"
if not errorlevel 1 exit /b 0
if not exist node_modules\.bin\vite.cmd (
  call npm ci
  if errorlevel 1 goto failure
)
if not exist dist\index.html (
  call npm run build
  if errorlevel 1 goto failure
)
call npm start
if not errorlevel 1 exit /b 0
:failure
echo Could not start Quote Maker. See the message above.
pause
exit /b 1
