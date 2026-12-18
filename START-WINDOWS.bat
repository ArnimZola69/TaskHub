@echo off
REM Double-click to start the Kaam app on Windows.
REM First time: installs Node.js (if missing) and the app's parts, then starts it.
title Kaam App
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js nahi mila. Install kar rahe hain... / Installing Node.js...
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  if errorlevel 1 (
    echo.
    echo  Node.js apne aap install nahi hua. Website khul rahi hai: LTS download karke install karo,
    echo  phir START-WINDOWS.bat dobara double-click karo.
    start "" https://nodejs.org
    pause
    exit /b 1
  )
  echo.
  echo  Node.js install ho gaya. Ye window band karo aur START-WINDOWS.bat DOBARA double-click karo.
  pause
  exit /b 0
)

node -e "process.exit(+process.versions.node.split('.')[0] >= 22 ? 0 : 1)"
if errorlevel 1 (
  echo.
  echo  Node.js purana hai. https://nodejs.org se naya LTS install karo, phir dobara chalao.
  start "" https://nodejs.org
  pause
  exit /b 1
)

if not exist node_modules (
  echo.
  echo  Pehli baar: zaroori files download ho rahi hain... / First run: downloading parts...
  call npm install --omit=dev --no-fund --no-audit
  if errorlevel 1 (
    echo  Download fail hua. Internet check karo aur dobara chalao.
    pause
    exit /b 1
  )
)

REM Keep all data (password, staff, tasks, voice notes) in ONE fixed folder
REM outside the app folder, so a new download keeps everything.
if not defined DATA_DIR set "DATA_DIR=%USERPROFILE%\KaamData"
if not exist "%DATA_DIR%\kaam.db" if exist "data\kaam.db" (
  echo.
  echo  Purana data KaamData folder mein copy ho raha hai... / Copying existing data...
  xcopy "data" "%DATA_DIR%" /E /I /Y /Q >nul
)
if not exist "%DATA_DIR%" mkdir "%DATA_DIR%"

REM Plain http on this computer / shop Wi-Fi (see README for HTTPS).
set COOKIE_SECURE=0
start "" cmd /c "timeout /t 4 >nul & start http://localhost:3000"
call npm start
pause
