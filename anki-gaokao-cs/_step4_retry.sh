#!/bin/bash
set -euo pipefail
cd /home/l14645/projects/高考备考/anki-gaokao-cs
source .venv/bin/activate
GW=$(ip route | awk '/default/ {print $3}')
export HTTP_PROXY=http://$GW:7890 HTTPS_PROXY=http://$GW:7890
echo "Using proxy $HTTP_PROXY"
python generate_audio_us.py --examples --concurrency 2
