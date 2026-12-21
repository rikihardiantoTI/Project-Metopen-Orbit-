@echo off

setlocal

title Orbit Online - Cloudflare Tunnel

cd /d "%~dp0"

echo ORBIT ONLINE - bisa dibuka orang lain

echo.

if "%ORBIT_PASSWORD%"=="" set /p ORBIT_PASSWORD=Buat kata sandi Orbit untuk pengunjung:

if "%ORBIT_PASSWORD%"=="" (echo Kata sandi tidak boleh kosong. & pause & exit /b 1)



if not exist dist\index.html (echo Membangun tampilan Orbit... & call npm install & call npm run build)



if not exist cloudflared.exe (

  echo Mengunduh Cloudflare Tunnel...

  powershell -NoProfile -Command "Invoke-WebRequest -Uri ('https://github.com/cloudflare/cloudflared/releases/latest/download/' + 'cloudflared-windows-amd64.exe') -OutFile 'cloudflared.exe'"

)



REM --- AI chat: pasang Ollama + model sekali, pengunjung tinggal pakai ---
where ollama >nul 2>nul
if errorlevel 1 (
  echo Memasang Ollama untuk AI chat...
  powershell -NoProfile -Command "Invoke-WebRequest -Uri 'https://ollama.com/download/OllamaSetup.exe' -OutFile 'OllamaSetup.exe'"
  start /wait OllamaSetup.exe /SILENT
)
ollama list | findstr /i "qwen3.5" >nul
if errorlevel 1 (
  echo Mengunduh model AI qwen3.5:4b, sekitar 3,3 GB, sekali saja...
  ollama pull qwen3.5:4b
)
set "OLLAMA_MODEL=qwen3.5:4b"

echo Menyalakan Orbit di port 8000...

start "Orbit Backend" cmd /k "set "ORBIT_PASSWORD=%ORBIT_PASSWORD%" && python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000"



echo Menunggu backend siap, start pertama memuat model IndoBERT...

:waitloop

timeout /t 3 /nobreak >nul

powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8000/healthz | Out-Null; exit 0 } catch { exit 1 }"

if errorlevel 1 goto waitloop



echo Orbit siap. Link publik trycloudflare muncul di bawah.

echo Bagikan link itu beserta kata sandinya. Tutup jendela ini untuk mematikan link.

echo.

cloudflared.exe tunnel --url http://127.0.0.1:8000

pause

