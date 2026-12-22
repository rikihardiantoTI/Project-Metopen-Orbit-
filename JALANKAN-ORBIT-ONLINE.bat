@echo off
setlocal EnableDelayedExpansion
title Orbit Online - Cloudflare Tunnel
cd /d "%~dp0"
echo ORBIT ONLINE - bisa dibuka orang lain
echo.
if "%ORBIT_PASSWORD%"=="" set /p ORBIT_PASSWORD=Buat kata sandi Orbit untuk pengunjung:
if "%ORBIT_PASSWORD%"=="" (echo Kata sandi tidak boleh kosong. & pause & exit /b 1)

echo Membangun tampilan Orbit versi terbaru...
if not exist node_modules call npm install
call npm run build

if not exist cloudflared.exe (
  echo Mengunduh Cloudflare Tunnel...
  powershell -NoProfile -Command "Invoke-WebRequest -Uri ('https://github.com/cloudflare/cloudflared/releases/latest/download/' + 'cloudflared-windows-amd64.exe') -OutFile 'cloudflared.exe'"
)

REM --- AI chat Gemini gratis: minta API key sekali, simpan di .env ---
REM Key diminta lewat prompt tersembunyi supaya tidak ikut terlihat di screenshot.
set "PAKAI_GEMINI="
if exist .env findstr /b /r "GEMINI_API_KEY=." .env >nul && set "PAKAI_GEMINI=1"
if defined PAKAI_GEMINI goto lewati_ollama
echo Chat AI memakai Gemini API gratis. Ambil API key di https://aistudio.google.com/apikey
echo Tempel API key-nya (tidak akan terlihat saat ditempel),
echo atau ketik OLLAMA lalu Enter kalau mau AI lokal saja.
powershell -NoProfile -Command "$s=Read-Host 'API key Gemini' -AsSecureString; $k=[Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)).Trim(); if ($k -ieq 'OLLAMA') { exit 2 }; if (-not $k) { exit 1 }; $lines=@(); if (Test-Path .env) { $lines=@(Get-Content .env | Where-Object { $_ -notmatch '^GEMINI_API_KEY=' }) }; $lines += ('GEMINI_API_KEY=' + $k); Set-Content -Path .env -Value $lines -Encoding ascii; exit 0"
if errorlevel 2 goto pasang_ollama
if errorlevel 1 (
  echo API key kosong, Orbit tidak dinyalakan dan Ollama TIDAK dipasang otomatis.
  echo Jalankan launcher ini lagi lalu tempel API key Gemini-nya.
  pause
  exit /b 1
)
set "PAKAI_GEMINI=1"
goto lewati_ollama
:pasang_ollama
REM --- Cadangan AI lokal: pasang Ollama + model sekali ---
REM Catatan: setelah Ollama baru terpasang, perintah "ollama" belum tentu
REM dikenal jendela ini karena PATH lama. Karena itu pakai path lengkapnya.
set "OLLAMA_EXE="
for /f "delims=" %%i in ('where ollama 2^>nul') do if not defined OLLAMA_EXE set "OLLAMA_EXE=%%i"
if not defined OLLAMA_EXE if exist "%LOCALAPPDATA%\Programs\Ollama\ollama.exe" set "OLLAMA_EXE=%LOCALAPPDATA%\Programs\Ollama\ollama.exe"
if not defined OLLAMA_EXE (
  echo Memasang Ollama untuk AI chat...
  powershell -NoProfile -Command "Invoke-WebRequest -Uri 'https://ollama.com/download/OllamaSetup.exe' -OutFile 'OllamaSetup.exe'"
  start /wait OllamaSetup.exe /SILENT
  if exist "%LOCALAPPDATA%\Programs\Ollama\ollama.exe" set "OLLAMA_EXE=%LOCALAPPDATA%\Programs\Ollama\ollama.exe"
)
if not defined OLLAMA_EXE (
  echo Ollama gagal terpasang. Chat AI belum bisa jalan, jadi Orbit tidak dinyalakan dulu.
  echo Coba jalankan OllamaSetup.exe manual, lalu jalankan launcher ini lagi.
  pause
  exit /b 1
)
set "PATH=%LOCALAPPDATA%\Programs\Ollama;%PATH%"

REM Tunggu server Ollama siap sebelum mengunduh model.
set /a OLLAMA_WAIT=0
:ollama_wait
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing http://127.0.0.1:11434/api/tags | Out-Null; exit 0 } catch { exit 1 }"
if not errorlevel 1 goto ollama_ready
set /a OLLAMA_WAIT+=1
if %OLLAMA_WAIT%==10 start "Ollama" /min "%OLLAMA_EXE%" serve
if %OLLAMA_WAIT% GEQ 30 (
  echo Server Ollama tidak kunjung siap di port 11434.
  echo Buka aplikasi Ollama dari menu Start, lalu jalankan launcher ini lagi.
  pause
  exit /b 1
)
timeout /t 2 /nobreak >nul
goto ollama_wait
:ollama_ready

"%OLLAMA_EXE%" list | findstr /i "qwen3.5:4b" >nul
if errorlevel 1 (
  echo Mengunduh model AI qwen3.5:4b, sekitar 3,3 GB, sekali saja...
  "%OLLAMA_EXE%" pull qwen3.5:4b
  if errorlevel 1 (
    echo Unduhan model AI gagal. Periksa koneksi internet, lalu jalankan launcher ini lagi.
    echo Unduhan yang sudah masuk tidak diulang dari nol.
    pause
    exit /b 1
  )
)
"%OLLAMA_EXE%" list | findstr /i "qwen3.5:4b" >nul
if errorlevel 1 (
  echo Model AI belum terdaftar di Ollama, chat akan masih template.
  echo Jalankan launcher ini lagi untuk melanjutkan unduhannya.
  pause
  exit /b 1
)
set "OLLAMA_MODEL=qwen3.5:4b"
:lewati_ollama
if defined PAKAI_GEMINI goto backend
echo Memanaskan model AI qwen3.5:4b supaya chat pertama pengunjung tidak menunggu muat model...
powershell -NoProfile -Command "try { $body = @{ model = 'qwen3.5:4b'; prompt = 'halo'; stream = $false; think = $false; keep_alive = '30m'; options = @{ num_ctx = 4096; num_predict = 8 } } | ConvertTo-Json -Depth 4; Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:11434/api/generate' -ContentType 'application/json' -Body $body -TimeoutSec 300 | Out-Null; exit 0 } catch { Write-Host $_.Exception.Message; exit 1 }"
if errorlevel 1 (
  echo Model AI gagal dimuat saat pemanasan. Orbit tetap dinyalakan, tetapi chat pertama bisa lambat atau gagal.
  echo Kalau chat gagal, tutup launcher ini lalu jalankan lagi supaya model dimuat ulang.
) else (
  echo AI chat siap: model qwen3.5:4b sudah hangat di memori, pengunjung tinggal pakai.
)

:backend
echo Menyalakan Orbit di port 8000...
start "Orbit Backend" cmd /k python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000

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
