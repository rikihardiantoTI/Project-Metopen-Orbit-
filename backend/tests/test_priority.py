import json

from backend.priority import classify_topics, severity, priority_score
from backend.database import Base
from backend.main import recalculate_priority_scores
from backend.models import Review
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker


def test_topic_classification_is_multi_topic():
    topics = classify_topics("lagu gagal diputar dan iklan terlalu sering")
    assert "Gagal Pemutaran/Audio" in topics
    assert "Iklan Berlebihan" in topics


def test_severity_is_bounded_and_rating_affects_it():
    assert severity("akun diblokir", 1) == 5
    assert severity("biasa saja", 5) == 1


def test_priority_formula_is_bounded():
    assert priority_score(1.0, 5) == 100.0
    assert 0 <= priority_score(0.2, 2) <= 100


def test_review_priorities_use_topic_frequency_and_average_severity():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine)()
    session.add_all([
        Review(review_id="a", content="a", sentiment="negatif", topics=json.dumps(["Audio"]), severity=5, priority_score=0),
        Review(review_id="b", content="b", sentiment="negatif", topics=json.dumps(["Audio"]), severity=3, priority_score=0),
        Review(review_id="c", content="c", sentiment="negatif", topics=json.dumps(["UI"]), severity=5, priority_score=0),
    ])
    session.commit()

    recalculate_priority_scores(session)

    assert session.query(Review).filter_by(review_id="a").one().priority_score == 53.33
    assert session.query(Review).filter_by(review_id="b").one().priority_score == 53.33
    assert session.query(Review).filter_by(review_id="c").one().priority_score == 33.33
    session.close()
    engine.dispose()
