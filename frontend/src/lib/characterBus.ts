// タイピング画面 → キャラクターへの「できごと」の連絡係
// （props を何段も渡さなくていいように、小さなイベントで繋ぐ）
export type CharacterEvent =
  | 'hello' // キャラクターが表示された（あいさつ）
  | 'learn' // 読む画面になった
  | 'type' // 打つ画面になった
  | 'correct' // 正しいキーを打った
  | 'miss' // ミスした
  | 'step' // 1 問打ち終えた
  | 'next' // 次の問題へ移るとき（step の少しあと）
  | 'finish' // 全部打ち終えた
  | 'gradeS' // 結果画面：グレード S
  | 'gradeA'
  | 'gradeB'
  | 'gradeC'

const EVENTS: CharacterEvent[] = ['hello', 'learn', 'type', 'correct', 'miss', 'step', 'next', 'finish', 'gradeS', 'gradeA', 'gradeB', 'gradeC']
const bus = new EventTarget()

export function emitCharacter(e: CharacterEvent) {
  bus.dispatchEvent(new Event(e))
}

// 購読する。戻り値の関数を呼ぶと解除（useEffect の cleanup にそのまま返せる）
export function onCharacter(fn: (e: CharacterEvent) => void): () => void {
  const handler = (ev: Event) => fn(ev.type as CharacterEvent)
  EVENTS.forEach((name) => bus.addEventListener(name, handler))
  return () => EVENTS.forEach((name) => bus.removeEventListener(name, handler))
}

// ---------- 動きを直接指定して再生する（動きの確認用） ----------
// ブラウザのコンソールで  gesture('wave')  と打つと再生される
const GESTURE_EVENT = 'gesture'

export function emitGesture(name: string) {
  bus.dispatchEvent(new CustomEvent(GESTURE_EVENT, { detail: name }))
}

export function onGesture(fn: (name: string) => void): () => void {
  const handler = (ev: Event) => fn((ev as CustomEvent<string>).detail)
  bus.addEventListener(GESTURE_EVENT, handler)
  return () => bus.removeEventListener(GESTURE_EVENT, handler)
}
