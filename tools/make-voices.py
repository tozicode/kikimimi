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

# ファイル名（src/quiz/listening.ts の voiceFile と対応）→ 答えの読み
READINGS = {
    "I": "ワン",
    "IImin": "ツーマイナー",
    "IIImin": "スリーマイナー",
    "IV": "フォー",
    "V": "ファイブ",
    "VImin": "シックスマイナー",
    "VIImin-b5": "セブンマイナーフラットファイブ",
}


def post(path: str, params: dict, body: bytes = b"") -> bytes:
    url = f"{ENGINE}{path}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as res:
        return res.read()


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, reading in READINGS.items():
        query = json.loads(post("/audio_query", {"text": f"答えは、{reading}なのだ", "speaker": SPEAKER}))
        wav = post("/synthesis", {"speaker": SPEAKER}, json.dumps(query).encode())
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", "-", "-ac", "1", "-b:a", "64k", str(OUT / f"{name}.mp3")],
            input=wav,
            check=True,
        )
        print(name, query["kana"])


if __name__ == "__main__":
    main()
