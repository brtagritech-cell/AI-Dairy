@echo off
title AI Dairy — Voice-First Daily Organizer
cd /d "%~dp0"

echo ================================================
echo   AI Dairy - Voice-First Daily Organizer
echo ================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js was not found on this computer.
    echo Please install Node.js from https://nodejs.org/ and try again.
    echo.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo Installing dependencies for the first time...
    call npm.cmd install
    if errorlevel 1 (
        echo.
        echo [ERROR] Failed to install dependencies.
        pause
        exit /b 1
    )
    echo.
)

echo Starting AI Dairy and opening your browser...
echo (Keep this window open while using the app. Close it to stop.)
echo.

call npm.cmd run dev -- --open
if errorlevel 1 (
    echo.
    echo [ERROR] Could not start AI Dairy.
    pause
    exit /b 1
)
