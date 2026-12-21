// 統計画面：ドリルごとの正答率と、混同しやすいペア。

import { DRILLS, type Drill } from "../quiz/drills";
import { confusions, tallyByAnswer } from "../quiz/stats";
import { h, mount } from "./dom";
import { showHome } from "./home";
import { getHistory } from "./store";

const pct = (c: number, t: number) => `${Math.round((c / t) * 100)}%`;

function drillSection(drill: Drill): HTMLElement | null {
  const history = getHistory();
  const byAnswer = tallyByAnswer(history, drill.id);
  if (byAnswer.size === 0) return null;
  const label = (id: string) => drill.choices.find((c) => c.id === id)?.label ?? id;

  let correct = 0;
  let total = 0;
  for (const t of byAnswer.values()) {
    correct += t.correct;
    total += t.total;
  }

  const rows = drill.choices
    .filter((c) => byAnswer.has(c.id))
    .map((c) => {
      const t = byAnswer.get(c.id)!;
      return h(
        "div",
        { class: "bar-row" },
        h("span", { class: "bar-label" }, c.label),
        h("span", { class: "bar" }, h("span", { class: "bar-fill", style: `width:${(t.correct / t.total) * 100}%` })),
        h("span", { class: "bar-value" }, `${pct(t.correct, t.total)}（${t.total}）`),
      );
    });

  const top = confusions(history, drill.id).slice(0, 5);
  return h(
    "section",
    { class: "stats-drill" },
    h("h2", {}, drill.title),
    h("p", {}, `全 ${total} ${drill.length > 1 ? "コード" : "問"}で正答率 ${pct(correct, total)}`),
    ...rows,
    top.length > 0
      ? h(
          "div",
          { class: "confusions" },
          h("h3", {}, "よく間違えるペア"),
          h(
            "ul",
            {},
            top.map((c) => h("li", {}, `${label(c.answer)} を ${label(c.given)} と答えた ×${c.count}`)),
          ),
        )
      : null,
  );
}

export function showStats(): void {
  const sections = DRILLS.map(drillSection).filter((s): s is HTMLElement => s !== null);
  mount(
    h("header", { class: "quiz-header" }, h("button", { class: "small secondary", onclick: showHome }, "戻る"), h("span", { class: "quiz-title" }, "統計")),
    ...(sections.length > 0 ? sections : [h("p", { class: "center" }, "まだ記録がありません。")]),
  );
}
