#!/bin/bash
# Double-click to start the Kaam app on a Mac.
# First time: checks Node.js, downloads the app's parts, then starts it.
cd "$(dirname "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "  Node.js nahi mila. Website khul rahi hai: LTS download karke install karo,"
  echo "  phir START-MAC.command dobara double-click karo."
  open "https://nodejs.org"
  read -r -p "  Enter dabao / press Enter to close..."
  exit 1
fi
if ! node -e "process.exit(+process.versions.node.split('.')[0] >= 22 ? 0 : 1)"; then
  echo "  Node.js purana hai. https://nodejs.org se naya LTS install karo."
  open "https://nodejs.org"
  read -r -p "  Enter dabao / press Enter to close..."
  exit 1
fi

if [ ! -d node_modules ]; then
  echo ""
  echo "  Pehli baar: zaroori files download ho rahi hain... / First run: downloading parts..."
  if ! npm install --omit=dev --no-fund --no-audit; then
    echo "  Download fail hua. Internet check karo aur dobara chalao."
    read -r -p "  Enter dabao / press Enter to close..."
    exit 1
  fi
fi

# Keep all data (password, staff, tasks, voice notes) in ONE fixed folder
# outside the app folder, so a new download keeps everything.
export DATA_DIR="${DATA_DIR:-$HOME/KaamData}"
if [ ! -f "$DATA_DIR/kaam.db" ] && [ -f data/kaam.db ]; then
  echo ""
  echo "  Purana data KaamData folder mein copy ho raha hai... / Copying existing data..."
  mkdir -p "$DATA_DIR" && cp -R data/. "$DATA_DIR/"
fi
mkdir -p "$DATA_DIR"

# Plain http on this computer / shop Wi-Fi (see README for HTTPS).
export COOKIE_SECURE=0
( sleep 4; open "http://localhost:3000" 2>/dev/null ) &
npm start
