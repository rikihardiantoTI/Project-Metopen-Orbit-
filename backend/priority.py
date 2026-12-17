SEVERITY_WORDS = {
    5: ["kecelakaan", "rusak permanen", "hilang semua", "tidak bisa masuk", "banned", "diblokir"],
    4: ["kehilangan", "hilang", "bocor", "tidak bisa", "error", "crash", "bayar", "charged"],
    3: ["lag", "lambat", "gangguan", "berulang", "iklan", "premium"],
    2: ["kurang", "bingung", "seharusnya", "mahal"],
}

TOPIC_KEYWORDS = {
    "Gagal Pemutaran/Audio": ["lagu", "musik", "audio", "putar", "pemutaran", "suara"],
    "Antarmuka/Bug UI": ["tampilan", "layar", "bug", "app", "aplikasi", "ui"],
    "Playlist/Library Hilang": ["playlist", "lagu hilang", "library", "koleksi", "disimpan"],
    "Langganan/Pembayaran": ["premium", "bayar", "langganan", "billing", "tagihan", "refund"],
    "Iklan Berlebihan": ["iklan", "iklan terlalu", "ads"],
    "Login/Akun": ["login", "masuk", "akun", "password", "sandi"],
    "Performa": ["lambat", "lemot", "baterai", "crash", "error"],
    "Fitur/Pembaruan": ["fitur", "update", "pembaruan", "sesudah update"],
}


def classify_topics(text: str, taxonomy: list[str] | None = None) -> list[str]:
    text = (text or "").lower()
    keywords_by_topic = {
        name: words for name, words in TOPIC_KEYWORDS.items()
        if taxonomy is None or name in taxonomy
    }
    if taxonomy:
        for item in taxonomy:
            if ":" in item:
                name, words = item.split(":", 1)
                keywords = [word.strip().lower() for word in words.split(",") if word.strip()]
                if keywords:
                    keywords_by_topic[name.strip()] = keywords
    found = [name for name, words in keywords_by_topic.items() if any(word in text for word in words)]
    return found or ["Lainnya"]


def severity(text: str, rating: int | None) -> int:
    text = (text or "").lower()
    score = 1
    for level in (5, 4, 3, 2):
        if any(word in text for word in SEVERITY_WORDS[level]):
            score = level
            break
    if rating is not None:
        score = max(score, 6 - max(1, min(5, rating)))
    return max(1, min(5, score))


def priority_score(frequency_ratio: float, average_severity: float) -> float:
    return round(max(0.0, min(100.0, frequency_ratio * average_severity * 20.0)), 2)
