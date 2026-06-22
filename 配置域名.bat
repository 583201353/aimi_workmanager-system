@echo off
title Configure aimiworklog.local

net session >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Must run as Administrator
    echo Right-click ^> Run as administrator
    pause
    exit /b 1
)

set "HOSTS=%windir%\System32\drivers\etc\hosts"

echo ========================================
echo  Configuring aimiworklog.local
echo ========================================
echo.

findstr /i "aimiworklog.local" "%HOSTS%" >nul 2>&1
if %errorlevel% equ 0 (
    echo [OK] Already exists.
    goto end
)

set "LINE=127.0.0.1 aimiworklog.local"
echo.%LINE%>>"%HOSTS%"

findstr /i "aimiworklog.local" "%HOSTS%" >nul 2>&1
if %errorlevel% equ 0 (
    echo [SUCCESS] Domain configured!
    echo.
    echo Access: http://aimiworklog.local:3000
) else (
    echo [FAILED] Could not write to hosts.
    echo Try disabling antivirus and retry.
)

:end
echo.
echo ========================================
pause
