import re
import csv
from functools import lru_cache
from pathlib import Path


@lru_cache(maxsize=1)
def _slang_normalizer():
    slang_path = Path(__file__).resolve().parent / "data" / "slang_id.csv"
    with slang_path.open(encoding="utf-8", newline="") as file:
        replacements = {row["slang"]: row["normal"] for row in csv.DictReader(file)}
    if not replacements:
        raise RuntimeError(f"Kamus slang kosong: {slang_path}")
    pattern = re.compile(
        r"(?<!\w)(?:" + "|".join(re.escape(word) for word in sorted(replacements, key=len, reverse=True)) + r")(?!\w)",
        re.IGNORECASE,
    )
    return replacements, pattern


def clean_indobert(text: str) -> str:
    text = re.sub(r"https?://\S+|www\.\S+", " ", text or "")
    text = re.sub(r"\s+", " ", text).strip()
    replacements, pattern = _slang_normalizer()
    return pattern.sub(lambda match: replacements[match.group(0).lower()], text)
