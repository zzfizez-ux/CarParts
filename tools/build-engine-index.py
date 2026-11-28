"""Build the PartKryx engine index from the pinned vehicle-makes-models engines.csv."""

import csv
import json
from collections import defaultdict
from pathlib import Path
import sys


def clean_label(label):
    translation = str.maketrans({char: "" for char in "?]${"})
    return " ".join(label.translate(translation).replace("”", " Zoll").split())


def build(csv_path):
    chunks = [defaultdict(lambda: defaultdict(lambda: defaultdict(set))) for _ in range(16)]
    with open(csv_path, encoding="utf-8", newline="") as source:
        for row in csv.DictReader(source):
            group = row["make_group"]
            make, model, generation = (row[key].strip() for key in ("make", "model", "generation"))
            label = clean_label(row["engine_label"])
            start, end = (int(row[key] or 0) for key in ("gen_year_start", "gen_year_end"))
            if not all((group, make, model, generation, label, start)):
                continue
            if row["fuel_type"] == "Electric":
                label += " – Elektro"
            shard = sum(map(ord, group)) % len(chunks)
            chunks[shard][make][model][(generation, start, end)].add(label)

    target = Path(__file__).resolve().parents[1] / "data" / "engine-variants"
    target.mkdir(parents=True, exist_ok=True)
    for index, chunk in enumerate(chunks):
        data = {
            make: {
                model: [[name, start, end, sorted(labels)] for (name, start, end), labels in sorted(rows.items())]
                for model, rows in sorted(models.items())
            }
            for make, models in sorted(chunk.items())
        }
        (target / f"{index}.json").write_text(
            json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8"
        )


if __name__ == "__main__":
    build(sys.argv[1])
