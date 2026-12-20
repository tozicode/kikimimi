// 音名（オクターブを持たない、綴りつきの音）の扱い。
// 異名同音を正しく綴るため、音は「文字名＋変化記号」で持ち、半音の数だけでは決めない。

/** 文字名の番号（0=C, 1=D, … 6=B） */
export type Letter = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** 綴りつきの音名。acc は変化記号（+1=♯、-1=♭、±2=ダブル） */
export interface Note {
  letter: Letter;
  acc: number;
}

const LETTER_NAMES = ["C", "D", "E", "F", "G", "A", "B"];
/** 各文字名の幹音のピッチクラス */
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];

export function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/** 音名のピッチクラス（0〜11、C=0） */
export function pitchClass(n: Note): number {
  return mod(LETTER_PC[n.letter] + n.acc, 12);
}

const ACC_SYMBOLS: Record<number, string> = { [-2]: "𝄫", [-1]: "♭", 0: "", 1: "♯", 2: "𝄪" };

/** 表示用の音名（例: "F♯"、"B♭"） */
export function noteName(n: Note): string {
  const sym = ACC_SYMBOLS[n.acc];
  if (sym === undefined) throw new Error(`扱えない変化記号です: ${n.acc}`);
  return LETTER_NAMES[n.letter] + sym;
}

/** "F#" や "Bb" のような表記から音名を作る（主にテスト・定数定義用） */
export function parseNote(s: string): Note {
  const letter = LETTER_NAMES.indexOf(s[0].toUpperCase());
  if (letter < 0) throw new Error(`音名として読めません: ${s}`);
  let acc = 0;
  for (const c of s.slice(1)) {
    if (c === "#" || c === "♯") acc += 1;
    else if (c === "b" || c === "♭") acc -= 1;
    else throw new Error(`音名として読めません: ${s}`);
  }
  return { letter: letter as Letter, acc };
}

/**
 * 音程ぶん上の音を綴る。
 * steps は文字名の差（3度なら 2）、semis は半音の数（長3度なら 4）。
 */
export function transpose(n: Note, steps: number, semis: number): Note {
  const letter = mod(n.letter + steps, 7) as Letter;
  const target = mod(pitchClass(n) + semis, 12);
  // 幹音からのずれを -6〜+5 に収める
  const acc = mod(target - LETTER_PC[letter] + 6, 12) - 6;
  return { letter, acc };
}

/** ピッチクラスに対する綴りの候補（変化記号が 1 個以内のもの） */
export function spellingsOf(pc: number): Note[] {
  const result: Note[] = [];
  for (let letter = 0; letter < 7; letter++) {
    const acc = mod(pc - LETTER_PC[letter] + 6, 12) - 6;
    if (Math.abs(acc) <= 1) result.push({ letter: letter as Letter, acc });
  }
  // 幹音 → ♯ → ♭ の順に並べる
  return result.sort((a, b) => Math.abs(a.acc) - Math.abs(b.acc) || b.acc - a.acc);
}
