# 会議室：分析

## 今回の議事録
{{inputs.minutes}}

## 過去 3 回の議事録
{{inputs.previous_minutes}}

## 進行中のプロジェクト
{{inputs.projects}}

## やること
- `progressed`：前回から進んだこと
- `stalled`：前回も話に出たのに進んでいないこと（何回目かも書く）
- `new_projects`：新しく出てきた案件・取り組み
- `decide_next`：次の会議までに決めないといけないこと

各項目は 1 行で、根拠になった議事録の箇所が分かるように書く。
`output.json`：`{ "progressed": [], "stalled": [], "new_projects": [], "decide_next": [] }`
