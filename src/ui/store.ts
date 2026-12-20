// 画面どうしで共有する状態（回答の記録）。

import { type AnswerRecord, loadHistory, saveHistory } from "../quiz/stats";

let history: AnswerRecord[] = loadHistory();

export function getHistory(): AnswerRecord[] {
  return history;
}

export function addRecord(r: AnswerRecord): void {
  history = [...history, r];
  saveHistory(history);
}
