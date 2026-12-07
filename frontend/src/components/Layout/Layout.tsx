import type { ReactNode } from 'react'
import type { NavPage } from '../../types'
import { Navbar } from '../Navbar/Navbar'
import { CharacterPanel } from '../CharacterPanel/CharacterPanel'
import styles from './Layout.module.css'

type Props = {
  active: NavPage
  onNavigate: (page: NavPage) => void
  avatarUrl?: string
  showCharacter?: boolean // false = karakter disembunyikan
  fitMain?: boolean
  children: ReactNode // isi halaman
}

export function Layout({
  active,
  onNavigate,
  avatarUrl,
  showCharacter = true,
  fitMain = false,
  children,
}: Props) {
  return (
    <div className={styles.page}>
      <div className={`${styles.window} ${fitMain ? styles.windowFit : ''}`}>
        <Navbar active={active} onNavigate={onNavigate} avatarUrl={avatarUrl} />
        <main
          className={`${styles.body} ${showCharacter ? styles.withCharacter : ''} ${fitMain ? styles.bodyFit : ''}`}
        >
          <div className={`${styles.main} ${fitMain ? styles.mainFit : ''}`}>{children}</div>
          {showCharacter && <CharacterPanel />}
        </main>
      </div>
    </div>
  )
}
