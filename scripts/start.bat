@echo off
setlocal
cd /d "%~dp0.."

set "BIN=target\x86_64-pc-windows-gnu\release\pradyumn-portfolio.exe"
if not exist "%BIN%" (
    echo Release binary not found. Building with Cargo...
    cargo +stable-x86_64-pc-windows-gnu build --release || exit /b 1
)

if not exist ".cache\gz" (
    python scripts\compress-assets.py
)

"%BIN%" public 8000
