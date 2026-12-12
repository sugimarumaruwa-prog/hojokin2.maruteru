# 会議室：タスク・プロジェクトの抽出

## 今回の議事録と分析
{{inputs.minutes}}
{{inputs._by_station.analyze}}

## 文字起こし（根拠を引くために使う）
{{inputs.transcript}}

## 今あるタスク（重複を避けるため）
{{inputs.open_tasks}}

## 今あるプロジェクト
{{inputs.projects}}

## ルール
- タスクは「誰かが、次に、具体的にやること」だけ。「検討する」「考える」は、何を決めれば終わりかが言えるときだけタスクにする。
- `title` は動詞で始める（例：「見積書を〇〇社に送る」）。
- `due_date` は日付や「来週の金曜」などが**明言されたときだけ**入れる（会議の日を基準に日付にする）。言っていなければ `null`。
- `estimate_min` は現実的な作業時間（移動や待ち時間は入れない）。
- `priority`：締切が近い・お客様が待っている・お金に直結する = high。
- `source_quote` は根拠の発言をそのまま。`source_time` は mm:ss。
- 今あるタスクと同じ内容なら、新しく作らず `merge_with_task_id` に既存の id を入れる。
- 新しいプロジェクトは、複数のタスクがまとまる取り組みのときだけ `projects` に出す。
- 確信が低い（0.5 未満）ものも出してよいが、`confidence` を正直に付ける。

出力は構造化出力のスキーマ（config/schemas/task-candidates.schema.json）に従う。
