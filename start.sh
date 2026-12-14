#!/usr/bin/env bash
# Lucere AFV1 Trainer - start on Linux:  bash start.sh
cd "$(dirname "$0")" || exit 1
if [ ! -x .venv/bin/python ]; then
  bash ./install.sh || exit 1
fi
exec .venv/bin/python -m backend.app "$@"
