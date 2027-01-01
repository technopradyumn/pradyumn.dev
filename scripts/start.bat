@echo off
setlocal
cd /d "%~dp0.."

set "SERVER_BIN=rust-server\target\release\pradyumn-portfolio.exe"
set "COMP_BIN=rust-server\target\release\compress.exe"

if not exist "%SERVER_BIN%" (
    echo Building Rust server and compressor...
    cargo +stable-x86_64-pc-windows-gnu build --release --manifest-path rust-server\Cargo.toml || exit /b 1
)

if exist "%COMP_BIN%" (
    "%COMP_BIN%" public .cache\gz
)

"%SERVER_BIN%" public 8000
