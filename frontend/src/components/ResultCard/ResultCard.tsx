import type { ReactNode } from 'react'
import type { Result } from '../../types'
import { formatTime } from '../../utils'
import cloudLogo from '../../assets/cloud-logo.png'
import gaugeIcon from '../../assets/gauge.svg'
import targetIcon from '../../assets/target.svg'
import missIcon from '../../assets/circle-x.svg'
import timerIcon from '../../assets/timer.svg'
import { GradeBox, LevelBadge } from '../Badges/Badges'
import styles from './ResultCard.module.css'

type Props = {
  result: Result
  children?: ReactNode // ボタンなどを下に追加したいとき
  compact?: boolean
}

// 「チャレンジ完了！」のカード。結果画面と成績詳細で共通
export function ResultCard({ result, children, compact = false }: Props) {
  return (
    <div data-result-card className={`${styles.card} ${compact ? styles.compact : ''}`}>
      <div className={styles.hero}>
        <div className={styles.cloudArt} aria-hidden="true">
          <img src={cloudLogo} alt="" />
        </div>
        <div className={styles.headText}>
          <LevelBadge level={result.level} />
          <h2 className={styles.title}>チャレンジ完了！</h2>
          <p className={styles.sub}>{result.challengeTitle}</p>
        </div>
      </div>

      <div className={styles.body}>
        <div className={styles.gradeSection}>
          <GradeBox grade={result.grade} />
        </div>

        <div className={styles.stats}>
          <div className={styles.stat}>
            <img className={`${styles.statIcon} ${styles.wpmIcon}`} src={gaugeIcon} alt="" aria-hidden="true" />
            <span>WPM</span>
            <b>{result.wpm}</b>
          </div>
          <div className={styles.stat}>
            <img className={`${styles.statIcon} ${styles.accuracyIcon}`} src={targetIcon} alt="" aria-hidden="true" />
            <span>正確率</span>
            <b>{result.accuracy}%</b>
          </div>
          <div className={styles.stat}>
            <img className={`${styles.statIcon} ${styles.missIcon}`} src={missIcon} alt="" aria-hidden="true" />
            <span>ミス</span>
            <b>{result.miss}</b>
          </div>
          <div className={styles.stat}>
            <img className={`${styles.statIcon} ${styles.timeIcon}`} src={timerIcon} alt="" aria-hidden="true" />
            <span>タイマー</span>
            <b>{formatTime(result.time)}</b>
          </div>
        </div>

        {children}
      </div>
    </div>
  )
}
