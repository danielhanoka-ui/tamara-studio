#!/usr/bin/env bash
# Runs a command that needs the Firebase emulators, one at a time across every checkout on this machine.
# An emulator left behind by an interrupted run keeps the ports and makes the next run fail to start, so
# while holding the lock we clear leftovers before and after. Holding the lock means none can be in use.
set -euo pipefail
if command -v flock >/dev/null 2>&1; then
  exec 9>/tmp/tamara-e2e.lock
  flock 9
else
  LOCK_DIR="/tmp/tamara-e2e.lock.d"
  while ! mkdir "$LOCK_DIR" 2>/dev/null; do sleep 1; done
  trap 'rmdir "$LOCK_DIR" 2>/dev/null || true' EXIT
fi
clear_leftovers() { pkill -f 'cloud-firestore-emulator|cloud-storage-rules-runtime' 2>/dev/null || true; }
clear_leftovers
sleep 1
status=0
"$@" || status=$?
clear_leftovers
exit "$status"
