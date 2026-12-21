@echo off
chcp 65001 >nul
title Orbit - Launcher
cd /d "%~dp0"

echo ============================================
echo   ORBIT - Analitik Sentimen
echo   Launcher satu klik, tanpa aktivasi venv
echo ============================================
echo.

if not exist "package.json" (
    echo [ERROR] File ini harus diletakkan di folder root proyek Orbit,
    echo         sejajar dengan package.json dan folder backend.
    echo         Folder sekarang: %CD%
    pause
    exit /b 1
)

rem --- Jalur cepat: Python utama yang dependensinya sudah lengkap ---
python -c "import uvicorn, fastapi, torch, transformers" 2>nul
if not errorlevel 1 (
    set "PY=python"
    echo [1/3] Python utama sudah punya semua dependensi backend.
    echo       Virtual environment dilewati, tidak ada install ulang.
    goto cek_frontend
)

rem --- Jalur venv: hanya bila Python utama belum lengkap ---
echo [1/3] Python utama belum lengkap, memakai virtual environment...
if not exist ".venv-orbit\Scripts\python.exe" (
    echo       Membuat .venv-orbit dengan Python 3.11...
    py -3.11 -m venv .venv-orbit
    if errorlevel 1 (
        echo.
        echo [ERROR] Python 3.11 tidak ditemukan lewat perintah "py -3.11".
        echo         Install Python 3.11 dari python.org, centang
        echo         "Add python.exe to PATH", lalu jalankan file ini lagi.
        pause
        exit /b 1
    )
)
set "PY=.venv-orbit\Scripts\python.exe"
"%PY%" -c "import uvicorn, fastapi, torch, transformers" 2>nul
if errorlevel 1 (
    echo       Memasang dependensi backend. Ini hanya sekali,
    echo       tetapi unduhannya besar. Mohon tunggu.
    "%PY%" -m pip install --upgrade pip
    "%PY%" -m pip install --index-url https://download.pytorch.org/whl/cpu "torch>=2.5"
    if errorlevel 1 (
        echo [ERROR] Gagal memasang PyTorch CPU. Periksa koneksi internet.
        pause
        exit /b 1
    )
    "%PY%" -m pip install -r backend\requirements.txt
    if errorlevel 1 (
        echo [ERROR] Gagal memasang dependensi backend.
        pause
        exit /b 1
    )
)

:cek_frontend
if not exist "node_modules" (
    echo [2/3] Memasang dependensi frontend dengan npm install...
    call npm install
    if errorlevel 1 (
        echo [ERROR] npm install gagal. Pastikan Node.js sudah terinstall.
        pause
        exit /b 1
    )
) else (
    echo [2/3] Dependensi frontend sudah ada.
)

echo [3/3] Menyalakan backend dan frontend di jendela terpisah...
echo.
echo       Backend : http://127.0.0.1:8000
echo       Frontend: http://127.0.0.1:5173
echo.
echo       PENTING: jangan tutup dua jendela baru yang terbuka.
echo       Model IndoBERT butuh waktu untuk dimuat saat pertama jalan.
echo       Cek statusnya di http://127.0.0.1:8000/api/model/info
echo       sampai tertulis "loaded": true.
echo.
echo       Kalau jendela backend langsung error "address already in use",
echo       berarti backend lama masih jalan di port 8000. Tutup dulu
echo       terminal backend lama, lalu jalankan file ini lagi.
echo.

start "Orbit Backend - JANGAN DITUTUP" cmd /k "%PY% -m uvicorn backend.main:app --host 127.0.0.1 --port 8000"

set /a COBA=0
:tunggu_backend
set /a COBA+=1
curl.exe -s -o nul http://127.0.0.1:8000/api/model/info
if not errorlevel 1 goto backend_siap
if %COBA% GEQ 60 goto backend_lambat
timeout /t 2 /nobreak >nul
goto tunggu_backend

:backend_lambat
echo Backend belum menjawab setelah 2 menit. Frontend tetap dinyalakan,
echo periksa jendela "Orbit Backend" untuk melihat error-nya.
goto nyalakan_frontend

:backend_siap
echo Backend sudah menjawab. Menyalakan frontend...

:nyalakan_frontend
start "Orbit Frontend - JANGAN DITUTUP" cmd /k "npm run dev -- --host 127.0.0.1"
timeout /t 5 /nobreak >nul
start http://127.0.0.1:5173

echo.
echo Selesai. Browser seharusnya terbuka ke http://127.0.0.1:5173
echo Jendela launcher ini boleh ditutup, dua jendela Orbit jangan.
pause
