@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ========================================================
echo               Запуск Shekara Quiz
echo ========================================================

:: 1. Проверяем и запускаем PostgreSQL
tasklist /fi "imagename eq postgres.exe" 2>nul | findstr /i "postgres.exe" >nul
if errorlevel 1 (
    echo [1/4] Запуск PostgreSQL...
    "C:\Users\Alex\pgsql\pgsql\bin\pg_ctl.exe" -D "C:\Users\Alex\pgsql\data" -l "C:\Users\Alex\pgsql\logfile.txt" start
) else (
    echo [1/4] PostgreSQL уже работает.
)

:: 2. Проверяем и запускаем Redis
tasklist /fi "imagename eq redis-server.exe" 2>nul | findstr /i "redis-server.exe" >nul
if errorlevel 1 (
    echo [2/4] Запуск Redis...
    start "Redis" /min "C:\Users\Alex\AppData\Local\Microsoft\WinGet\Packages\taizod1024.redis-windows-fork_Microsoft.Winget.Source_8wekyb3d8bbwe\redis-server.exe"
) else (
    echo [2/4] Redis уже работает.
)

:: 3. Запускаем Backend
echo [3/4] Запуск Shekara Quiz Backend (порт 3000)...
start "Shekara Quiz Backend" cmd /k "cd apps\backend && node -r dotenv/config dist/main.js dotenv_config_path=../../.env"

:: Небольшая пауза для инициализации API
timeout /t 2 /nobreak >nul

:: 4. Запускаем Frontend
echo [4/4] Запуск Shekara Quiz Frontend (порт 5173)...
start "Shekara Quiz Frontend" cmd /k "cd apps\frontend && set VITE_API_URL=http://127.0.0.1:3000 && npx vite --port 5173 --open"

echo ========================================================
echo Shekara Quiz запущен!
echo Адрес в браузере: http://localhost:5173
echo Документация API: http://localhost:5173/api/docs
echo.
echo Для доступа игроков из интернета запустите: start-tunnel.bat
echo ========================================================
