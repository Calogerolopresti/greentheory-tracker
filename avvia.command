#!/bin/sh
# Doppio clic per avviare il tracker sul Mac. La porta resta sempre la stessa,
# così il browser ritrova gli stati salvati. Chiudi la finestra per fermarlo.
cd "$(dirname "$0")" || exit 1
(sleep 1; open "http://127.0.0.1:8877/") &
exec python3 -I -m http.server 8877 --bind 127.0.0.1 --directory "$PWD"
