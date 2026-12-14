@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
title Lucere AFV1 Trainer
if not exist ".venv\Scripts\python.exe" (
  call "%~dp0Install.bat"
  if errorlevel 1 exit /b 1
)
".venv\Scripts\python.exe" -m backend.app %*
if errorlevel 1 pause
