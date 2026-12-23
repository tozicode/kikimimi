// 聞き流しの音声を端末の中で作る。
// 画面を消すと Web Audio は止まってしまうので、先に 1 本の WAV にして <audio> で鳴らす。

import * as Tone from "tone";
import type { Drill } from "../quiz/drills";
import { listeningItem, voiceFiles } from "../quiz/listening";
import { makeQuestion } from "../quiz/session";
import type { AnswerRecord } from "../quiz/stats";
import { type InstrumentId, createSampler, loadInstrument } from "./player";

/** 声と低めの和音には十分で、10 分でも約 29MB に収まる */
const SAMPLE_RATE = 24000;
/** 声と和音の音量をそろえる補正（dB） */
const VOICE_VOLUME = 2;

function wavHeader(dataBytes: number): ArrayBuffer {
  const buf = new ArrayBuffer(44);
  const v = new DataView(buf);
  const ascii = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  ascii(0, "RIFF");
  v.setUint32(4, 36 + dataBytes, true);
  ascii(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // モノラル
  v.setUint32(24, SAMPLE_RATE, true);
  v.setUint32(28, SAMPLE_RATE * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  ascii(36, "data");
  v.setUint32(40, dataBytes, true);
  return buf;
}

function toPcm16(samples: Float32Array): Int16Array<ArrayBuffer> {
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) pcm[i] = Math.max(-1, Math.min(1, samples[i])) * 32767;
  return pcm;
}

/**
 * minutes 分ぶんの問題を並べた WAV を作る。メモリを使いすぎないよう、1 問ずつ音にしてつなぐ。
 * onProgress には 0〜1 の進み具合を渡す。signal で中止できる。
 */
export async function buildListening(
  drill: Drill,
  instrument: InstrumentId,
  history: AnswerRecord[],
  minutes: number,
  onProgress: (rate: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  const buffers = await loadInstrument(instrument);
  const files = new Set(drill.choices.flatMap((c) => voiceFiles(drill, [c.id])));
  const voices = new Map(
    await Promise.all(
      [...files].map(async (file) => {
        const url = `${import.meta.env.BASE_URL}voices/zundamon/${file}.mp3`;
        return [file, await new Tone.ToneAudioBuffer().load(url)] as const;
      }),
    ),
  );

  const parts: Int16Array<ArrayBuffer>[] = [];
  let seconds = 0;
  let prev: string | undefined;
  while (seconds < minutes * 60) {
    signal.throwIfAborted();
    const q = makeQuestion(drill, history, Math.random, prev);
    prev = q.answer.at(-1);
    const speech = voiceFiles(drill, q.answer).map((f) => voices.get(f)!);
    const item = listeningItem(drill, q, speech.reduce((s, v) => s + v.duration, 0));
    const rendered = await Tone.Offline(
      () => {
        const sampler = createSampler(instrument, buffers);
        for (const e of item.events) {
          const names = e.notes.map((m) => Tone.Frequency(m, "midi").toNote());
          sampler.triggerAttackRelease(names, e.dur, e.at);
        }
        let at = item.voiceAt;
        for (const voice of speech) {
          new Tone.Player({ url: voice, volume: VOICE_VOLUME }).toDestination().start(at);
          at += voice.duration;
        }
      },
      item.duration,
      1,
      SAMPLE_RATE,
    );
    parts.push(toPcm16(rendered.getChannelData(0)));
    seconds += item.duration;
    onProgress(Math.min(1, seconds / (minutes * 60)));
  }
  signal.throwIfAborted();
  return new Blob([wavHeader(parts.reduce((s, p) => s + p.byteLength, 0)), ...parts], { type: "audio/wav" });
}
