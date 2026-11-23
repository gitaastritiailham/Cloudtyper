import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import {
  BookOpen,
  ChartNoAxesColumnIncreasing,
  LogOut,
  Pencil,
  Terminal,
} from 'lucide-react'
import type { Level, Result, User } from '../../types'
import { LEVEL_LABEL } from '../../data'
import { LevelBadge } from '../../components/Badges/Badges'
import styles from './ProfileScreen.module.css'

type Props = {
  user: User
  results: Result[]
  onLogout: () => void
  onAvatarChange: (avatarUrl: string) => Promise<void>
}

type Tab = 'history' | 'level' | 'command'

const TABS: { key: Tab; label: string; Icon: typeof BookOpen }[] = [
  { key: 'history', label: '学習履歴', Icon: BookOpen },
  { key: 'level', label: 'レベル', Icon: ChartNoAxesColumnIncreasing },
  { key: 'command', label: 'コマンド別', Icon: Terminal },
]

const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced']

const AVATAR_SIZE = 256
const MAX_AVATAR_FILE_SIZE = 8 * 1024 * 1024

async function createAvatarDataUrl(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('JPG、PNG、またはWebP画像を選択してください')
  }
  if (file.size > MAX_AVATAR_FILE_SIZE) {
    throw new Error('画像は8MB以下のファイルを選択してください')
  }

  const source = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('画像を読み込めませんでした'))
    }
    reader.onerror = () => reject(new Error('画像を読み込めませんでした'))
    reader.readAsDataURL(file)
  })

  const image = new Image()
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve()
    image.onerror = () => reject(new Error('画像を読み込めませんでした'))
    image.src = source
  })

  const canvas = document.createElement('canvas')
  canvas.width = AVATAR_SIZE
  canvas.height = AVATAR_SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('画像を処理できませんでした')

  const scale = Math.max(AVATAR_SIZE / image.naturalWidth, AVATAR_SIZE / image.naturalHeight)
  const width = image.naturalWidth * scale
  const height = image.naturalHeight * scale
  context.fillStyle = '#fff'
  context.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE)
  context.drawImage(image, (AVATAR_SIZE - width) / 2, (AVATAR_SIZE - height) / 2, width, height)
  return canvas.toDataURL('image/jpeg', 0.82)
}

export function ProfileScreen({ user, results, onLogout, onAvatarChange }: Props) {
  const [tab, setTab] = useState<Tab>('history')
  const [avatarError, setAvatarError] = useState('')
  const [avatarUpdating, setAvatarUpdating] = useState(false)
  const avatarInput = useRef<HTMLInputElement>(null)

  async function handleAvatarSelect(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file) return

    setAvatarError('')
    setAvatarUpdating(true)
    try {
      await onAvatarChange(await createAvatarDataUrl(file))
    } catch (error) {
      setAvatarError(error instanceof Error ? error.message : '画像の更新に失敗しました')
    } finally {
      setAvatarUpdating(false)
    }
  }

  return (
    <div className={styles.wrap}>
      {/* 上：プロフィール */}
      <section className={styles.profile}>
        <div className={styles.avatarWrap}>
          <button
            type="button"
            className={styles.avatar}
            onClick={() => avatarInput.current?.click()}
            disabled={avatarUpdating}
            aria-label="プロフィール画像を変更"
            title="プロフィール画像を変更"
          >
            {user.avatarUrl ? (
              <img className={styles.avatarImage} src={user.avatarUrl} alt="" />
            ) : (
              <span className={styles.avatarSilhouette} aria-hidden="true">
                <span className={styles.avatarHead} />
                <span className={styles.avatarBody} />
              </span>
            )}
            <span className={styles.avatarEdit} aria-hidden="true">
              <Pencil size={18} />
            </span>
          </button>
          <input
            ref={avatarInput}
            className={styles.fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleAvatarSelect}
            aria-label="プロフィール画像ファイル"
          />
        </div>
        <div className={styles.info}>
          <h1 className={styles.name}>{user.name}</h1>
          <p className={styles.bio}>{user.bio || 'Cloudtyper ユーザー'}</p>
          {avatarUpdating && <p className={styles.avatarStatus}>画像を更新中...</p>}
          {avatarError && <p className={styles.avatarError} role="alert">{avatarError}</p>}
        </div>
        <button className={styles.logout} onClick={onLogout}>
          <LogOut size={16} />
          ログアウト
        </button>
      </section>

      {/* 下：タブ */}
      <section className={styles.panel}>
        <div className={styles.tabs}>
          {TABS.map(({ key, label, Icon }) => (
            <button
              key={key}
              className={`${styles.tab} ${tab === key ? styles.tabActive : ''}`}
              onClick={() => setTab(key)}
            >
              <Icon size={22} />
              {label}
            </button>
          ))}
        </div>

        <div className={styles.content}>
          <div className={styles.main}>
            {tab === 'history' && (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>日付</th>
                    <th>レベル</th>
                    <th>カテゴリー</th>
                    <th>WPM</th>
                    <th>正確率</th>
                    <th aria-label="詳細" />
                  </tr>
                </thead>
                <tbody>
                  {results.length === 0 && (
                    <tr>
                      <td colSpan={5} className={styles.empty}>
                        まだ記録がありません
                      </td>
                    </tr>
                  )}
                  {results.map((r) => (
                    <tr key={r.id}>
                      <td>{r.date}</td>
                      <td>
                        <LevelBadge level={r.level} />
                      </td>
                      <td>{r.challengeTitle}</td>
                      <td>{r.wpm}</td>
                      <td>{r.accuracy}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'level' && (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>レベル</th>
                    <th>回数</th>
                    <th>平均 WPM</th>
                    <th>平均 正確率</th>
                  </tr>
                </thead>
                <tbody>
                  {LEVELS.map((lv) => {
                    const list = results.filter((r) => r.level === lv)
                    const avg = (pick: (r: Result) => number) =>
                      list.length ? Math.round(list.reduce((s, r) => s + pick(r), 0) / list.length) : '-'
                    return (
                      <tr key={lv}>
                        <td>{LEVEL_LABEL[lv]}</td>
                        <td>{list.length}</td>
                        <td>{avg((r) => r.wpm)}</td>
                        <td>{list.length ? `${avg((r) => r.accuracy)}%` : '-'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}

            {tab === 'command' && (
              <p className={styles.soon}>コマンド別の成績は準備中です（Supabase にコマンド単位の記録を保存したあとに作ります）。</p>
            )}
          </div>

        </div>
      </section>
    </div>
  )
}
