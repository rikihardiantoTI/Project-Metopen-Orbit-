from backend.preprocessing import clean_indobert


def test_light_cleaning_keeps_indonesian_text():
    result = clean_indobert("  Lagu ini   mantap banget https://example.com ")
    assert "https://" not in result
    assert "sangat" in result
    assert "   " not in result
