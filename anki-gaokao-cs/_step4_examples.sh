#!/bin/bash
set -euo pipefail
cd /home/l14645/projects/高考备考/anki-gaokao-cs
source .venv/bin/activate
export HTTP_PROXY=http://127.0.0.1:7890 HTTPS_PROXY=http://127.0.0.1:7890
python generate_audio_us.py --examples --concurrency 6
