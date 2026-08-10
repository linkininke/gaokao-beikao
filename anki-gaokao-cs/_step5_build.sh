#!/bin/bash
set -euo pipefail
cd /home/l14645/projects/高考备考/anki-gaokao-cs
source .venv/bin/activate
export HTTP_PROXY=http://127.0.0.1:7890 HTTPS_PROXY=http://127.0.0.1:7890
python build_deck.py
echo "--- copy ---"
mkdir -p /mnt/e/Anki
cp -f output/gaokao3500_AI_CS.apkg /mnt/e/Anki/ && cp -f output/gaokao3500_AI_CS.tsv /mnt/e/Anki/ && cp -f output/导入说明.txt /mnt/e/Anki/
ls -lh output/gaokao3500_AI_CS.apkg /mnt/e/Anki/gaokao3500_AI_CS.apkg
echo "--- samples ---"
python -c "from build_deck import load_words, make_example, load_gemini_overrides; load_gemini_overrides();
for w in ['abstract','prompt','transformer']:
 en,zh=make_example(w,'x'); print(w+':'); print(' EN:', en); print(' ZH:', zh)"
