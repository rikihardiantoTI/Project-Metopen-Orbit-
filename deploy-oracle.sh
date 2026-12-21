#!/usr/bin/env bash
# Pasang Orbit privat di VM Oracle Cloud Always Free (Ubuntu).
# Jalankan sekali: bash deploy-oracle.sh
set -euo pipefail

REPO="https://github.com/rikihardiantoTI/Project-Metopen-Orbit-.git"
DIR="$HOME/Project-Metopen-Orbit"

if ! command -v docker >/dev/null 2>&1; then
  echo "Memasang Docker..."
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER"
fi

if [ -d "$DIR/.git" ]; then
  git -C "$DIR" pull --ff-only
else
  git clone "$REPO" "$DIR"
fi
cd "$DIR"

if [ ! -f .env ]; then
  read -rsp "Buat kata sandi Orbit (untuk membuka websitenya): " PASS
  echo
  printf 'ORBIT_PASSWORD=%s\n' "$PASS" > .env
  chmod 600 .env
fi

# Buka port 8000 di firewall lokal VM (selain Security List di konsol Oracle).
sudo iptables -C INPUT -p tcp --dport 8000 -j ACCEPT 2>/dev/null \
  || sudo iptables -I INPUT -p tcp --dport 8000 -j ACCEPT
command -v netfilter-persistent >/dev/null 2>&1 && sudo netfilter-persistent save || true

sudo docker compose -f docker-compose.prod.yml up -d --build
IP=$(curl -fsS https://api.ipify.org || hostname -I | awk '{print $1}')
echo
echo "Orbit berjalan. Buka: http://$IP:8000"
echo "Masuk dengan username bebas dan kata sandi yang barusan dibuat."
echo "Start pertama mengunduh model IndoBERT 498 MB, tunggu beberapa menit."
