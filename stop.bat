@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Остановка Shekara Quiz...
"C:\Users\Alex\pgsql\pgsql\bin\pg_ctl.exe" -D "C:\Users\Alex\pgsql\data" stop 2>nul
taskkill /f /im redis-server.exe 2>nul
taskkill /f /im cloudflared.exe 2>nul
taskkill /f /fi "WINDOWTITLE eq Shekara Quiz*" 2>nul
taskkill /f /fi "WINDOWTITLE eq QuizDock*" 2>nul
echo Сервисы Shekara Quiz остановлены.
