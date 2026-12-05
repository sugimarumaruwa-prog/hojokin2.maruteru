# Funnel Hub

広告 → LP → **4ステップ予約フォーム（1/4→2/4→3/4→日時選択）** → Googleカレンダー登録・確認メール → 週次PDCA。
海丸海事代理士事務所／マールテル合同会社／AI集客実装スクールの集客導線を1つのアプリで動かします。

| URL | 内容 |
|---|---|
| `/` | ハブ（全LP・予約フォーム・ツールへのリンク。検索エンジンには非表示） |
| `/lp/umimaru-meigi` | 海丸：船・ボート・水上バイクの名義変更 |
| `/lp/umimaru-menkyo` | 海丸：小型船舶免許の更新・失効（Meta広告の入口） |
| `/lp/umimaru-touki` | 海丸：船舶登記・登録（事業者向け） |
| `/lp/umimaru-komon` | 海丸：海事顧問（月1〜週1定例） |
| `/lp/maruteru` | マールテル：AI集客の仕組み化（LP・Meta広告・8コマ漫画・予約自動化） |
| `/lp/school` | AI集客実装スクール |
| `/booking/{umimaru,maruteru,school,hojokin}` | 4ステップ予約フォーム（`?topic=` で1問目を事前選択→2/4から開始） |
| `/tools/simulator` | 広告費 逆算シミュレーター |
| `/tools/pdca` | 週次PDCAボード（ボトルネック自動判定＋AI相談プロンプト） |
| `/privacy` `/legal/tokushoho` | プライバシーポリシー／特定商取引法表記 |

## ローカルで動かす

```bash
cd funnel-hub
npm install
npm run dev        # http://localhost:3000
npm test           # ロジックのテスト（予約枠・シミュレーター・PDCA判定・入力検証）
npm run check:ads  # 広告文の文字数チェック（docs/ads/*.csv）
```

`BOOKING_GAS_URL` 未設定の開発環境では **デモモード**（予約は保存されない）で動きます。
本番環境で未設定の場合は予約を受け付けず「お電話ください」と表示します（予約の取りこぼし防止）。

## 予約の自動化をつなぐ（無料・約10分）

1. Googleスプレッドシートを新規作成（予約一覧用）。URLの `/d/` と `/edit` の間がシートID。
2. https://script.google.com → 新しいプロジェクト → `integrations/google-apps-script/booking.gs` を貼り付け。
3. 歯車（プロジェクトの設定）→ スクリプトプロパティに `TOKEN`（16文字以上のランダム文字列）、`SHEET_ID`、必要なら `CALENDAR_ID` `OWNER_EMAIL` `MEETING_URL` を登録。
4. 関数 `setup` を選んで実行 → 権限を許可。
5. デプロイ → 新しいデプロイ → ウェブアプリ（実行ユーザー：自分／アクセス：全員）→ URLをコピー。
6. 時計アイコン（トリガー）→ `sendReminders` を「時間主導型・1時間おき」で追加（前日リマインド）。
7. Vercel の環境変数に `BOOKING_GAS_URL`（5のURL）と `BOOKING_GAS_TOKEN`（3のTOKEN）を設定して再デプロイ。

> 予約が入ると：カレンダーに予定 → お客様に確認メール → あなたに通知メール → スプレッドシートに1行（**どの広告から来たか＝UTM付き**）。
> 休みの日はGoogleカレンダーに終日予定を入れるだけで、その日の枠が消えます。

## Vercel へのデプロイ

1. Vercel で New Project → このリポジトリ → **Root Directory を `funnel-hub`** に設定。
2. `.env.example` を見ながら環境変数を設定 → Deploy。
3. 独自ドメイン（例：`lp.〇〇.jp`）を割り当て。海丸のホームページの各サービス欄から `/lp/umimaru-…` にリンク。

## 広告のURLにはUTMを付ける

```
https://(ドメイン)/lp/umimaru-menkyo?utm_source=instagram&utm_medium=paid&utm_campaign=menkyo_2026q4&utm_content=manga01
https://(ドメイン)/lp/umimaru-meigi?utm_source=google&utm_medium=cpc&utm_campaign=meigi_kansai&utm_term={keyword}
```
UTMは予約データまで引き継がれ、スプレッドシートの列に入ります。週次PDCAで「どの広告が予約・成約につながったか」を見る土台です。

## 公開前チェックリスト

- [ ] `lib/site.ts`（または環境変数）の **事務所名・住所・電話・メール・LINE URL** を実際の情報に
- [ ] `lib/lps.ts` の **料金（顧問プラン・マールテルのメニュー・スクール）** を確定値に
- [ ] 海丸LPの **対応範囲**（免許更新の代行範囲、登記・登録の対応可否）を自分の業務範囲と照合
- [ ] お客様の声は **掲載許可を得た実在のもの** だけを `voices` に追加（空なら非表示）
- [ ] `/legal/tokushoho` の【記入】箇所を埋める（スクール販売前に必須）
- [ ] プライバシーポリシーの制定日
- [ ] GA4・Metaピクセルの ID を設定し、Meta イベントマネージャで `Lead` `Schedule` が届くか確認
- [ ] GAS 連携後、実際に1件予約して、カレンダー・メール・シートを確認

計測イベント：`lp_view` → `cta_click`(Meta: Contact) → `form_start` → `generate_lead`(Meta: **Lead**) → `booking_complete`(Meta: Schedule)。
Meta広告の最適化イベントは、件数が出やすい `Lead` から始め、週50件を超えたら `Schedule` に切り替えます。
