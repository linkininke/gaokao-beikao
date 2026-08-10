#!/bin/bash
set -euo pipefail
cd /home/l14645/projects/高考备考/anki-gaokao-cs
source .venv/bin/activate
export HTTP_PROXY=http://127.0.0.1:7890 HTTPS_PROXY=http://127.0.0.1:7890
python -c "from build_deck import load_words, make_example, load_gemini_overrides; o=load_gemini_overrides(); print('overrides', len(o)); w=load_words(); print('words', len(w)); print(make_example('abstract','x')); print(make_example('transformer','x')); print(make_example('prompt','x'))"
