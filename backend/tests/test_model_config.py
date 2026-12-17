from types import SimpleNamespace

import pytest

from backend.sentiment import SentimentService


def test_default_model_is_verified_indobert_candidate():
    service = SentimentService()
    assert service.name == "DarrenC08/indobert-smsa-sentiment"


def test_cached_download_progress_counts_complete_and_partial_files(tmp_path):
    complete_name = "complete-hash"
    partial_name = "partial-hash"
    (tmp_path / complete_name).write_bytes(b"x" * 50)
    (tmp_path / f"{partial_name}.resume.incomplete").write_bytes(b"x" * 40)
    (tmp_path / f"{partial_name}.stale.incomplete").write_bytes(b"x" * 20)
    files = [
        SimpleNamespace(size=50, blob_id=complete_name, lfs=None),
        SimpleNamespace(size=100, blob_id=None, lfs=SimpleNamespace(size=100, sha256=partial_name)),
        SimpleNamespace(size=25, blob_id="not-cached", lfs=None),
    ]

    downloaded, total = SentimentService.cached_download_bytes(files, tmp_path)

    assert downloaded == 90
    assert total == 175


def _config(**overrides):
    values = {
        "model_type": "bert",
        "architectures": ["BertForSequenceClassification"],
        "num_labels": 3,
        "id2label": {0: "negative", 1: "neutral", 2: "positive"},
    }
    values.update(overrides)
    return SimpleNamespace(**values)


def test_validate_config_accepts_three_class_indobert_without_loading_weights(monkeypatch):
    service = SentimentService()
    monkeypatch.setattr("backend.sentiment.AutoConfig.from_pretrained", lambda name: _config())

    service.validate_config()

    assert service.config.model_type == "bert"


@pytest.mark.parametrize(
    ("overrides", "message"),
    [
        ({"model_type": "roberta"}, "model_type"),
        ({"architectures": ["RobertaForSequenceClassification"]}, "architectures"),
        ({"num_labels": 5}, "tepat tiga label"),
        ({"id2label": {0: "negative", 1: "neutral", 2: "other"}}, "id2label"),
    ],
)
def test_validate_config_rejects_unsupported_model_config(monkeypatch, overrides, message):
    service = SentimentService()
    monkeypatch.setattr(
        "backend.sentiment.AutoConfig.from_pretrained",
        lambda name: _config(**overrides),
    )

    with pytest.raises(RuntimeError, match=message):
        service.validate_config()
