from sqlalchemy import create_engine, inspect
from sqlalchemy.orm import declarative_base, sessionmaker

engine = create_engine("sqlite:///./backend/orbit.db", connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def migrate_schema():
    inspector = inspect(engine)
    if "reviews" in inspector.get_table_names():
        columns = {column["name"] for column in inspector.get_columns("reviews")}
        if "label" not in columns:
            with engine.begin() as connection:
                connection.exec_driver_sql("ALTER TABLE reviews ADD COLUMN label VARCHAR")
