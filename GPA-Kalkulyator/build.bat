@echo off
rem Windows uchun yig'ish (MSYS2 UCRT64 g++ kerak). Natija: GPA-Kalkulyator.exe
cd /d "%~dp0"
if not exist build mkdir build
where g++ >nul 2>nul || (echo g++ topilmadi. README dagi "Kodni o'zgartirsangiz" bo'limini o'qing. & pause & exit /b 1)
if not exist build\sqlite3.o (
  echo SQLite yig'ilmoqda, bir marta, 1-2 daqiqa...
  gcc -O2 -DSQLITE_THREADSAFE=1 -DSQLITE_DQS=0 -c third_party\sqlite\sqlite3.c -o build\sqlite3.o || goto err
)
echo Server kodi yig'ilmoqda, 1-3 daqiqa...
g++ -std=c++17 -O2 -D_WIN32_WINNT=0x0A00 -Ithird_party -Ithird_party\sqlite src\*.cpp build\sqlite3.o -o GPA-Kalkulyator.exe -static -lws2_32 -lmswsock || goto err
echo Tayyor: GPA-Kalkulyator.exe
pause
exit /b 0
:err
echo Yig'ishda xato chiqdi. Yuqoridagi xabarni o'qing.
pause
exit /b 1
