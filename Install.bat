@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
title Lucere AFV1 Trainer - setup
echo.
echo  Lucere AFV1 Trainer - setup
echo  ===========================
echo  Installs into this folder: Python, PyTorch for your graphics card, and the libraries.
echo  It does not install the ACE Music V1 Flash model: you point the program at its folder.
echo.

rem --- 1. uv, the tool that installs Python and the libraries ------------------
set "UV=uv"
where uv >nul 2>nul
if errorlevel 1 (
  set "UV=%~dp0tools\uv\uv.exe"
  if not exist "%~dp0tools\uv\uv.exe" (
    echo [1/4] Downloading uv from the official site astral.sh ...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "$env:UV_UNMANAGED_INSTALL='%~dp0tools\uv'; irm https://astral.sh/uv/install.ps1 | iex"
    if errorlevel 1 goto :failed
  )
) else (
  echo [1/4] uv is already installed
)

rem --- 2. Python in a folder of its own ----------------------------------------
if not exist ".venv\Scripts\python.exe" (
  rem 3.10 is the Python the program was developed and tested with
  echo [2/4] Creating the Python 3.10 environment ...
  "%UV%" venv .venv --python 3.10
  if errorlevel 1 goto :failed
) else (
  echo [2/4] Python environment already present
)

rem --- 3. PyTorch for the graphics card ----------------------------------------
rem These are the versions the program was tested with. For a very new or very old card,
rem set TORCH_PKGS and TORCH_INDEX before running this file to choose others.
if not defined TORCH_PKGS set "TORCH_PKGS=torch==2.11.0 torchaudio==2.11.0"
echo [3/4] Installing PyTorch for the graphics card - a few GB, this can take a while ...
if defined TORCH_INDEX (
  "%UV%" pip install --python ".venv\Scripts\python.exe" %TORCH_PKGS% --index-url %TORCH_INDEX%
) else (
  "%UV%" pip install --python ".venv\Scripts\python.exe" %TORCH_PKGS% --torch-backend=auto
)
if errorlevel 1 (
  echo     Automatic choice failed: trying the CUDA 12.8 build ...
  "%UV%" pip install --python ".venv\Scripts\python.exe" %TORCH_PKGS% --index-url https://download.pytorch.org/whl/cu128
  if errorlevel 1 goto :failed
)

rem --- 4. The other libraries --------------------------------------------------
echo [4/4] Installing the libraries ...
"%UV%" pip install --python ".venv\Scripts\python.exe" -r backend\requirements.txt
if errorlevel 1 goto :failed

".venv\Scripts\python.exe" -c "import torch;print('     PyTorch', torch.__version__, '- graphics card:', torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'NOT FOUND')"
echo.
echo  Setup complete. At its first start the program downloads by itself what it still needs:
echo  the audio tokenizer, the audio encoder, the captioner and the transcriber - about 15 GB in all.
echo.
exit /b 0

:failed
echo.
echo  Setup did NOT complete: read the message above.
echo.
pause
exit /b 1
