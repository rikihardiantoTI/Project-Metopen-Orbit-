# AGENTS.md

## Tujuan Proyek

Bangun dan pertahankan UI **Orbit — Analitik Sentimen**, sebuah aplikasi SaaS analitik berbahasa Indonesia dengan visual **Editorial Dark Luxury**.

Utamakan kualitas premium, kejelasan informasi, dan pengalaman pengguna di semua ukuran layar. Jangan menerapkan tampilan dashboard admin generik.

## Stack

- React 19
- Vite 8
- JavaScript ES modules
- Framer Motion
- Lucide React
- CSS native dan CSS variables
- Oxlint

Gunakan dependensi yang sudah ada sebelum menambah paket baru.

## Struktur Utama

- `src/main.jsx`: bootstrap React.
- `src/App.jsx`: routing tingkat aplikasi dan composition root.
- `src/pages/`: halaman utama dan state khusus halaman.
- `src/components/`: komponen UI yang dapat digunakan kembali.
- `src/lib/`: API client, formatters, dan utilitas lintas fitur.
- `src/hooks/`: custom React hooks.
- `src/App.css`: gaya komponen utama dan responsive layout.
- `src/index.css`: token global, reset, font, dan tema gelap.
- `public/`: aset publik statis.

Pecah fitur dan komponen ke `src/pages`, `src/components`, `src/lib`, atau `src/hooks` sesuai tanggung jawabnya. Hindari menumpuk komponen atau logika bisnis baru dalam `src/App.jsx`. Ikuti pola komponen, nama, dan indentasi yang sudah ada.

## Backend

- Backend berada di folder `/backend`.
- Gunakan Python 3.11.
- Gunakan FastAPI sebagai framework API.
- Gunakan SQLite/SQLAlchemy sebagai lapisan penyimpanan.
- Gunakan Transformers untuk pemrosesan sentimen dan model NLP.
- Gunakan `google-play-scraper` untuk pengambilan ulasan Google Play.
- Frontend tidak boleh berisi data dummy permanen. Semua data halaman dan analitik harus berasal dari API backend melalui API client.
- Gunakan loading, empty, dan error state nyata untuk semua respons API.

## Arsitektur Model Wajib

- Model sentimen wajib berasal dari keluarga IndoBERT berdasarkan `indobenchmark/indobert-base-p1`.
- Dilarang menggunakan RoBERTa, DistilBERT, XLM-R, mBERT, atau model sentimen umum lain.
- Default awal adalah `DarrenC08/indobert-smsa-sentiment`. Sebelum digunakan, verifikasi `config.json` dan model card:
  - `model_type` harus `bert`.
  - `architectures` harus berisi `BertForSequenceClassification`.
  - model card harus menyatakan fine-tune dari `indobenchmark/indobert-base-p1`.
  - mapping label harus dinormalisasi ke `positif`, `netral`, dan `negatif`.
- Jika satu checkpoint tidak memenuhi syarat, jangan mengganti arsitektur. Hentikan dan laporkan atau fine-tune ulang dengan `backend/ml/train.py`.
- Saat startup, backend mencetak dan memvalidasi nama model, `model_type`, `architectures`, dan jumlah parameter.
- Jika `model_type` bukan `bert`, startup harus ditolak dengan pesan error jelas.
- Endpoint `/api/model/info` harus mengembalikan nama model asli, arsitektur, jumlah parameter, device, dan waktu muat.

## Perintah

- Jalankan app: `npm run dev -- --host 127.0.0.1`
- Build: `npm run build`
- Lint: `npm run lint`
- Preview: `npm run preview`

Untuk perubahan UI, jalankan lint dan build. Jika browser tersedia, periksa hasil visual dan interaksi.

## Prinsip Desain Wajib

1. Gunakan tema malam gelap pekat hangat sebagai satu-satunya tema aplikasi.
2. Gunakan satu aksen hijau lembut sebagai warna utama.
3. Gunakan koral hangat untuk negatif/peringatan dan abu kebiruan untuk netral.
4. Semua warna semantic harus berasal dari CSS variables.
5. Kombinasikan tipografi:
   - Instrument Serif untuk judul dan angka display.
   - Geist untuk UI.
   - JetBrains Mono untuk angka dan metrik.
6. Gunakan grid bento dengan kartu berukuran bervariasi, sudut 20–28px, border tipis, jarak konsisten 4/8px, dan tekstur noise sangat halus.
7. Hindari:
   - kartu putih datar dan bayangan standar;
   - gradasi ungu-biru klise;
   - tampilan Bootstrap/Tailwind default;
   - logo atau aset berhak cipta Spotify;
   - ikon Lucide yang tidak konsisten;
   - elemen dekoratif berlebihan.

## Motion dan Interaksi

- Gunakan Framer Motion untuk transisi, stagger, dan angka count-up.
- Pertahankan durasi sekitar 150–400ms dan easing natural.
- Gunakan hover yang ringan dan terukur.
- Hormati `prefers-reduced-motion`.
- Gunakan loading shimmer, bukan spinner biasa.
- Aktifkan command palette dengan `Cmd/Ctrl + K`.
- Jaga keyboard navigation, label aksesibel, dan focus ring yang jelas.

## Responsive Wajib

- Desktop: sidebar kiri yang dapat diciutkan.
- Tablet 768px: layout padat tanpa overflow horizontal.
- Mobile: sidebar berubah menjadi bottom navigation.
- Mobile 375px: bento grid menjadi satu kolom.
- Chatbot pada mobile harus menjadi bottom sheet fullscreen.
- Grafik dan label harus tetap terbaca pada viewport sempit.

## Kualitas Visual dan Aksesibilitas

- Periksa kontras WCAG AA untuk teks normal dan besar.
- Periksa 375px, 768px, dan 1440px.
- Periksa state normal, hover, loading, kosong, error, dan tema malam.
- Hindari teks micro yang terlalu kecil atau warna text-muted yang tidak cukup kontras.
- Gunakan tombol dan kontrol yang memiliki target sentuh yang memadai.

## Nada Konten

- Gunakan Bahasa Indonesia yang singkat, percaya diri, manusiawi, dan spesifik.
- Hindari copy generik seperti “Selamat datang di platform” atau jargon tanpa konteks.
- Gunakan label, status, dan rekomendasi yang mudah dipindai.

## Aturan Perubahan

- Buat perubahan yang presisi dan lengkap.
- Perbaiki semua masalah visual dan fungsional yang ditemukan pada halaman yang disentuh.
- Jaga perilaku yang sudah ada kecuali perubahan diminta.
- Jangan mengulang implementasi yang sudah memiliki helper atau komponen.
- Hindari komentar kode yang jelas.
- Gunakan CSS variables untuk semua nilai semantik berulang.
- Sebelum menyatakan selesai, lakukan review visual sendiri dan perbaiki tampilan yang terlihat generik atau tidak halus.
