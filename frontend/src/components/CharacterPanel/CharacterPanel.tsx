import { useCallback, useEffect, useRef, useState } from 'react'
import { Character } from '../Character/Character'
import { onCharacter, type CharacterEvent } from '../../lib/characterBus'
import { fetchCharacterMessages } from '../../lib/api'
import styles from './CharacterPanel.module.css'

type Props = {
  modelSrc?: string // public フォルダの VRM。読み込めなければ点線の枠を出す
}

// ============================================================
//  セリフ（関西弁）。配列に何個入れてもOK → 毎回ランダムに 1 つ選ばれる
//  ↓ は「予備」。Supabase の character_messages から読めたら、そちらが優先される
//  （ネットがつながらない・テーブルが空のときは、これが使われる）
// ============================================================

// できごとに合わせたセリフ（'correct' は 1 文字ごとに出ると多すぎるので無し）
const MESSAGES: Partial<Record<CharacterEvent, string[]>> = {
  hello: ['こんにちは〜！', 'あっ、来てくれたんや！', '今日もよろしくな〜！', '待ってたで〜！'],
  learn: ['まずは読んでみよか！', 'ゆっくり確認してな〜', 'どんなコマンドか見てみよ！', '焦らんで大丈夫やで！'],
  type: ['ほな、やってみよか！', 'さあ、打ってみよう！', 'いけるいける！', '準備できた？いくで〜！'],
  miss: ['あっ、惜しい！', '大丈夫！もう一回！', '焦らんでええよ〜', 'もうちょっとやで！', 'ドンマイ！次いこ！'],
  step: ['おっ、ええ感じやん！', 'ナイス！できたな〜！', 'やったやん！', 'その調子やで！', 'ばっちりやん！'],
  next: ['次の課題もいこうか〜！', 'じゃあ、次に進もう！', 'よし、次も頑張ろう！', '次のコマンドもやってみよか！', 'この調子で次もいこう〜！', 'まだまだいけそうやな！'],
  finish: ['おつかれさま〜！', '最後までよう頑張ったな！', '全部できたやん！すごい！', 'やったな〜！今日は大成功や！', '最後まで頑張れてえらいで！'],
  // 結果画面（グレード別）
  gradeS: ['S！？天才やん！', 'すごっ！完璧やん！', 'めっちゃ速いやん！'],
  gradeA: ['ええやん！あとちょいでSやで', 'ほぼ完璧やな！', 'ええ感じ〜！'],
  gradeB: ['ええ調子やで〜', 'ちゃんと打てとるで！', 'もうちょいでAやな！'],
  gradeC: ['まだまだこれからや！', 'もっかいやってみよか？', '焦らんでええよ、慣れや慣れ！'],
}

// 何も起きていないときのセリフ（しばらくごとに入れ替わる）
const IDLE_MESSAGES = [
  '今日も頑張っていこ〜！',
  '自分のペースで大丈夫やで！',
  '少しずつ覚えていこな〜',
  '焦らずゆっくりいこう！',
  '休憩も大事やで〜',
  '今日もいい感じやな！',
  '次のコマンドも楽しみやな〜',
  'ちょっとずつ上達してるで！',
]

const SHOW_MS = 3000 // できごとのセリフを出しておく時間
const RESULT_MS = 8000 // 結果画面のセリフは、ゆっくり読めるよう長めに
const IDLE_CHANGE_MS = 20000 // 普段のセリフが入れ替わる間隔

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]

export function CharacterPanel({ modelSrc = '/models/hina.vrm' }: Props) {
  const [failed, setFailed] = useState(false)
  const [idleText, setIdleText] = useState(() => pick(IDLE_MESSAGES))
  const [eventText, setEventText] = useState('') // 空なら普段のセリフを出す
  const timer = useRef<number>(0)
  // 使うセリフ一覧。最初は予備、Supabase から取れたらその分を上書き
  const texts = useRef<Record<string, string[]>>({ ...MESSAGES, idle: IDLE_MESSAGES })

  // Supabase のセリフを読み込む（失敗しても予備のセリフで動く）
  useEffect(() => {
    let cancelled = false
    fetchCharacterMessages()
      .then((fromDb) => {
        if (cancelled) return
        texts.current = { ...texts.current, ...fromDb }
        if (fromDb.idle) setIdleText(pick(fromDb.idle))
      })
      .catch((e) => console.warn('セリフの取得に失敗（予備を使用）', e))
    return () => {
      cancelled = true
    }
  }, [])

  // できごとが起きたらセリフを出し、少ししたら普段のセリフに戻す
  useEffect(() => {
    const off = onCharacter((ev) => {
      const list = texts.current[ev]
      if (!list || list.length === 0) return
      setEventText(pick(list))
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setEventText(''), ev === 'hello' ? 4500 : ev.startsWith('grade') ? RESULT_MS : SHOW_MS)
    })
    return () => {
      off()
      window.clearTimeout(timer.current)
    }
  }, [])

  // 普段のセリフを、ときどき入れ替える
  useEffect(() => {
    const id = window.setInterval(() => setIdleText(pick(texts.current.idle ?? IDLE_MESSAGES)), IDLE_CHANGE_MS)
    return () => window.clearInterval(id)
  }, [])

  const handleError = useCallback(() => setFailed(true), [])

  return (
    <aside className={styles.panel}>
      <div className={styles.bubble}>{eventText || idleText}</div>
      {failed ? (
        <div className={styles.placeholder}>VRoid キャラクター</div>
      ) : (
        <Character url={modelSrc} onError={handleError} />
      )}
    </aside>
  )
}
