import { useEffect, useRef, useState } from 'react'
import type { VRMHumanBoneName } from '@pixiv/three-vrm'
import { emitCharacter, emitGesture, onCharacter, onGesture } from '../../lib/characterBus'
import { GESTURES, IDLE_GESTURES, REACTIONS, type GestureName, type Mood } from './gestures'
import styles from './Character.module.css'

type Props = {
  url: string // 例: /models/hina.vrm
  onError?: () => void // 読み込みに失敗したとき（パネル側で代わりの表示にする）
}

// 動かす骨。ここに無い骨は動かない
const BONES: VRMHumanBoneName[] = [
  'hips', 'spine', 'chest', 'neck', 'head',
  'leftShoulder', 'rightShoulder',
  'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm',
  'leftHand', 'rightHand',
]
type Euler3 = [number, number, number] // [x, y, z]

const MOODS: Mood[] = ['happy', 'sad', 'surprised', 'relaxed', 'angry']
const FADE = 0.25 // 動きが切り替わるときのなめらかさ（秒）

// VRM を表示して動かす。three.js は重いので、使うときに読み込む（動的 import）
export function Character({ url, onError }: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    let disposed = false
    let cleanup = () => {}

    ;(async () => {
      try {
        const THREE = await import('three')
        const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
        const { VRMLoaderPlugin, VRMUtils } = await import('@pixiv/three-vrm')
        if (disposed) return

        // ---------- 舞台（画面・カメラ・ライト） ----------
        const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
        box.appendChild(renderer.domElement)
        const scene = new THREE.Scene()
        const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20)
        const light = new THREE.DirectionalLight(0xffffff, Math.PI)
        light.position.set(1, 1.5, 2)
        scene.add(light, new THREE.AmbientLight(0xffffff, 0.6))

        // ---------- モデルを読み込む ----------
        const loader = new GLTFLoader()
        loader.register((parser) => new VRMLoaderPlugin(parser))
        const gltf = await loader.loadAsync(url)
        if (disposed) {
          renderer.dispose()
          return
        }
        const vrm = gltf.userData.vrm
        VRMUtils.removeUnnecessaryVertices(gltf.scene)
        VRMUtils.combineSkeletons(gltf.scene)
        VRMUtils.rotateVRM0(vrm) // VRM 0.x は後ろ向きなので回す（1.0 では何もしない）
        vrm.scene.traverse((o: import('three').Object3D) => (o.frustumCulled = false))
        scene.add(vrm.scene)

        // 全身が枠に収まるようにカメラを決める
        const bounds = new THREE.Box3().setFromObject(vrm.scene)
        const height = bounds.max.y - bounds.min.y
        const centerY = (bounds.max.y + bounds.min.y) / 2
        const dist = (height * 0.62) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
        camera.position.set(0, centerY, dist)
        camera.lookAt(0, centerY - height * 0.04, 0)

        // ---------- 骨を集める ----------
        const nodes = new Map<VRMHumanBoneName, import('three').Object3D>()
        for (const name of BONES) {
          const n = vrm.humanoid.getNormalizedBoneNode(name)
          if (n) nodes.set(name, n)
        }
        const hips = nodes.get('hips')!
        const hipsY = hips.position.y // 元の高さ（ジャンプはここからの差だけ動かす）

        // ---------- マウスの方を見る ----------
        const mouse = { x: 0, y: 0 } // -1 ～ 1
        const onMove = (e: MouseEvent) => {
          mouse.x = (e.clientX / window.innerWidth) * 2 - 1
          mouse.y = (e.clientY / window.innerHeight) * 2 - 1
        }
        window.addEventListener('mousemove', onMove)
        const lookTarget = new THREE.Object3D()
        scene.add(lookTarget)
        if (vrm.lookAt) vrm.lookAt.target = lookTarget

        // ---------- 動きの再生 ----------
        let current: { name: GestureName; start: number } | null = null
        let from: Map<string, Euler3> | null = null // 切り替え前の姿勢（なめらかに繋ぐため）
        const applied = new Map<string, Euler3>() // 直前に適用した姿勢
        let nextIdle = performance.now() / 1000 + 6
        let nod = 0 // 正しいキーを打ったときの小さなうなずき（0 → 1 → 0）
        let talk = 0 // 口の開き

        const play = (name: GestureName) => {
          from = new Map(applied)
          current = { name, start: performance.now() / 1000 }
        }
        const pickOne = (list: GestureName[]) => list[Math.floor(Math.random() * list.length)]

        const offEvent = onCharacter((ev) => {
          if (ev === 'correct') {
            talk = 0.6
            return
          }
          const list = REACTIONS[ev]
          if (list.length > 0) play(pickOne(list))
        })
        const offGesture = onGesture((name) => {
          if (name in GESTURES) play(name as GestureName)
          else console.warn(`gesture: "${name}" はありません。使える名前:`, Object.keys(GESTURES))
        })

        // ---------- 毎フレーム ----------
        const clock = new THREE.Clock()
        const exp = vrm.expressionManager
        const moodNow: Record<Mood, number> = { happy: 0, sad: 0, surprised: 0, relaxed: 0, angry: 0 }
        let blink = 0
        let blinkT = -1
        let nextBlink = 2
        let raf = 0
        let smoothX = 0
        let smoothY = 0
        const lerp = (a: number, b: number, k: number) => a + (b - a) * k

        const tick = () => {
          raf = requestAnimationFrame(tick)
          const dt = Math.min(clock.getDelta(), 0.05)
          const t = clock.elapsedTime
          const now = performance.now() / 1000

          // ① いつもの姿勢（腕を下ろす・呼吸・ゆらゆら・マウスを見る）
          const target = new Map<string, Euler3>()
          const add = (bone: string, x = 0, y = 0, z = 0) => {
            const a = target.get(bone) ?? [0, 0, 0]
            a[0] += x
            a[1] += y
            a[2] += z
            target.set(bone, a)
          }
          const breath = Math.sin(t * 1.6)
          smoothX = lerp(smoothX, mouse.x, 0.06)
          smoothY = lerp(smoothY, mouse.y, 0.06)
          nod = Math.max(0, nod - dt * 5)
          add('leftUpperArm', 0, 0, -1.2 - breath * 0.01) // VRM は最初 T ポーズなので腕を下ろす
          add('rightUpperArm', 0, 0, 1.2 + breath * 0.01)
          add('leftLowerArm', 0, 0, -0.12)
          add('rightLowerArm', 0, 0, 0.12)
          add('spine', breath * 0.012, 0, Math.sin(t * 0.6) * 0.012)
          add('chest', breath * 0.018)
          add('neck', smoothY * 0.1, smoothX * 0.25)
          add('head', smoothY * 0.08 + Math.sin(nod * Math.PI) * 0.1, smoothX * 0.2)

          // ② 動き（いつもの姿勢への「足し算」）
          let mood: Mood | undefined
          let hop = 0
          let face: import('./gestures').Face = {}
          if (current) {
            const g = GESTURES[current.name] as import('./gestures').Gesture
            const elapsed = now - current.start
            const k = elapsed / g.duration
            if (k >= 1) {
              current = null
              nextIdle = now + 7 + Math.random() * 6
            } else {
              for (const [bone, r] of Object.entries(g.pose(k, elapsed))) {
                add(bone, r.x, r.y, r.z)
              }
              mood = g.mood
              hop = g.hop?.(k, elapsed) ?? 0
              face = g.face?.(k, elapsed) ?? {}
            }
          } else if (now > nextIdle) {
            play(pickOne(IDLE_GESTURES)) // 何もないときのクセ
          }

          // ③ 動きが切り替わった直後は、前の姿勢からなめらかに繋ぐ
          const blend = current && from ? Math.min(1, (now - current.start) / FADE) : 1
          if (blend >= 1) from = null
          for (const [bone, node] of nodes) {
            const goal = target.get(bone) ?? [0, 0, 0]
            const before = from?.get(bone)
            const out: Euler3 = before
              ? [lerp(before[0], goal[0], blend), lerp(before[1], goal[1], blend), lerp(before[2], goal[2], blend)]
              : goal
            node.rotation.set(out[0], out[1], out[2])
            applied.set(bone, out)
          }
          hips.position.y = hipsY + hop
          lookTarget.position.set(smoothX * 0.8, centerY + height * 0.3 - smoothY * 0.4, 1.5)

          // ④ 表情（なめらかに切り替える）と口・まばたき
          talk = Math.max(0, talk - dt * 6)
          if (exp) {
            for (const m of MOODS) {
              moodNow[m] = lerp(moodNow[m], mood === m ? (m === 'sad' ? 0.8 : 1) : 0, 0.15)
              exp.setValue(m, moodNow[m])
            }
            if (blinkT < 0 && t > nextBlink) blinkT = 0
            if (blinkT >= 0) {
              blinkT += dt
              blink = Math.sin(Math.min(blinkT / 0.18, 1) * Math.PI)
              if (blinkT > 0.18) {
                blinkT = -1
                nextBlink = t + 2 + Math.random() * 3
                blink = 0
              }
            }
            // 口：しゃべる動き と 動きの指定 の大きいほう
            exp.setValue('aa', Math.max(talk * 0.5, face.aa ?? 0))
            for (const key of ['ih', 'ou', 'ee', 'oh', 'blinkLeft', 'blinkRight'] as const) {
              exp.setValue(key, face[key] ?? 0)
            }
            exp.setValue('blink', Math.max(blink * (1 - moodNow.happy), face.blink ?? 0)) // 笑顔の目と二重にならないように
          }

          vrm.update(dt)
          renderer.render(scene, camera)
        }

        // ---------- 枠の大きさに合わせる ----------
        const resize = () => {
          const w = box.clientWidth
          const h = box.clientHeight
          if (!w || !h) return
          renderer.setSize(w, h)
          camera.aspect = w / h
          camera.updateProjectionMatrix()
        }
        const ro = new ResizeObserver(resize)
        ro.observe(box)
        resize()
        tick()
        setLoading(false)
        window.setTimeout(() => emitCharacter('hello'), 500) // 表示されたらあいさつ

        // ブラウザのコンソールで gesture('wave') と打てば、いつでも動きを試せる
        ;(window as unknown as { gesture: typeof emitGesture }).gesture = emitGesture

        cleanup = () => {
          cancelAnimationFrame(raf)
          ro.disconnect()
          offEvent()
          offGesture()
          window.removeEventListener('mousemove', onMove)
          VRMUtils.deepDispose(vrm.scene)
          renderer.dispose()
          renderer.domElement.remove()
        }
      } catch (e) {
        console.error('キャラクターの読み込みに失敗', e)
        if (!disposed) onError?.()
      }
    })()

    return () => {
      disposed = true
      cleanup()
    }
  }, [url, onError])

  return (
    <div ref={boxRef} className={styles.box}>
      {loading && <span className={styles.loading}>読み込み中…</span>}
    </div>
  )
}
