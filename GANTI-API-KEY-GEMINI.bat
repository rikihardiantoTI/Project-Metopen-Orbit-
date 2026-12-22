@echo off
setlocal
title Ganti API Key Gemini - Orbit
cd /d "%~dp0"
echo GANTI API KEY GEMINI ORBIT
echo.
echo Buat API key baru dulu di https://aistudio.google.com/apikey
echo lalu tempel di bawah. Key tidak akan terlihat saat ditempel,
echo jadi aman dari screenshot. Jangan kirim key ke chat mana pun.
echo.
powershell -NoProfile -Command "$s=Read-Host 'API key Gemini baru' -AsSecureString; $k=[Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)).Trim(); if (-not $k) { exit 1 }; $lines=@(); if (Test-Path .env) { $lines=@(Get-Content .env | Where-Object { $_ -notmatch '^GEMINI_API_KEY=' }) }; $lines += ('GEMINI_API_KEY=' + $k); Set-Content -Path .env -Value $lines -Encoding ascii; exit 0"
if errorlevel 1 (
  echo API key kosong, tidak ada yang diubah.
  pause
  exit /b 1
)
echo.
echo Berhasil, API key baru sudah tersimpan di .env folder ini.
echo Terakhir: hapus API key lama di AI Studio supaya tidak bisa dipakai orang,
echo lalu tutup launcher Orbit yang lama dan jalankan JALANKAN-ORBIT-ONLINE.bat lagi.
pause
