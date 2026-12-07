import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent } from 'react'
import { BookOpen, Check, ChevronRight, Keyboard, Lock, X } from 'lucide-react'
import type { Challenge, Stats } from '../../types'
import { LEVEL_LABEL } from '../../data'
import { formatTime } from '../../utils'
import { emitCharacter } from '../../lib/characterBus'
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
  const stepTitleEmphasis = target === 'terraform destroy' ? styles.emphasized : ''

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
      if (e.defaultPrevented || e.key !== 'Enter') return
      e.preventDefault()
      setPhase(phase === 'intro' ? 'learn' : 'type')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase])

  // キャラクターに「いま読む／打つ」を伝える
  useEffect(() => {
    if (phase === 'type') return emitCharacter('type')
    if (phase !== 'learn') return
    if (stepIndex === 0) return emitCharacter('learn')
    // 2 問目以降：「できたね」の言葉が先に出るよう、少し待ってから「次いこう」を言わせる
    const id = window.setTimeout(() => emitCharacter('next'), 1800)
    return () => window.clearTimeout(id)
  }, [phase, stepIndex])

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
    if (ok > 0) emitCharacter('correct')
    if (bad > 0) emitCharacter('miss')

    if (next !== target) return

    accMs.current += now - start
    if (stepIndex + 1 < steps.length) {
      // 次の問題は、また「読む」ところから
      setElapsed(Math.floor(accMs.current / 1000))
      setSegStart(null)
      setStepIndex(stepIndex + 1)
      setInput('')
      setPhase('learn')
      emitCharacter('step')
    } else {
      emitCharacter('finish')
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
        <div className={`${styles.body} ${styles.intro}`}>
          <div className={styles.introMain}>
            <span className={styles.levelTag}>★ {LEVEL_LABEL[challenge.level]}</span>
            <h2 className={styles.introTitle}>{challenge.title}</h2>
            <p className={styles.introDesc}>{challenge.description}</p>

            <p className={styles.sectionLabel}>進め方</p>
            <ol className={styles.howto}>
              <li>
                <span className={styles.howIcon}>
                  <BookOpen size={20} />
                </span>
                <div>
                  <span className={styles.howtoTitle}>① 読む</span>
                  <span>コマンドが何をするか確認する</span>
                </div>
              </li>
              <li>
                <span className={styles.howIcon}>
                  <Keyboard size={20} />
                </span>
                <div>
                  <span className={styles.howtoTitle}>② 打つ</span>
                  <span>覚えたコマンドを入力する</span>
                </div>
              </li>
            </ol>

            <button className={styles.primary} onClick={() => setPhase('learn')}>
              スタート <kbd>Enter</kbd>
            </button>
          </div>

          <aside className={styles.introSide}>
            <p className={styles.sectionLabel}>このチャレンジでやること（全{steps.length}問）</p>
            <ol className={styles.stepList}>
              {steps.map((s, i) => (
                <li key={i}>
                  <span className={styles.stepNo}>{i + 1}</span>
                  {s.title}
                </li>
              ))}
            </ol>
          </aside>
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

        {/* ---------- STEP 1: 読む（打つ画面では 1 行にたたむ） ---------- */}
        {typing ? (
          <section className={styles.summary}>
            <p>
              <Check size={16} />
              <span
                className={`${styles.summaryTitle} ${stepTitleEmphasis}`}
              >
                {step.title}
              </span>
            </p>
          </section>
        ) : (
          <>
            <section className={styles.card}>
              <p className={styles.cardHead}>
                <BookOpen size={18} />
                STEP 1　Learn — コマンドを学ぼう！
              </p>
              <h3
                className={`${styles.stepTitle} ${stepTitleEmphasis}`}
              >
                {step.title}
              </h3>
            </section>
            <div className={styles.cmdRow}>
              <ChevronRight size={18} className={styles.cmdIcon} />
              <code className={styles.cmd}>{target}</code>
            </div>
            <button className={styles.primary} onClick={() => setPhase('type')}>
              理解した！入力へ <kbd>Enter</kbd>
            </button>
          </>
        )}

        {/* ---------- STEP 2: 打つ ---------- */}
        <section className={`${styles.card} ${typing ? '' : styles.locked}`}>
          <p className={styles.cardHead}>
            {typing ? <Keyboard size={18} /> : <Lock size={18} />}
            STEP 2　Type — 入力してみよう
            {!typing && <span className={styles.lockedText}>　STEP 1 を読んでから入力できます</span>}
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
          ) : null}
        </section>
      </div>
      <div className={styles.footer}>
        <div className={styles.stat}>
          <span>WPM</span>
          <span className={styles.statValue}>{liveWpm}</span>
        </div>
        <div className={styles.stat}>
          <span>正確率</span>
          <span className={styles.statValue}>{liveAccuracy}%</span>
        </div>
        <div className={styles.stat}>
          <span>ミス</span>
          <span className={styles.statValue}>{miss}</span>
        </div>
        <div className={styles.stat}>
          <span>時間</span>
          <span className={styles.statValue}>{formatTime(elapsed)}</span>
        </div>
      </div>
    </div>
  )
}
