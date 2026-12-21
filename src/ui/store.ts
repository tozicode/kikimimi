// 画面どうしで共有する状態（回答の記録と、選んだ音色）。

import type { InstrumentId } from "../audio/player";
import { type AnswerRecord, loadHistory, saveHistory } from "../quiz/stats";

let history: AnswerRecord[] = loadHistory();

export function getHistory(): AnswerRecord[] {
  return history;
}

export function addRecord(r: AnswerRecord): void {
  history = [...history, r];
  saveHistory(history);
}

const INSTRUMENT_KEY = "kikimimi.instrument";

export function getInstrument(): InstrumentId {
  return localStorage.getItem(INSTRUMENT_KEY) === "guitar" ? "guitar" : "piano";
}

export function setInstrument(id: InstrumentId): void {
  localStorage.setItem(INSTRUMENT_KEY, id);
}
