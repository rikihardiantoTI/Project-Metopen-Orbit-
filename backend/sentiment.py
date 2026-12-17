import logging
import os
import time
from pathlib import Path
from threading import Event, Lock, Thread

import torch
from huggingface_hub import HfApi, snapshot_download
from huggingface_hub.constants import HF_HUB_CACHE
from huggingface_hub.file_download import repo_folder_name
from transformers import AutoConfig, AutoModelForSequenceClassification, AutoTokenizer

from .preprocessing import clean_indobert

LOGGER = logging.getLogger("orbit.model")
DEFAULT_MODEL = "DarrenC08/indobert-smsa-sentiment"


class SentimentService:
    def __init__(self):
        self.name = os.getenv("SENTIMENT_MODEL", DEFAULT_MODEL)
        self.model = None
        self.tokenizer = None
        self.config = None
        self.device = "cpu"
        self.loaded_at = None
        self.load_seconds = None
        self.error = None
        self.status = "idle"
        self.phase = "waiting"
        self.stage = "Menunggu proses pemuatan model"
        self.progress = 0
        self.downloaded_bytes = 0
        self.total_bytes = None
        self.progress_updated_at = None
        self._lock = Lock()

    @staticmethod
    def cached_download_bytes(files, blobs_dir: Path) -> tuple[int, int]:
        downloaded = 0
        total = 0
        for file in files:
            expected_size = file.size
            if file.lfs:
                expected_size = file.lfs.size or expected_size
            if not expected_size:
                continue
            total += expected_size
            blob_name = file.lfs.sha256 if file.lfs else file.blob_id
            if not blob_name:
                continue
            blob_path = blobs_dir / blob_name
            if blob_path.is_file():
                downloaded += min(blob_path.stat().st_size, expected_size)
                continue
            partial_sizes = [
                partial_path.stat().st_size
                for partial_path in blobs_dir.glob(f"{blob_name}*.incomplete")
            ]
            if partial_sizes:
                downloaded += min(max(partial_sizes), expected_size)
        return min(downloaded, total), total

    def download_snapshot(self) -> str:
        local_path = Path(self.name).expanduser()
        if local_path.is_dir():
            return str(local_path.resolve())

        self.phase = "checking"
        self.stage = "Memeriksa berkas model"
        model_info = HfApi().model_info(self.name, files_metadata=True)
        files = model_info.siblings
        repo_cache = Path(HF_HUB_CACHE) / repo_folder_name(repo_id=self.name, repo_type="model")
        blobs_dir = repo_cache / "blobs"
        self.downloaded_bytes, self.total_bytes = self.cached_download_bytes(files, blobs_dir)
        self.progress_updated_at = time.time()
        self.phase = "downloading"
        self.stage = "Mengunduh model dari Hugging Face"

        finished = Event()
        result = {}

        def download():
            try:
                result["path"] = snapshot_download(repo_id=self.name)
            except Exception as exc:
                result["error"] = exc
            finally:
                finished.set()

        download_thread = Thread(target=download, name="orbit-model-download", daemon=True)
        download_thread.start()
        last_logged_percent = None
        while not finished.wait(0.5):
            downloaded_bytes, total_bytes = self.cached_download_bytes(files, blobs_dir)
            if downloaded_bytes != self.downloaded_bytes:
                self.downloaded_bytes = downloaded_bytes
                self.progress_updated_at = time.time()
            self.total_bytes = total_bytes or None
            if total_bytes:
                self.progress = min(99, int(self.downloaded_bytes * 100 / total_bytes))
                if self.progress != last_logged_percent:
                    LOGGER.info(
                        "Progres unduhan model: %s%% (%s/%s byte)",
                        self.progress,
                        self.downloaded_bytes,
                        total_bytes,
                    )
                    last_logged_percent = self.progress

        if "error" in result:
            raise result["error"]
        self.downloaded_bytes, total_bytes = self.cached_download_bytes(files, blobs_dir)
        self.total_bytes = total_bytes or None
        self.progress = 100
        LOGGER.info("Unduhan model selesai: %s/%s byte", self.downloaded_bytes, self.total_bytes)
        return result["path"]

    def load(self):
        started = time.time()
        with self._lock:
            if self.status == "loading":
                return
            self.status = "loading"
        LOGGER.info("Memuat model sentimen: %s", self.name)
        try:
            os.environ.setdefault("HF_HUB_ETAG_TIMEOUT", "15")
            os.environ.setdefault("HF_HUB_DOWNLOAD_TIMEOUT", "30")
            self.phase = "checking"
            self.stage = "Memverifikasi arsitektur model"
            if self.config is None:
                self.validate_config()

            model_path = self.download_snapshot()
            self.phase = "loading"
            self.stage = "Menyiapkan model untuk inferensi"
            self.tokenizer = AutoTokenizer.from_pretrained(model_path, local_files_only=True)
            self.model = AutoModelForSequenceClassification.from_pretrained(model_path, local_files_only=True)
            self.device = "cuda" if torch.cuda.is_available() else "cpu"
            self.model.to(self.device)
            self.model.eval()
            self.loaded_at = time.time()
            self.load_seconds = round(time.time() - started, 3)
            parameter_count = sum(p.numel() for p in self.model.parameters())
            LOGGER.info("Arsitektur diterima; parameter=%s device=%s", parameter_count, self.device)
            self.status = "loaded"
            self.phase = "ready"
            self.stage = "Model siap digunakan"
        except Exception as exc:
            self.error = str(exc)
            self.status = "error"
            self.phase = "error"
            self.stage = "Model gagal dimuat"
            LOGGER.exception("Gagal memuat model sentimen")
            if isinstance(exc, RuntimeError) and ("model_type" in str(exc) or "architectures" in str(exc)):
                raise
            LOGGER.error("Model tidak tersedia; server tetap hidup dan inferensi dinonaktifkan.")

    def validate_config(self):
        os.environ.setdefault("HF_HUB_ETAG_TIMEOUT", "15")
        os.environ.setdefault("HF_HUB_DOWNLOAD_TIMEOUT", "30")
        self.config = AutoConfig.from_pretrained(self.name)
        model_type = getattr(self.config, "model_type", None)
        architectures = getattr(self.config, "architectures", []) or []
        LOGGER.info("model_type=%s architectures=%s", model_type, architectures)
        if model_type != "bert":
            raise RuntimeError(f"Model ditolak: model_type harus 'bert', diterima '{model_type}'.")
        if "BertForSequenceClassification" not in architectures:
            raise RuntimeError("Model ditolak: architectures harus mengandung BertForSequenceClassification.")
        if getattr(self.config, "num_labels", None) != 3:
            raise RuntimeError("Model ditolak: classifier harus memiliki tepat tiga label sentimen.")
        raw_labels = [str(label).lower() for label in (getattr(self.config, "id2label", {}) or {}).values()]
        if not all(any(token in label for label in raw_labels) for token in ("pos", "neu", "neg")):
            raise RuntimeError("Model ditolak: id2label harus memetakan positif, netral, dan negatif.")

    def predict_batch(self, texts: list[str]) -> list[dict]:
        if not self.model:
            raise RuntimeError(self.error or "Model belum siap.")
        if not texts:
            return []
        if len(texts) > 32:
            results = []
            for start in range(0, len(texts), 32):
                results.extend(self.predict_batch(texts[start:start + 32]))
            return results
        cleaned = [clean_indobert(text) for text in texts]
        encoded = self.tokenizer(cleaned, padding=True, truncation=True, max_length=128, return_tensors="pt")
        encoded = {key: value.to(self.device) for key, value in encoded.items()}
        with torch.no_grad():
            logits = self.model(**encoded).logits
            probabilities = torch.softmax(logits, dim=-1).detach().cpu().tolist()

        results = []
        id2label = getattr(self.config, "id2label", {}) or {}
        for probs in probabilities:
            mapped = {}
            for index, raw_label in id2label.items():
                key = int(index)
                if key >= len(probs):
                    continue
                label = str(raw_label).lower()
                if "pos" in label:
                    mapped["positif"] = probs[key]
                elif "neg" in label:
                    mapped["negatif"] = probs[key]
                elif "neu" in label:
                    mapped["netral"] = probs[key]
            if set(mapped) != {"positif", "netral", "negatif"}:
                raise RuntimeError("Pemetaan label model tidak menghasilkan positif/netral/negatif.")
            sentiment = max(mapped, key=mapped.get)
            results.append({"sentiment": sentiment, "probabilities": mapped})
        return results

    def info(self) -> dict:
        if not self.model:
            return {
                "loaded": False,
                "status": self.status,
                "name": self.name,
                "model_type": getattr(self.config, "model_type", None),
                "architectures": getattr(self.config, "architectures", []),
                "error": self.error,
                "device": self.device,
                "phase": self.phase,
                "stage": self.stage,
                "progress": self.progress,
                "downloaded_bytes": self.downloaded_bytes,
                "total_bytes": self.total_bytes,
                "progress_updated_at": self.progress_updated_at,
            }
        parameter_count = sum(p.numel() for p in self.model.parameters())
        return {
            "status": self.status,
            "loaded": True,
            "name": self.name,
            "model_type": getattr(self.config, "model_type", None),
            "architectures": getattr(self.config, "architectures", []),
            "parameters": parameter_count,
            "device": self.device.upper(),
            "loaded_at": self.loaded_at,
            "load_seconds": self.load_seconds,
            "phase": self.phase,
            "stage": self.stage,
            "progress": 100,
            "downloaded_bytes": self.downloaded_bytes,
            "total_bytes": self.total_bytes,
            "progress_updated_at": self.progress_updated_at,
        }
