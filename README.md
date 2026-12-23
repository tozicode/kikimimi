# kikimimi（聞き耳）

コード音感を鍛える訓練アプリ。曲を聴いて「この展開いいな」と思ったコードを聴き取れるようになるのが目的です。

https://tozicode.github.io/kikimimi/

- スマホのホーム画面に追加すると、アプリとしてオフラインでも使えます
- イヤホンでの練習をおすすめします

## 開発

```
npm install
npm run dev    # 開発サーバー
npm test       # テスト
npm run build  # 本番ビルド（dist/）
```

main に push すると GitHub Actions がテスト・ビルドして GitHub Pages に公開します。

## クレジット

- ピアノ音源: [Salamander Grand Piano](https://tonejs.github.io/audio/salamander/)（Alexander Holm, CC-BY 3.0）
- ギター音源: [Fluid R3 GM SoundFont](https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/)（Frank Wen, CC-BY 3.0）
- 読み上げ: VOICEVOX:ずんだもん（[利用について](public/voices/zundamon/README.md)）
