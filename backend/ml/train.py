"""Fine-tuning IndoBERT untuk klasifikasi sentimen 3 kelas.

Contoh data: CSV dengan kolom text,label; label: positif/netral/negatif.
"""
import argparse
from pathlib import Path

import pandas as pd
from sklearn.model_selection import train_test_split
from transformers import (
    AutoModelForSequenceClassification,
    AutoTokenizer,
    Trainer,
    TrainingArguments,
)
import torch


LABELS = ["positif", "netral", "negatif"]
BASE_MODEL = "indobenchmark/indobert-base-p1"


def parse_args():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", required=True)
    parser.add_argument("--output", default="backend/models/indobert-orbit")
    parser.add_argument("--epochs", type=int, default=5)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--max-length", type=int, default=128)
    return parser.parse_args()


class SentimentDataset(torch.utils.data.Dataset):
    def __init__(self, texts, labels, tokenizer, max_length):
        self.encodings = tokenizer(list(texts), truncation=True, padding=True, max_length=max_length)
        self.labels = labels

    def __getitem__(self, index):
        item = {key: torch.tensor(value[index]) for key, value in self.encodings.items()}
        item["labels"] = torch.tensor(self.labels[index])
        return item

    def __len__(self):
        return len(self.labels)


def main():
    args = parse_args()
    frame = pd.read_csv(args.data)
    if not {"text", "label"} <= set(frame.columns):
        raise ValueError("CSV wajib memiliki kolom text dan label.")

    frame["label"] = frame["label"].str.lower().str.strip()
    unknown = set(frame["label"]) - set(LABELS)
    if unknown:
        raise ValueError(f"Label tidak dikenal: {sorted(unknown)}")

    label2id = {label: index for index, label in enumerate(LABELS)}
    train_texts, eval_texts, train_labels, eval_labels = train_test_split(
        frame["text"].astype(str),
        frame["label"].map(label2id),
        test_size=0.2,
        random_state=42,
        stratify=frame["label"],
    )
    tokenizer = AutoTokenizer.from_pretrained(BASE_MODEL)
    model = AutoModelForSequenceClassification.from_pretrained(
        BASE_MODEL,
        num_labels=3,
        id2label={index: label for label, index in label2id.items()},
        label2id=label2id,
    )
    train_dataset = SentimentDataset(train_texts, train_labels.tolist(), tokenizer, args.max_length)
    eval_dataset = SentimentDataset(eval_texts, eval_labels.tolist(), tokenizer, args.max_length)

    training_args = TrainingArguments(
        output_dir=args.output,
        num_train_epochs=args.epochs,
        per_device_train_batch_size=args.batch_size,
        per_device_eval_batch_size=args.batch_size,
        eval_strategy="epoch",
        save_strategy="epoch",
        load_best_model_at_end=True,
        metric_for_best_model="eval_loss",
    )
    trainer = Trainer(model=model, args=training_args, train_dataset=train_dataset, eval_dataset=eval_dataset)
    trainer.train()
    Path(args.output).mkdir(parents=True, exist_ok=True)
    trainer.save_model(args.output)
    tokenizer.save_pretrained(args.output)
    print(f"Model tersimpan di {args.output}")


if __name__ == "__main__":
    main()
