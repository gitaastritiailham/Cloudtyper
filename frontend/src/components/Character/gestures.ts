// ============================================================
//  キャラクターの「動き」を全部ここに書く（このファイルだけ触れば動きを増やせる）
// ============================================================
//
//  動き = 「骨をどれだけ回すか」を、時間（k）の関数で書いたもの
//    k = 0 → 1（動きの進み具合）
//    pose(k, t) が「いつもの姿勢からの差」を返す（足し算なので、0 = 何もしない）
//
//  回す向きの覚え方（Z 軸＝腕の上げ下げ）
//    右腕：マイナスで上がる   左腕：プラスで上がる
//    頭・背中・首（X 軸）：プラスでお辞儀（前に倒れる）
//    頭（Z 軸）：首をかしげる   頭（Y 軸）：左右を向く
//  数字の単位はラジアン（1.57 ≒ 90 度）。迷ったら 0.1 ずつ変えて見る。
//
import type { VRMHumanBoneName } from '@pixiv/three-vrm'
import type { CharacterEvent } from '../../lib/characterBus'

export type Rot = { x?: number; y?: number; z?: number }
export type Pose = Partial<Record<VRMHumanBoneName, Rot>>
export type Mood = 'happy' | 'sad' | 'surprised' | 'relaxed' | 'angry'

// 口・まばたきの上書き（0〜1）。あくび・ウインクなどに使う
export type Face = Partial<
  Record<'aa' | 'ih' | 'ou' | 'ee' | 'oh' | 'blink' | 'blinkLeft' | 'blinkRight', number>
>

export type Gesture = {
  duration: number // 何秒かけるか
  mood?: Mood // 動いている間の表情
  face?: (k: number, t: number) => Face // 口・まばたき（任意）
  hop?: (k: number, t: number) => number // ジャンプの高さ（メートル）
  pose: (k: number, t: number) => Pose
}

// ---------- 道具 ----------
const PI = Math.PI
/** 山なり：0 → 1 → 0 */
const bell = (k: number) => Math.sin(PI * k)
/** 台形：すっと立ち上がり → 保つ → すっと戻る（動きの出入りをなめらかにする） */
const env = (k: number) => Math.min(1, k * 6, (1 - k) * 6)
/** なめらかな 0 → 1 */
const smooth = (k: number) => k * k * (3 - 2 * k)

// ---------- 動きの一覧 ----------
export const GESTURES = {
  // うなずく
  nod: {
    duration: 0.6,
    pose: (k) => ({ head: { x: 0.18 * bell(k) }, neck: { x: 0.06 * bell(k) } }),
  },

  // 首をかしげる（かわいい）
  headTilt: {
    duration: 1.8,
    pose: (k) => ({ head: { z: 0.22 * env(k) }, neck: { z: 0.06 * env(k) } }),
  },

  // 左右をきょろきょろ
  lookAround: {
    duration: 3,
    pose: (k) => ({
      head: { y: 0.45 * Math.sin(k * 2 * PI) * env(k) },
      neck: { y: 0.15 * Math.sin(k * 2 * PI) * env(k) },
    }),
  },

  // 考える：少し上を見て首をかしげる
  think: {
    duration: 2.4,
    mood: 'relaxed',
    pose: (k) => ({
      head: { z: -0.14 * env(k), x: -0.1 * env(k), y: 0.12 * env(k) },
    }),
  },

  // 手を振る（右腕）
  wave: {
    duration: 2.6,
    mood: 'happy',
    pose: (k, t) => ({
      rightUpperArm: { z: -1.8 * env(k) },
      rightLowerArm: { z: -0.6 * env(k) + Math.sin(t * 9) * 0.4 * env(k) },
      head: { z: 0.08 * env(k) },
    }),
  },

  // 両手を上げて喜ぶ ＋ ぴょんぴょん
  cheer: {
    duration: 1.4,
    mood: 'happy',
    hop: (k) => Math.abs(Math.sin(k * 2 * PI)) * 0.07 * env(k),
    pose: (k) => ({
      leftUpperArm: { z: 2.3 * env(k) },
      rightUpperArm: { z: -2.3 * env(k) },
      head: { x: -0.1 * env(k) },
    }),
  },

  // 拍手（胸の前で手を叩く）
  clap: {
    duration: 1.8,
    mood: 'happy',
    pose: (k, t) => {
      const c = Math.abs(Math.sin(t * 10)) // 0 = 手が合わさる / 1 = 少し離れる
      return {
        leftUpperArm: { z: -0.45 * env(k), x: -0.6 * env(k) },
        rightUpperArm: { z: 0.45 * env(k), x: -0.6 * env(k) },
        leftLowerArm: { y: -(1.1 + 0.25 * c) * env(k) }, // ひじを曲げる（左はマイナス・右はプラス）
        rightLowerArm: { y: (1.1 + 0.25 * c) * env(k) },
      }
    },
  },

  // きゃっ！：両手をほっぺに（照れる・うれしい）
  kyaa: {
    duration: 2,
    mood: 'happy',
    pose: (k) => ({
      leftUpperArm: { z: -0.5 * env(k), x: -0.9 * env(k) },
      rightUpperArm: { z: 0.5 * env(k), x: -0.9 * env(k) },
      leftLowerArm: { y: -1.5 * env(k) },
      rightLowerArm: { y: 1.5 * env(k) },
      head: { z: 0.1 * env(k) },
    }),
  },

  // ---------- ここから かわいい動き ----------

  // ハート：頭の上で両手を合わせる
  heart: {
    duration: 2.2,
    mood: 'happy',
    pose: (k) => ({
      leftUpperArm: { z: 2.5 * env(k), x: -0.1 * env(k) },
      rightUpperArm: { z: -2.5 * env(k), x: -0.1 * env(k) },
      leftLowerArm: { z: 1.5 * env(k) },
      rightLowerArm: { z: -1.5 * env(k) },
      head: { z: 0.12 * Math.sin(k * 6 * PI) * env(k) },
    }),
  },

  // ウインク
  wink: {
    duration: 1.4,
    mood: 'happy',
    face: (k) => ({ blinkRight: env(k) }),
    pose: (k) => ({ head: { z: 0.16 * env(k), y: 0.08 * env(k) } }),
  },

  // 敬礼！
  salute: {
    duration: 1.6,
    mood: 'happy',
    pose: (k) => ({
      rightUpperArm: { z: -1.1 * env(k), x: -0.5 * env(k) },
      rightLowerArm: { y: 2.0 * env(k) },
      head: { x: -0.05 * env(k) },
    }),
  },

  // ガッツポーズ（ファイト！）
  guts: {
    duration: 1.5,
    mood: 'happy',
    hop: (k) => bell(k) * 0.03,
    pose: (k) => ({
      leftUpperArm: { z: 1.0 * env(k), x: -0.2 * env(k) },
      rightUpperArm: { z: -1.0 * env(k), x: -0.2 * env(k) },
      leftLowerArm: { z: 1.2 * env(k) },
      rightLowerArm: { z: -1.2 * env(k) },
      head: { x: 0.05 * env(k) },
    }),
  },

  // ジャーン！（両手を広げる）
  tada: {
    duration: 1.8,
    mood: 'happy',
    hop: (k) => bell(k) * 0.06,
    pose: (k) => ({
      leftUpperArm: { z: 1.0 * env(k) },
      rightUpperArm: { z: -1.0 * env(k) },
      spine: { x: -0.08 * env(k) },
      head: { x: -0.12 * env(k) },
    }),
  },

  // ノリノリで踊る
  dance: {
    duration: 3.2,
    mood: 'happy',
    hop: (k, t = 0) => Math.abs(Math.sin(t * 6)) * 0.035 * env(k),
    pose: (k, t) => {
      const s = Math.sin(t * 6)
      return {
        hips: { y: 0.25 * s * env(k), z: 0.04 * s * env(k) },
        spine: { z: -0.06 * s * env(k) },
        leftUpperArm: { z: (0.9 + 0.7 * s) * env(k) },
        rightUpperArm: { z: (-0.9 + 0.7 * s) * env(k) },
        head: { z: 0.12 * s * env(k) },
      }
    },
  },

  // もじもじ（照れる）
  shy: {
    duration: 2.4,
    mood: 'happy',
    pose: (k, t) => ({
      leftUpperArm: { z: -0.3 * env(k), x: -0.3 * env(k) },
      rightUpperArm: { z: 0.3 * env(k), x: -0.3 * env(k) },
      leftLowerArm: { y: -0.7 * env(k) },
      rightLowerArm: { y: 0.7 * env(k) },
      hips: { y: 0.12 * Math.sin(t * 3) * env(k) },
      head: { x: 0.14 * env(k), z: 0.18 * env(k) },
    }),
  },

  // ぷんぷん！（ちょっとだけ怒る）
  puff: {
    duration: 1.8,
    mood: 'angry',
    pose: (k, t) => ({
      leftShoulder: { z: 0.18 * env(k) },
      rightShoulder: { z: -0.18 * env(k) },
      leftUpperArm: { z: 0.25 * env(k), x: -0.3 * env(k) },
      rightUpperArm: { z: -0.25 * env(k), x: -0.3 * env(k) },
      leftLowerArm: { y: -0.5 * env(k) },
      rightLowerArm: { y: 0.5 * env(k) },
      head: { y: 0.1 * Math.sin(t * 14) * env(k), x: 0.05 * env(k) },
    }),
  },

  // くすくす笑う
  giggle: {
    duration: 1.8,
    mood: 'happy',
    pose: (k, t) => ({
      leftShoulder: { z: 0.1 * Math.sin(t * 22) * env(k) },
      rightShoulder: { z: 0.1 * Math.sin(t * 22) * env(k) },
      spine: { x: 0.05 * Math.sin(t * 11) * env(k) },
      head: { z: 0.12 * env(k), x: 0.06 * env(k) },
    }),
  },

  // うんうん（深くうなずく）
  nodNod: {
    duration: 1.4,
    mood: 'relaxed',
    pose: (k) => ({
      head: { x: 0.16 * Math.abs(Math.sin(k * 2 * PI * 1.5)) * env(k) },
      neck: { x: 0.05 * Math.abs(Math.sin(k * 2 * PI * 1.5)) * env(k) },
    }),
  },

  // いやいや
  shakeNo: {
    duration: 1.2,
    pose: (k, t) => ({
      head: { y: 0.3 * Math.sin(t * 12) * env(k) },
      neck: { y: 0.1 * Math.sin(t * 12) * env(k) },
    }),
  },

  // こっち見てな（左の画面を指さす）
  pointLeft: {
    duration: 2.2,
    mood: 'relaxed',
    pose: (k) => ({
      rightUpperArm: { z: -1.2 * env(k) },
      rightLowerArm: { z: -0.1 * env(k) },
      head: { y: -0.3 * env(k) },
      neck: { y: -0.1 * env(k) },
    }),
  },

  // ふぁ〜あくび
  yawn: {
    duration: 3,
    mood: 'relaxed',
    face: (k) => ({ aa: 0.9 * env(k), blink: 0.7 * env(k) }),
    pose: (k) => ({
      head: { x: -0.18 * env(k) },
      spine: { x: -0.05 * env(k) },
      leftUpperArm: { z: 0.5 * env(k) },
      rightUpperArm: { z: -0.5 * env(k) },
    }),
  },

  // しょんぼり（ミスしたとき）
  shrug: {
    duration: 1.2,
    mood: 'sad',
    pose: (k) => ({
      leftShoulder: { z: 0.22 * env(k) },
      rightShoulder: { z: -0.22 * env(k) },
      leftUpperArm: { z: 0.3 * env(k) },
      rightUpperArm: { z: -0.3 * env(k) },
      head: { x: 0.15 * env(k), z: 0.1 * env(k) },
    }),
  },

  // びっくり：のけぞる
  surprise: {
    duration: 0.9,
    mood: 'surprised',
    hop: (k) => bell(k) * 0.03,
    pose: (k) => ({
      spine: { x: -0.1 * env(k) },
      head: { x: -0.1 * env(k) },
      leftUpperArm: { z: 0.4 * env(k) },
      rightUpperArm: { z: -0.4 * env(k) },
    }),
  },

  // お辞儀（おつかれさま）
  bow: {
    duration: 2,
    mood: 'relaxed',
    pose: (k) => ({
      spine: { x: 0.3 * env(k) },
      chest: { x: 0.2 * env(k) },
      neck: { x: 0.1 * env(k) },
      head: { x: 0.12 * env(k) },
    }),
  },

  // くるっと一回転（スカートがふわっとなる）
  twirl: {
    duration: 1.3,
    mood: 'happy',
    hop: (k) => bell(k) * 0.05,
    pose: (k) => ({ hips: { y: 2 * PI * smooth(k) } }),
  },

  // のび〜
  stretch: {
    duration: 3,
    mood: 'relaxed',
    pose: (k) => ({
      leftUpperArm: { z: 2.7 * env(k) },
      rightUpperArm: { z: -2.7 * env(k) },
      spine: { x: -0.12 * env(k) },
      chest: { x: -0.1 * env(k) },
      head: { x: -0.15 * env(k) },
    }),
  },

  // ゆらゆら
  sway: {
    duration: 3,
    pose: (k, t) => ({
      spine: { z: 0.08 * Math.sin(t * 2.2) * env(k) },
      head: { z: -0.06 * Math.sin(t * 2.2) * env(k) },
      hips: { z: 0.03 * Math.sin(t * 2.2) * env(k) },
    }),
  },
} satisfies Record<string, Gesture>

export type GestureName = keyof typeof GESTURES

// ---------- できごと → どの動きをするか ----------
// 配列に複数入れると、毎回ランダムに 1 つ選ばれる（飽きない）
export const REACTIONS: Record<CharacterEvent, GestureName[]> = {
  hello: ['wave', 'wink', 'headTilt'], // 表示されたとき（あいさつ）
  learn: ['think', 'headTilt', 'pointLeft'], // 読む画面（pointLeft = 左のターミナルを指さす）
  type: ['nod', 'nodNod'], // 打つ画面になった
  correct: [], // 正しいキー（うなずきは別処理なので空）
  miss: ['shrug', 'shakeNo', 'shy'], // ミス
  step: ['cheer', 'clap', 'guts', 'wink'], // 1 問クリア
  next: ['nod', 'nodNod'], // 次の問題へ（少しあと）
  finish: ['twirl', 'wave', 'kyaa', 'tada', 'heart', 'dance'], // 全部クリア
  // 結果画面：グレードごとに喜び方を変える
  gradeS: ['twirl', 'kyaa', 'tada', 'heart', 'dance'],
  gradeA: ['cheer', 'clap', 'guts', 'wink', 'salute'],
  gradeB: ['clap', 'nodNod', 'giggle'],
  gradeC: ['headTilt', 'guts', 'shy'],
}

// 何もしていないときに、たまにやる動き
export const IDLE_GESTURES: GestureName[] = [
  'lookAround',
  'headTilt',
  'stretch',
  'sway',
  'yawn',
  'giggle',
  'wink',
  'shy',
  'dance',
]
