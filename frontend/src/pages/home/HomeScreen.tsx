import { useEffect, useRef, useState } from 'react'
import cloudLogo from '../../assets/cloud-logo.png'
import { LEVEL_LABEL, LEVEL_POINTS } from '../../data'
import type { Challenge, Level } from '../../types'
import styles from './HomeScreen.module.css'

type Props = {
  showLevels: boolean
  selectedLevel: Level | null
  challenges: Challenge[]
  loadingChallenges: boolean
  challengesError: string
  commandHistory: string[]
  onStart: () => void
  onRecordCommand: (command: string) => void
  onSelectLevel: (level: Level) => void
  onSelectChallenge: (challenge: Challenge) => void
  onLogin: () => void // cloudtyper login
}

const PROMPT = 'auth@cloudtyper:~$'
const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced']

export function HomeScreen({
  showLevels,
  selectedLevel,
  challenges,
  loadingChallenges,
  challengesError,
  commandHistory,
  onStart,
  onRecordCommand,
  onSelectLevel,
  onSelectChallenge,
  onLogin,
}: Props) {
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const [historyIndex, setHistoryIndex] = useState<number | null>(null)
  const [historyDraft, setHistoryDraft] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const levelsRef = useRef<HTMLElement>(null)
  const challengesRef = useRef<HTMLElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    const target = selectedLevel ? challengesRef.current : showLevels ? levelsRef.current : null
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [showLevels, selectedLevel, challenges.length, loadingChallenges, challengesError])

  function run() {
    const cmd = input.trim()
    if (!cmd) return
    setError('')
    onRecordCommand(cmd)
    if (cmd === 'cloudtyper start') onStart()
    else if (cmd === 'cloudtyper login') onLogin()
    else {
      const levelCommand = LEVELS.find((level) => cmd === `level ${level}`)
      const challengeCommand = /^challenge ([a-z0-9-]+)$/.exec(cmd)

      if (showLevels && levelCommand) {
        onSelectLevel(levelCommand)
      } else if (selectedLevel && challengeCommand) {
        const challenge = challenges.find((item) => item.slug === challengeCommand[1])
        if (loadingChallenges) setError('課題を読み込み中です。少し待ってからもう一度入力してください。')
        else if (challengesError) setError(`課題を読み込めませんでした：${challengesError}`)
        else if (challenge) onSelectChallenge(challenge)
        else setError(`課題が見つかりません: ${cmd}`)
      } else {
        setError(`command not found: ${cmd}`)
      }
    }
    setInput('')
    setHistoryIndex(null)
    setHistoryDraft('')
  }

  return (
    <>
      <div className={styles.terminal} onClick={() => inputRef.current?.focus()}>
        <div className={styles.titleBar}>
          <span className={styles.dots}>
            <i style={{ background: '#ff6b6b' }} />
            <i style={{ background: '#ffd93d' }} />
            <i style={{ background: '#5bd67a' }} />
          </span>
          <span>{'>_ Cloudtyper Terminal'}</span>
        </div>

        <div className={styles.body}>
          <section className={styles.entry}>
            <p className={styles.line}>
              <span className={styles.prompt}>{PROMPT}</span> <span className={styles.cmd}>Hello!</span>
            </p>
            <h2 className={styles.welcome}>
              <img src={cloudLogo} alt="" aria-hidden="true" />
              Cloudtyper へようこそ！
            </h2>
            <p className={styles.sub}>
              クラウドのコマンドを入力しながら、タイピングとクラウドの知識を楽しく学びましょう。
            </p>
          </section>

          <section className={styles.entry}>
            <p className={styles.line}>
              <span className={styles.prompt}>{PROMPT}</span> <span className={styles.cmd}>cloudtyper menu</span>
            </p>
            <p className={styles.text}>Cloudtyperを始める方法を選んでください。</p>
            <p className={styles.text}>1. ログインせずに始める</p>
            <p className={styles.command}>
              cloudtyper start
            </p>
            <p className={styles.text}>2. ログインして始める</p>
            <p className={styles.command}>
              cloudtyper login
            </p>
          </section>

          {showLevels && (
            <section ref={levelsRef} className={styles.entry} aria-live="polite">
              <p className={styles.text}>練習するレベルを選んでください。</p>
              {LEVELS.map((level, index) => (
                <div key={level}>
                  <p className={styles.text}>
                    {index + 1}. {LEVEL_LABEL[level]}
                  </p>
                  <p className={styles.text}>{LEVEL_POINTS[level].join('、')}</p>
                  <p className={styles.command}>level {level}</p>
                </div>
              ))}
            </section>
          )}

          {selectedLevel && (
            <section ref={challengesRef} className={styles.entry} aria-live="polite">
              <p className={styles.text}>課題一覧（{LEVEL_LABEL[selectedLevel]}）</p>
              {loadingChallenges && <p className={styles.text}>課題を読み込み中...</p>}
              {!loadingChallenges && challengesError && (
                <p className={styles.error}>課題の読み込みに失敗しました：{challengesError}</p>
              )}
              {!loadingChallenges && !challengesError && challenges.length === 0 && (
                <p className={styles.text}>このレベルの課題はまだありません。</p>
              )}
              {!loadingChallenges &&
                !challengesError &&
                challenges.map((challenge) => (
                  <div key={challenge.id}>
                    <p className={styles.text}>{challenge.title}</p>
                    <p className={styles.text}>{challenge.description}</p>
                    <p className={styles.command}>challenge {challenge.slug}</p>
                  </div>
                ))}
            </section>
          )}

          <section className={styles.entry}>
            <label className={styles.line}>
              <span className={styles.prompt}>{PROMPT}</span>{' '}
              {!input && <span className={styles.cursor} aria-hidden="true" />}
              <input
                ref={inputRef}
                className={`${styles.input} ${!input ? styles.inputEmpty : ''}`}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value)
                  setHistoryIndex(null)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    run()
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    if (commandHistory.length === 0) return
                    const nextIndex =
                      historyIndex === null
                        ? commandHistory.length - 1
                        : Math.max(0, historyIndex - 1)
                    if (historyIndex === null) setHistoryDraft(input)
                    setHistoryIndex(nextIndex)
                    setInput(commandHistory[nextIndex])
                  } else if (e.key === 'ArrowDown' && historyIndex !== null) {
                    e.preventDefault()
                    const nextIndex = historyIndex + 1
                    if (nextIndex >= commandHistory.length) {
                      setHistoryIndex(null)
                      setInput(historyDraft)
                    } else {
                      setHistoryIndex(nextIndex)
                      setInput(commandHistory[nextIndex])
                    }
                  }
                }}
                placeholder="ここにコマンドを入力してください"
                spellCheck={false}
                autoComplete="off"
                autoFocus
              />
            </label>
            {error && <p className={styles.error}>{error}</p>}
          </section>
        </div>
      </div>
    </>
  )
}
