#!/usr/bin/env bash
# Lucere AFV1 Trainer - setup for Linux. Run it once:  bash install.sh
set -u
cd "$(dirname "$0")" || exit 1

echo
echo " Lucere AFV1 Trainer - setup"
echo " ==========================="
echo " Installs into this folder: Python, PyTorch for your graphics card, and the libraries."
echo " It does not install the ACE Music V1 Flash model: you point the program at its folder."
echo

failed() {
  echo
  echo " Setup did NOT complete: read the message above."
  echo
  exit 1
}

# --- 1. uv, the tool that installs Python and the libraries ------------------
if command -v uv >/dev/null 2>&1; then
  UV=uv
  echo "[1/4] uv is already installed"
else
  UV="$PWD/tools/uv/uv"
  if [ ! -x "$UV" ]; then
    echo "[1/4] Downloading uv from the official site astral.sh ..."
    if ! command -v curl >/dev/null 2>&1; then
      echo "     curl is needed for this step: install it (for example: sudo apt install curl) and run this file again."
      failed
    fi
    curl -LsSf https://astral.sh/uv/install.sh | env UV_UNMANAGED_INSTALL="$PWD/tools/uv" sh || failed
  fi
fi

# --- 2. Python in a folder of its own ----------------------------------------
if [ ! -x .venv/bin/python ]; then
  # 3.10 is the Python the program was developed and tested with
  echo "[2/4] Creating the Python 3.10 environment ..."
  "$UV" venv .venv --python 3.10 || failed
else
  echo "[2/4] Python environment already present"
fi

# --- 3. PyTorch for the graphics card ----------------------------------------
# These are the versions the program was tested with. For a very new or very old card,
# set TORCH_PKGS and TORCH_INDEX before running this file to choose others.
TORCH_PKGS="${TORCH_PKGS:-torch==2.11.0 torchaudio==2.11.0}"
echo "[3/4] Installing PyTorch for the graphics card - a few GB, this can take a while ..."
# TORCH_PKGS is a list of packages: it is left unquoted on purpose
if [ -n "${TORCH_INDEX:-}" ]; then
  "$UV" pip install --python .venv/bin/python $TORCH_PKGS --index-url "$TORCH_INDEX" || failed
elif ! "$UV" pip install --python .venv/bin/python $TORCH_PKGS --torch-backend=auto; then
  echo "     Automatic choice failed: trying the CUDA 12.8 build ..."
  "$UV" pip install --python .venv/bin/python $TORCH_PKGS --index-url https://download.pytorch.org/whl/cu128 || failed
fi

# --- 4. The other libraries --------------------------------------------------
echo "[4/4] Installing the libraries ..."
"$UV" pip install --python .venv/bin/python -r backend/requirements.txt || failed

.venv/bin/python -c "import torch;print('     PyTorch', torch.__version__, '- graphics card:', torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'NOT FOUND')"
echo
echo " Setup complete. Start the program with:  bash start.sh"
echo " At its first start the program downloads by itself what it still needs:"
echo " the audio tokenizer and the audio encoder - about 1.9 GB."
echo
