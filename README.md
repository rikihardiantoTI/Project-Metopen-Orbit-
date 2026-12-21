# Orbit — Analitik Sentimen

Orbit adalah aplikasi analisis ulasan berbahasa Indonesia dengan antarmuka React/Vite, API FastAPI, dan penyimpanan SQLite. Fitur yang tersedia meliputi ringkasan sentimen dan tren, pencarian/filter ulasan, prediksi teks, impor berkas, sinkronisasi Google Play, evaluasi model dari data berlabel, pengaturan taksonomi topik, serta percakapan analisis berbasis konteks ulasan.

![Landing Orbit](docs/preview/landing-1440.png)

![Dashboard Orbit](docs/preview/dashboard-1440.png)

## Menjalankan aplikasi

Gunakan Node.js yang kompatibel dengan Vite 8 dan Python **3.11**. Jalankan perintah berikut dari direktori root proyek di PowerShell:

```powershell
npm install
py -3.11 -m venv .venv-orbit
.\.venv-orbit\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install --index-url https://download.pytorch.org/whl/cpu "torch>=2.5"
python -m pip install -r backend\requirements.txt
python -m backend.download_model
npm run dev:all
```

Cara paling gampang di Windows: letakkan `JALANKAN-ORBIT.bat` di root proyek lalu klik dua kali. Launcher itu memakai Python utama bila dependensinya sudah lengkap, atau membuat `.venv-orbit` dan memasang dependensi yang kurang bila belum, lalu menyalakan backend dan frontend di jendela terpisah tanpa perlu mengaktifkan venv. Perintah manual di atas tetap berlaku sebagai alternatif; perhatikan aktivasi venv di PowerShell wajib diawali `.\`.

PyTorch dipasang dari index CPU-only supaya unduhannya jauh lebih kecil daripada build CUDA bawaan, dan model IndoBERT memang berjalan di CPU. Jika unduhan model gagal di jalur Xet Hugging Face, jalankan `$env:HF_HUB_DISABLE_XET = "1"` lalu ulangi `python -m backend.download_model`. Setelah backend menyala, buka `http://127.0.0.1:8000/api/model/info` dan pastikan `loaded: true` sebelum memakai fitur prediksi.

Unduhan model sekitar 498 MB dan cukup dilakukan sekali per komputer. Bobot disimpan di cache Hugging Face pengguna, bukan di repository. Perintah yang sama dapat dijalankan kapan saja untuk melanjutkan unduhan yang terputus. Setelah cache lengkap, startup berikutnya memuat model dari cache tanpa mengunduh ulang.

Frontend tersedia di `http://127.0.0.1:5173`, backend di `http://127.0.0.1:8000`, dan dokumentasi interaktif FastAPI di `http://127.0.0.1:8000/docs`. Backend membuat basis data SQLite di `backend/orbit.db`.

Chat Orbit AI bisa memakai model bahasa sungguhan. Cara gratis tanpa API key: install [Ollama](https://ollama.com), lalu unduh modelnya sekali:

```powershell
ollama pull qwen2.5:3b
```

Selama Ollama berjalan, backend otomatis mendeteksinya dan chat menjawab dengan AI lokal berbasis konteks data ulasan, lengkap dengan riwayat percakapan. Alternatif cloud: salin `.env.example` menjadi `.env`, atur `LLM_PROVIDER` (`openai` atau `anthropic`) dan API key provider tersebut; `OPENAI_BASE_URL` dapat diisi endpoint kompatibel OpenAI seperti Groq. Kunci disimpan di backend dan tidak dikirim ke browser. Tanpa Ollama maupun API key, chat jatuh ke mode offline berbasis ringkasan database.

## Model sentimen

Checkpoint default adalah [`DarrenC08/indobert-smsa-sentiment`](https://huggingface.co/DarrenC08/indobert-smsa-sentiment). Model card menyebut lisensi **MIT**, basis `indobenchmark/indobert-base-p1`, dan fine-tuning pada SmSA (IndoNLU). Konfigurasi Hugging Face yang dipublikasikan menyatakan `model_type: bert`, arsitektur `BertForSequenceClassification`, serta pemetaan:

| ID | Label checkpoint | Label Orbit |
|---:|---|---|
| 0 | `negative` | `negatif` |
| 1 | `neutral` | `netral` |
| 2 | `positive` | `positif` |

Ada ketidaksesuaian yang perlu diperhatikan: konfigurasi mentah checkpoint mencantumkan `_num_labels: 5`, sementara `id2label` dan model card menyatakan tiga kelas. Backend menerima hanya konfigurasi yang setelah dibaca Transformers memiliki tepat tiga label dan pemetaan kelas yang dikenal. Periksa `/api/model/info` setelah startup; jika konfigurasi checkpoint tidak lolos validasi atau bobot tidak dapat dimuat, tidak ada model pengganti otomatis. Fine-tune checkpoint yang sesuai atau gunakan model lokal yang memenuhi persyaratan tersebut.

Perintah `python -m backend.download_model` memvalidasi konfigurasi lalu mengunduh bobot lebih awal; ini menghindari menunggu saat pertama kali membuka aplikasi, tetapi unduhan awal tetap memerlukan internet. Alternatifnya backend mengunduh model saat startup. UI menampilkan persentase berdasarkan ukuran berkas yang sudah ada di cache, ukuran total, dan tahap pemuatan ke memori. Status `idle`, `loading`, `loaded`, atau `error` dan detail model dapat dilihat melalui `GET /api/model/info`. Jika verifikasi konfigurasi atau unduhan gagal, backend umumnya tetap hidup dengan status error tetapi fitur yang memerlukan model belum tersedia; prediksi teks mengembalikan HTTP 503 saat model belum siap. Ketidakcocokan `model_type` atau arsitektur ditolak sebagai konfigurasi yang tidak didukung. Unduhan awal memerlukan koneksi internet serta ruang penyimpanan; ketersediaan GPU tidak dijamin.

`SENTIMENT_MODEL` di `.env` dapat menunjuk ke repo Hugging Face atau direktori model lokal. Mengganti nama/path tidak menghilangkan persyaratan arsitektur dan label di atas.

## API

| Metode dan rute | Fungsi |
|---|---|
| `GET /api/model/info` | Status, identitas, arsitektur, device, progres unduhan dalam byte/persen, dan waktu muat model |
| `POST /api/predict` | Prediksi sentimen untuk `{ "text": "..." }` |
| `GET /api/reviews` | Daftar ulasan dengan pencarian, filter sentimen/topik/tanggal, mismatch rating, dan paginasi |
| `GET /api/summary` | Jumlah sentimen, topik, tren 14 hari, dan insight |
| `POST /api/upload/csv` | Impor berkas CSV atau XLSX melalui multipart field `file` |
| `POST /api/sync/playstore` | Mulai sinkronisasi ulasan Play Store sebagai background job |
| `GET /api/sync/status` | Status dan progres sinkronisasi |
| `POST /api/sync/cancel` | Minta pembatalan sinkronisasi yang sedang berjalan |
| `GET /api/evaluation` | Evaluasi IndoBERT dan baseline dari ulasan berlabel |
| `GET /api/settings`, `PUT /api/settings` | Baca dan simpan nama, topik, interval, dan status sinkron otomatis |
| `POST /api/chat/stream` | Chat analisis dengan respons streaming |
| `GET /api/chat/conversations` | Daftar percakapan |
| `GET /api/chat/conversations/{conversation_id}` | Isi percakapan |

## Impor CSV/XLSX

Kolom wajib adalah `content` (teks ulasan). Kolom opsional:

- `reviewId` atau `review_id`: ID untuk deduplikasi; jika tidak ada, ID dibuat saat impor.
- `score`: rating numerik, dikonversi ke integer.
- `at`: tanggal/waktu yang dapat dibaca sebagai ISO datetime.
- `userName`: nama pengguna.
- `label`: label acuan untuk evaluasi, sebaiknya `positif`, `netral`, atau `negatif`.

Sentimen hasil impor tetap diprediksi oleh model; `label` bukan instruksi untuk prediksi, melainkan label acuan evaluasi. Ulasan dengan ID yang sudah tersimpan dan baris `content` kosong dilewati. Evaluasi hanya memakai label yang cocok dengan tiga nama kelas tersebut.

## Sinkronisasi Google Play

Sinkronisasi menerima ID aplikasi atau URL Play Store, bahasa/negara, jumlah ulasan, urutan, dan filter rating. Pekerjaan berjalan di background dan progresnya tersedia melalui endpoint status. Di Pengaturan, aktifkan **Sinkron otomatis** dan pilih interval 1–168 jam untuk menjadwalkan sinkronisasi Spotify (`com.spotify.music`) sebanyak 100 ulasan terbaru per siklus. Scheduler berjalan selama backend aktif. Pengambilan menggunakan `google-play-scraper`, yaitu scraper tidak resmi, bukan API Google Play resmi; hasil, batas permintaan, dan keberlanjutan akses bergantung pada layanan pihak ketiga. Gunakan secara bertanggung jawab untuk riset dan patuhi ketentuan yang berlaku.

## Fine-tuning

`backend/ml/train.py` melatih classifier tiga kelas dari `indobenchmark/indobert-base-p1`. Siapkan CSV dengan kolom `text,label`; nilai label harus `positif`, `netral`, atau `negatif`.

```powershell
py -3.11 backend/ml/train.py --data data_labeled.csv --output backend/models/indobert-orbit --epochs 5 --batch-size 16 --max-length 128
```

Skrip melakukan split stratifikasi 80/20, sehingga data perlu cukup untuk setiap kelas. Setelah training, atur `SENTIMENT_MODEL=backend/models/indobert-orbit` pada `.env`. Notebook pendamping untuk Google Colab tersedia di [`backend/ml/indobert_finetune_colab.ipynb`](backend/ml/indobert_finetune_colab.ipynb).

## Batasan yang diketahui

- Ini belum merupakan layanan multi-pengguna: tidak ada autentikasi/otorisasi, dan data berada di SQLite lokal.
- Analisis bergantung pada checkpoint yang kompatibel dan siap dimuat. Hasil sentimen/topik adalah estimasi model, bukan penilaian pasti.
- Sinkronisasi memakai scraper tidak resmi dan dapat gagal karena pembatasan atau perubahan pada sumber.
- Evaluasi hanya dapat dihitung jika cukup ulasan memiliki label acuan yang valid; hasilnya memakai holdout dan tidak menggantikan evaluasi pada dataset representatif.
- Tanpa Ollama yang berjalan maupun API key/provider LLM, chat memberikan respons offline berbasis ringkasan database, bukan jawaban dari model bahasa.
- Sinkronisasi terjadwal hanya berjalan selama proses backend aktif; jadwal tidak dijalankan ketika server berhenti.

## Pengujian

```powershell
py -3.11 -m pytest backend/tests -q
npm run lint
npm run build
```
