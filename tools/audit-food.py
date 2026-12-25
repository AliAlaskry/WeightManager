"""Search the public USDA SR Legacy CSV archive for reference foods.

Usage: python tools/audit-food.py "peanuts, all types" "rice, white, long-grain"
Download the archive from https://fdc.nal.usda.gov/download-datasets/
and save as tools/usda-sr.zip. This utility never changes application data.
"""
import csv
import io
import json
import sys
import zipfile
from pathlib import Path

archive = zipfile.ZipFile(Path(__file__).with_name("usda-sr.zip"))


def rows(name):
    path = next(p for p in archive.namelist() if p.endswith("/" + name))
    with archive.open(path) as stream:
        yield from csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig"))


foods = {r["fdc_id"]: r["description"] for r in rows("food.csv")}
if sys.argv[1:2] == ["--portions"]:
    ids = set(sys.argv[2:])
    print(json.dumps([[r["fdc_id"], r["amount"], r["portion_description"],
                       r["modifier"], r["gram_weight"]]
                      for r in rows("food_portion.csv") if r["fdc_id"] in ids]))
    sys.exit()
queries = [q.lower() for q in sys.argv[1:]]
matches = {i: d for i, d in foods.items() if any(q in d.lower() for q in queries)}
nutrients = {}
for row in rows("food_nutrient.csv"):
    if row["fdc_id"] in matches and row["nutrient_id"] in ("1008", "1003"):
        nutrients.setdefault(row["fdc_id"], {})[row["nutrient_id"]] = row["amount"]
print(json.dumps([[i, d, nutrients.get(i, {}).get("1008"), nutrients.get(i, {}).get("1003")]
                  for i, d in matches.items()], ensure_ascii=True))
