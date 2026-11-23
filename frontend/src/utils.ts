import { toBlob } from 'html-to-image'
import type { Grade, Stats } from './types'

// S / A / B / C を WPM と正確率から決める（基準はあとで自由に変更）
export function calcGrade({ wpm, accuracy }: Pick<Stats, 'wpm' | 'accuracy'>): Grade {
  if (accuracy >= 98 && wpm >= 60) return 'S'
  if (accuracy >= 95 && wpm >= 45) return 'A'
  if (accuracy >= 90 && wpm >= 30) return 'B'
  return 'C'
}

// 83 -> "01:23"
export function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

// -> "2026/10/29"
export function formatDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}/${mm}/${dd}`
}

// 画面の一部（node）を PNG にしてダウンロードする
// data-no-capture が付いた要素（ボタンなど）は画像に含めない
export async function saveAsImage(node: HTMLElement, filename: string) {
  try {
    const cardBlob = await toBlob(node, {
      pixelRatio: 2,
      backgroundColor: '#dcecff',
      filter: (n) => !(n instanceof HTMLElement && n.dataset.noCapture !== undefined),
      cacheBust: true,
      style: {
        margin: '0',
      },
    })
    if (!cardBlob) throw new Error('Gambar tidak berhasil dibuat')

    const cardBitmap = await createImageBitmap(cardBlob)
    const exportPadding = 24
    const canvas = document.createElement('canvas')
    canvas.width = cardBitmap.width + exportPadding * 2
    canvas.height = cardBitmap.height + exportPadding * 2

    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas tidak tersedia')

    context.fillStyle = '#dcecff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(cardBitmap, exportPadding, exportPadding)
    cardBitmap.close()

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (result) resolve(result)
        else reject(new Error('Gambar tidak berhasil dibuat'))
      }, 'image/png')
    })

    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${filename}.png`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (error) {
    console.error('画像の保存に失敗しました', error)
    alert('画像を保存できませんでした。ブラウザのダウンロード設定を確認してください。')
  }
}
