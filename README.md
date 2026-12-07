# Cloudtyper

クラウド・インフラのコマンド（Terraform / AWS CLI / kubectl など）を、**読んで理解してから打つ**ことで覚えるタイピング練習 Web アプリです。

> 「コマンドをただ打つ」ではなく、「何をするコマンドか」を先に読む → 打つ、の流れにしているのが特徴です。

## 🔗 デモ

**👉 [https://cloudtyper-frontend.vercel.app/](https://cloudtyper-frontend.vercel.app/)**

ブラウザですぐに試せます（PC 推奨）。成績の保存にはログインが必要です。

## 特徴

- **Learn → Type の 2 ステップ式**
  - STEP 1 Learn：コマンドと「このコマンドは何をする？」の説明を読む
  - STEP 2 Type：覚えたコマンドを入力（コピー＆ペーストは不可）
- 3 つのレベル（初級 / 中級 / 上級）と、レベルごとのチャレンジ一覧
- 計測：WPM・正確率・ミス数・時間（※読んでいる時間は含めず、打っている時間だけを計測）
- S / A / B / C のグレード判定
- 成績の保存・一覧・削除、成績カードの画像（PNG）保存
- メール / Google ログイン、パスワード再設定（Supabase Auth）
- テーマ切り替え：ライト / ダーク / ブルー（空の背景）
- 応援キャラクター（VRoid で自作した 3D モデル）
  - 場面ごとに動いてセリフを話す（セリフは Supabase の `character_messages` で管理）
  - 結果のグレードに応じてリアクションが変わる

## 画面の流れ

```
ホーム → ログイン / 新規登録 → レベル選択 → チャレンジ一覧
      → 課題の説明 → [ Learn → Type ] × 問題数 → 結果 → 保存 / 次へ / もう一度
      （ナビバー）成績一覧 / プロフィール / 設定
```

| 画面 | 内容 |
| --- | --- |
| Home | ようこそ画面（ターミナル風） |
| Auth | ログイン・新規登録・パスワード再設定 |
| Difficulty | レベル選択 |
| Challenges | チャレンジ一覧 |
| Typing | 課題の説明 → Learn → Type |
| Results | 今回の結果とグレード |
| Saved | 保存した成績の一覧・詳細・画像保存・削除 |
| Profile | アカウント情報・学習履歴 |
| Settings | テーマ・サウンド・ヘルプ |

## 技術スタック

- React + TypeScript + Vite
- CSS Modules（共通の色などは `src/styles/global.css` の CSS 変数）
- three.js + @pixiv/three-vrm（VRM キャラクターの表示・アニメーション）
- Supabase（Auth / PostgreSQL / RLS）
- lucide-react（アイコン）
- html-to-image（成績カードの PNG 保存）
- Vercel（ホスティング）

## セットアップ

```bash
# 1. 依存パッケージのインストール
npm install

# 2. 環境変数を用意（下記参照）
#    .env に Supabase の URL と anon key を書く

# 3. 開発サーバーを起動
npm run dev
# → http://localhost:5173
```

### 環境変数（`.env`）

```env
VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

> `.env` は Git に含めないでください（`.gitignore` に追加）。変数名は `src/lib/supabase.ts` で読んでいるものに合わせます。

### スクリプト

| コマンド | 内容 |
| --- | --- |
| `npm run dev` | 開発サーバー |
| `npm run build` | 型チェック + 本番ビルド |
| `npm run preview` | ビルド結果の確認 |

## デプロイ（Vercel）

GitHub リポジトリを Vercel に連携しており、`main` に push すると自動でデプロイされます。

- **Root Directory**：`frontend`
- **Environment Variables**：`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`
- Supabase の Authentication → URL Configuration に、デプロイ先の URL（`https://cloudtyper-frontend.vercel.app`）を **Site URL** と **Redirect URLs** に追加

## Supabase の設定

### テーブル

| テーブル | 役割 |
| --- | --- |
| `challenges` | チャレンジ（`slug` / `difficulty` / `title` / `description` / `sort_order`） |
| `challenge_steps` | 各チャレンジの問題（`sort_order` / `command` / `explanation` / `detail`） |
| `results` | 保存した成績（`wpm` / `accuracy` / `mistakes` / `time_seconds` など。`user_id` は自動） |
| `profiles` | ユーザーの表示名（`display_name`）。登録時にトリガーで作成 |
| `character_messages` | キャラクターのセリフ（`event` / `message` / `active`） |

`challenge_steps.detail` は Learn 画面の「このコマンドは何をする？」に表示される説明です。

```sql
alter table public.challenge_steps
  add column if not exists detail text not null default '';

update public.challenge_steps
  set detail = 'Terraformのプロジェクトを初期化し、必要なプロバイダをダウンロードします。'
  where command = 'terraform init';
```

`detail` が空の問題は、説明ボックスが表示されません。

### RLS（行レベルセキュリティ）

- `results` / `profiles`：自分の行だけ読み書き・削除できる
- `challenges` / `challenge_steps` / `character_messages`：誰でも読める

### 認証の設定

Authentication → URL Configuration の **Redirect URLs** に、開発・本番の URL を追加します。

- `http://localhost:5173`
- `https://cloudtyper-frontend.vercel.app`

Google ログインを使う場合は、Providers で Google を有効にします。開発中にメール確認を省きたいときは「Confirm email」をオフにできます（デフォルトのメール送信は 1 時間あたりの通数に制限があります）。

## フォルダ構成

```
src/
├─ main.tsx
├─ App.tsx              # 画面の切り替えと状態管理
├─ types.ts             # 共通の型
├─ utils.ts             # グレード計算・時間表示・画像保存
├─ data.ts              # レベル名などの定数
├─ lib/
│  ├─ supabase.ts       # Supabase クライアント
│  ├─ api.ts            # Supabase との通信（課題・成績・セリフ）
│  └─ characterBus.ts   # キャラクターへのイベント通知
├─ styles/global.css    # 色・フォント・テーマ（light / dark / blue）
├─ components/          # Layout / Navbar / Character / CharacterPanel / Badges / ResultCard
└─ pages/
   ├─ index.ts          # 各画面をまとめて export
   ├─ home/  auth/  difficulty/  challenges/
   ├─ typing/  results/  saved/  profile/  settings/
public/models/hina.vrm  # キャラクターの 3D モデル
```

## タイピングの計測方法

- **WPM** = 打った文字数 ÷ 5 ÷ 経過分
- **正確率** = 正しいキー ÷（正しいキー + ミス）
- 間違ったキーは入力されず、ミスとして数えます
- 時間は、各問題の最初のキーを打ってから問題を打ち終えるまでの合計（読んでいる間は止まる）
- **グレード**：S（正確率 98% 以上かつ 60 WPM 以上）/ A（95% / 45）/ B（90% / 30）/ それ以外は C（`utils.ts` の `calcGrade` で変更可能）

## 今後の予定

- ターミナル風ホームから `challenge <名前>` で課題を選べるようにする
- キャラクターのセリフ ON / OFF 設定
- プロフィールの「コマンド別」統計
- チャレンジの CSV 一括インポート
- サウンド（打鍵音）

## ライセンス

TBD