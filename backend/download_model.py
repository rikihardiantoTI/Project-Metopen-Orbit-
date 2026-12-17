import argparse
import logging

from dotenv import load_dotenv

from .sentiment import SentimentService


def main():
    parser = argparse.ArgumentParser(description="Unduh model sentimen Orbit ke cache lokal.")
    parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    load_dotenv()
    service = SentimentService()
    service.validate_config()
    snapshot_path = service.download_snapshot()
    print(f"Model sudah tersimpan di cache Hugging Face: {snapshot_path}")
    print("Saat backend dijalankan nanti, model akan dimuat dari cache tanpa unduh ulang.")


if __name__ == "__main__":
    main()
