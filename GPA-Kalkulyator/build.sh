#!/usr/bin/env sh
# Linux / macOS uchun yig'ish: ./build.sh  →  ./GPA-Kalkulyator
set -e
cd "$(dirname "$0")"
mkdir -p build
[ -f build/sqlite3.o ] || cc -O2 -DSQLITE_THREADSAFE=1 -DSQLITE_DQS=0 -c third_party/sqlite/sqlite3.c -o build/sqlite3.o
for f in src/*.cpp; do
  o="build/$(basename "$f" .cpp).o"
  if [ ! -f "$o" ] || [ "$f" -nt "$o" ] || [ src/app.hpp -nt "$o" ]; then
    c++ -std=c++17 -O2 -Wall -Ithird_party -Ithird_party/sqlite -c "$f" -o "$o" &
  fi
done
wait
c++ build/*.o -o GPA-Kalkulyator -lpthread -ldl
echo "Tayyor: ./GPA-Kalkulyator"
