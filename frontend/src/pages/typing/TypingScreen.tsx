import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent } from 'react'
import { BookOpen, Check, ChevronRight, Keyboard, Lightbulb, Lock, X } from 'lucide-react'
import type { Challenge, Stats } from '../../types'
import { LEVEL_LABEL } from '../../data'
import { formatTime } from '../../utils'
import styles from './TypingScreen.module.css'

type Props = {
  challenge: Challenge
  onFinish: (stats: Stats) => void
  onExit: () => void
}

// intro = 課題の説明 / learn = 読む（STEP 1） / type = 打つ（STEP 2）
type Phase = 'intro' | 'learn' | 'type'

export function TypingScreen({ challenge, onFinish, onExit }: Props) {
  const [phase, setPhase] = useState<Phase>('intro')
  const [stepIndex, setStepIndex] = useState(0)
  const [input, setInput] = useState('')
  const [correctKeys, setCorrectKeys] = useState(0)
  const [miss, setMiss] = useState(0)
  const [segStart, setSegStart] = useState<number | null>(null) // いまの問題を打ち始めた時刻
  const [elapsed, setElapsed] = useState(0) // 打っていた時間だけ（読んでいる間は数えない）
  const accMs = useRef(0) // 終わった問題で打っていた時間の合計
  const inputRef = useRef<HTMLInputElement>(null)

  const steps = challenge.steps
  const step = steps[stepIndex]
  const target = step.command

  // 打っている間だけ時間を進める
  useEffect(() => {
    if (segStart === null) return
    const id = setInterval(
      () => setElapsed(Math.floor((accMs.current + Date.now() - segStart) / 1000)),
      250,
    )
    return () => clearInterval(id)
  }, [segStart])

  // Enter で次へ（intro → learn → type）
  useEffect(() => {
    if (phase === 'type') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return
      e.preventDefault()
      setPhase(phase === 'intro' ? 'learn' : 'type')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase])

  // 打つ画面になったら入力欄にフォーカス
  useEffect(() => {
    if (phase === 'type') inputRef.current?.focus()
  }, [phase, stepIndex])

  const doneChars = steps.slice(0, stepIndex).reduce((sum, s) => sum + s.command.length, 0)
  const typedChars = doneChars + input.length
  const liveWpm = elapsed > 0 ? Math.round(typedChars / 5 / (elapsed / 60)) : 0
  const liveAccuracy =
    correctKeys + miss === 0 ? 100 : Math.round((correctKeys / (correctKeys + miss)) * 100)

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const value = e.target.value
    if (value.length <= input.length) return

    const now = Date.now()
    const start = segStart ?? now
    if (segStart === null) setSegStart(start)

    let next = input
    let ok = 0
    let bad = 0
    for (const ch of value.slice(input.length)) {
      if (next.length < target.length && ch === target[next.length]) {
        next += ch
        ok++
      } else {
        bad++
      }
    }

    const totalCorrect = correctKeys + ok
    const totalMiss = miss + bad
    setInput(next)
    setCorrectKeys(totalCorrect)
    setMiss(totalMiss)

    if (next !== target) return

    accMs.current += now - start
    if (stepIndex + 1 < steps.length) {
      // 次の問題は、また「読む」ところから
      setElapsed(Math.floor(accMs.current / 1000))
      setSegStart(null)
      setStepIndex(stepIndex + 1)
      setInput('')
      setPhase('learn')
    } else {
      const seconds = Math.max(1, accMs.current / 1000)
      const allChars = doneChars + target.length
      onFinish({
        wpm: Math.round(allChars / 5 / (seconds / 60)),
        accuracy: Math.round((totalCorrect / (totalCorrect + totalMiss)) * 100),
        miss: totalMiss,
        time: Math.round(seconds),
      })
    }
  }

  // コピペ禁止（読んで、打って覚える練習のため）
  function blockPaste(e: ClipboardEvent) {
    e.preventDefault()
  }

  const titleBar = (
    <div className={styles.titleBar}>
      <span className={styles.dots}>
        <i style={{ background: '#ff6b6b' }} />
        <i style={{ background: '#ffd93d' }} />
        <i style={{ background: '#5bd67a' }} />
      </span>
      <span className={styles.titleText}>{'>_ Cloudtyper Terminal'}</span>
      <button className={styles.exit} onClick={onExit} aria-label="やめる">
        <X size={20} />
      </button>
    </div>
  )

  // ---------- 課題の説明（最初に1回だけ） ----------
  if (phase === 'intro') {
    return (
      <div className={styles.terminal}>
        {titleBar}
        <div className={styles.body}>
          <span className={styles.levelTag}>★ {LEVEL_LABEL[challenge.level]}</span>
          <h2 className={styles.introTitle}>{challenge.title}</h2>
          <p className={styles.introDesc}>{challenge.description}</p>

          <p className={styles.sectionLabel}>このチャレンジでやること（全{steps.length}問）</p>
          <ol className={styles.stepList}>
            {steps.map((s, i) => (
              <li key={i}>
                <span className={styles.stepNo}>{i + 1}</span>
                {s.title}
              </li>
            ))}
          </ol>

          <p className={styles.sectionLabel}>進め方</p>
          <div className={styles.howto}>
            <div>
              <BookOpen size={20} />
              <b>① 読む</b>
              <span>コマンドが何をするか確認</span>
            </div>
            <ChevronRight size={20} className={styles.howtoArrow} />
            <div>
              <Keyboard size={20} />
              <b>② 打つ</b>
              <span>覚えたコマンドを入力</span>
            </div>
          </div>

          <button className={styles.primary} onClick={() => setPhase('learn')}>
            スタート <kbd>Enter</kbd>
          </button>
        </div>
      </div>
    )
  }

  const typing = phase === 'type'

  return (
    <div className={styles.terminal} onClick={() => typing && inputRef.current?.focus()}>
      {titleBar}

      <div className={styles.body}>
        <div className={styles.progressRow}>
          <span className={styles.level}>
            {LEVEL_LABEL[challenge.level]}　{challenge.title}
          </span>
          <span className={styles.count}>
            {stepIndex + 1}/{steps.length}
          </span>
        </div>
        <div className={styles.bar}>
          <div className={styles.barFill} style={{ width: `${(stepIndex / steps.length) * 100}%` }} />
        </div>

        {/* ---------- STEP 1: 読む ---------- */}
        <section className={`${styles.card} ${typing ? styles.cardDone : ''}`}>
          <p className={styles.cardHead}>
            {typing ? <Check size={18} /> : <BookOpen size={18} />}
            STEP 1　Learn{typing ? '（確認済み）' : ' — コマンドを学ぼう！'}
          </p>
          <h3 className={styles.stepTitle}>{step.title}</h3>

          <div className={styles.cmdRow}>
            <ChevronRight size={18} className={styles.cmdIcon} />
            <code className={styles.cmd}>{target}</code>
          </div>

          {step.detail && (
            <div className={styles.detail}>
              <p>
                <Lightbulb size={18} />
                このコマンドは何をする？
              </p>
              <span>{step.detail}</span>
            </div>
          )}

          {!typing && (
            <button className={styles.primary} onClick={() => setPhase('type')}>
              理解した！入力へ <kbd>Enter</kbd>
            </button>
          )}
        </section>

        {/* ---------- STEP 2: 打つ ---------- */}
        <section className={`${styles.card} ${typing ? '' : styles.locked}`}>
          <p className={styles.cardHead}>
            {typing ? <Keyboard size={18} /> : <Lock size={18} />}
            STEP 2　Type — 入力してみよう
          </p>

          {typing ? (
            <>
              <div className={styles.target}>
                <span className={styles.done}>{target.slice(0, input.length)}</span>
                <span className={styles.rest}>{target.slice(input.length)}</span>
              </div>
              <div className={styles.inputBox}>
                <span className={styles.dollar}>$</span>
                <input
                  ref={inputRef}
                  className={styles.input}
                  value={input}
                  onChange={handleChange}
                  onPaste={blockPaste}
                  placeholder="ここに入力してください"
                  spellCheck={false}
                  autoComplete="off"
                  autoCapitalize="off"
                />
              </div>
              <p className={styles.note}>最初のキーを打つと時間が動き出します。</p>
            </>
          ) : (
            <p className={styles.lockedText}>STEP 1 を読んでから入力できます。</p>
          )}
        </section>

        <div className={styles.statsRow}>
          <div className={styles.statsMain}>
            <div className={styles.stat}>
              <span>WPM</span>
              <b>{liveWpm}</b>
            </div>
            <div className={styles.stat}>
              <span>正確率</span>
              <b>{liveAccuracy}%</b>
            </div>
            <div className={styles.stat}>
              <span>ミス</span>
              <b>{miss}</b>
            </div>
          </div>
          <div className={`${styles.stat} ${styles.time}`}>
            <span>時間</span>
            <b>{formatTime(elapsed)}</b>
          </div>
        </div>
      </div>
    </div>
  )
}
