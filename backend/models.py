from sqlalchemy import Column, Float, Integer, String, Text, DateTime
from sqlalchemy.sql import func
from .database import Base


class Review(Base):
    __tablename__ = "reviews"
    id = Column(Integer, primary_key=True)
    review_id = Column(String, unique=True, index=True)
    content = Column(Text, nullable=False)
    score = Column(Integer)
    at = Column(DateTime)
    user_name = Column(String)
    source = Column(String, default="upload")
    sentiment = Column(String)
    label = Column(String)
    prob_positive = Column(Float)
    prob_neutral = Column(Float)
    prob_negative = Column(Float)
    model_name = Column(String)
    topics = Column(Text)
    severity = Column(Integer)
    priority_score = Column(Float)
    created_at = Column(DateTime, server_default=func.now())


class Setting(Base):
    __tablename__ = "settings"
    key = Column(String, primary_key=True)
    value = Column(Text)


class Conversation(Base):
    __tablename__ = "conversations"
    id = Column(Integer, primary_key=True)
    title = Column(String)
    created_at = Column(DateTime, server_default=func.now())


class Message(Base):
    __tablename__ = "messages"
    id = Column(Integer, primary_key=True)
    conversation_id = Column(Integer, index=True)
    role = Column(String)
    content = Column(Text)
    created_at = Column(DateTime, server_default=func.now())
