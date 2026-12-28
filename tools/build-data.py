#!/usr/bin/env python3
"""Turn a Monkeytype checkout into app/data/words.js and app/data/quotes.js.

usage: tools/build-data.py /path/to/monkeytype
"""
import json, pathlib, sys

src = pathlib.Path(sys.argv[1]) / "frontend/static"
out = pathlib.Path(__file__).resolve().parent.parent / "app/data"

# Lists offered in the app, by Monkeytype file name.
LANGS = """english english_1k english_5k english_10k english_contractions
english_commonly_misspelled english_doubleletter english_medical english_legal
french french_1k spanish spanish_1k portuguese portuguese_1k german german_1k
italian italian_1k dutch dutch_1k swedish_1k polish_2k turkish_1k indonesian_1k
latin esperanto_1k swahili_1k hausa_1k yoruba_1k kinyarwanda zulu shona_1k
afrikaans_1k russian_1k ukrainian_1k""".split()
CODE = """python javascript typescript bash c c++ csharp java go rust html css sql
lua matlab julia r latex dart kotlin haskell nix""".split()


def words(name):
    raw = json.loads((src / f"languages/{name}.json").read_text())["words"]
    seen, keep = set(), []
    for entry in raw:
        for w in str(entry).split():        # an entry can hold several words
            if w not in seen:
                seen.add(w)
                keep.append(w)
    return keep


def emit(path, var, value):
    text = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    path.write_text(f"window.{var}={text};\n")
    print(path.name, f"{path.stat().st_size / 1e6:.2f} MB")


out.mkdir(parents=True, exist_ok=True)
emit(out / "words.js", "WORDS", {n: words(n) for n in LANGS})
emit(out / "codewords.js", "CODEWORDS", {n: words(f"code_{n}") for n in CODE} | {"git": words("git")})
quotes = json.loads((src / "quotes/english.json").read_text())["quotes"]
rows = [[" ".join(q["text"].split()), q["source"]] for q in quotes if q["length"] <= 1200]
emit(out / "quotes.js", "QUOTES", rows)
print(len(rows), "quotes")
