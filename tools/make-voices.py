"""聞き流しモードの答えの声を、VOICEVOX（ずんだもん・ノーマル）で作る。

VOICEVOX のエンジンを起動してから実行する（ffmpeg も必要）：
    python tools/make-voices.py
"""

import json
import subprocess
import urllib.parse
import urllib.request
from pathlib import Path

ENGINE = "http://127.0.0.1:50021"
SPEAKER = 3  # ずんだもん（ノーマル）
OUT = Path(__file__).resolve().parent.parent / "public" / "voices" / "zundamon"

# ファイル名（src/quiz/listening.ts の voiceFile と対応）→ 答えの読み。「答えは、○○なのだ」と読む
READINGS = {
    # 度数
    "I": "ワン",
    "II": "ツー",
    "III": "スリー",
    "IV": "フォー",
    "V": "ファイブ",
    "VI": "シックス",
    "VII": "セブン",
    "IImin": "ツーマイナー",
    "IIImin": "スリーマイナー",
    "VImin": "シックスマイナー",
    "VIImin-b5": "セブンマイナーフラットファイブ",
    "Imaj7": "ワンメジャーセブン",
    "IImin7": "ツーマイナーセブン",
    "IIImin7": "スリーマイナーセブン",
    "IVmaj7": "フォーメジャーセブン",
    "V7": "ファイブセブン",
    "VImin7": "シックスマイナーセブン",
    "VIImin7-b5": "セブンマイナーセブンフラットファイブ",
    "IVmin": "フォーマイナー",
    "bIII": "フラットスリー",
    "bVI": "フラットシックス",
    "bVII": "フラットセブン",
    "I7": "ワンセブン",
    "II7": "ツーセブン",
    "III7": "スリーセブン",
    "VI7": "シックスセブン",
    "Imin": "ワンマイナー",
    "Vmin": "ファイブマイナー",
    # コードの種類
    "major": "メジャー",
    "minor": "マイナー",
    "min-b5": "マイナーフラットファイブ",
    "aug": "オーギュメント",
    "maj7": "メジャーセブン",
    "7": "セブン",
    "min7": "マイナーセブン",
    "min7-b5": "マイナーセブンフラットファイブ",
    "dim7": "ディミニッシュセブン",
    "sus4": "サスフォー",
    "sus2": "サスツー",
    "add9": "アドナイン",
    "min-add9": "マイナーアドナイン",
    "6": "シックス",
    "min6": "マイナーシックス",
    "maj9": "メジャーナイン",
    "min9": "マイナーナイン",
    "9": "ナイン",
    "maj7-s11": "メジャーセブンシャープイレブン",
    "min11": "マイナーイレブン",
    "7-b9": "セブンフラットナイン",
    "7-s9": "セブンシャープナイン",
    # 定番進行
    "oudou": "王道進行",
    "komuro": "コムロ進行",
    "marusa": "マルサ進行",
    "poppunk": "ポップパンク進行",
    "canon": "カノン進行",
    "doowop": "ドゥーワップ進行",
    "twofive": "ツーファイブ",
    "flat67": "フラットシックス、フラットセブン、ワン",
}

# 進行の書き取りで「答えは」「フォー」「ファイブ」「なのだ」とつないで読むための短い声（word-○○.mp3）
WORDS = ["I", "IImin", "IIImin", "IV", "V", "VImin", "IVmin", "bIII", "bVI", "bVII", "II7", "III7", "VI7", "Imin", "Vmin"]


# 自動の読みだと抑揚が不自然になるものの、アクセントを指定した読み（AquesTalk 風の記法）
KANA = {
    "IImin7": "コタ'エワ、ツウマイナアセ'ブンナ/ノダ'",
    "komuro": "コタ'エワ、コムロシ'ンコオナ/ノダ'",
    "suffix": "ナノダ'",
}


def post(path: str, params: dict, body: bytes = b"") -> bytes:
    url = f"{ENGINE}{path}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as res:
        return res.read()


def synthesize(name: str, text: str, pause: float | None = None) -> None:
    """pause を渡すと、前後の無音をその秒数にする"""
    query = json.loads(post("/audio_query", {"text": text, "speaker": SPEAKER}))
    if name in KANA:
        params = {"text": KANA[name], "speaker": SPEAKER, "is_kana": "true"}
        query["accent_phrases"] = json.loads(post("/accent_phrases", params))
        query["kana"] = KANA[name]
    if pause is not None:
        query["prePhonemeLength"] = query["postPhonemeLength"] = pause
    wav = post("/synthesis", {"speaker": SPEAKER}, json.dumps(query).encode())
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", "-", "-ac", "1", "-b:a", "40k", str(OUT / f"{name}.mp3")],
        input=wav,
        check=True,
    )
    print(name, query["kana"])


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, reading in READINGS.items():
        synthesize(name, f"答えは、{reading}なのだ")
    for name in WORDS:
        synthesize(f"word-{name}", READINGS[name], pause=0.05)
    synthesize("prefix", "答えは", pause=0.05)
    synthesize("suffix", "なのだ", pause=0.05)


if __name__ == "__main__":
    main()
