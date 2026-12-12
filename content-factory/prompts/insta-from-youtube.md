# 事務所 Instagram：YouTube の転用（切り抜き選び・キャプション）

## YouTube の動画
{{inputs}}（タイトル、文字起こし、動画の長さ）

## 今の部屋
{{station.id}}

## 部屋ごとの仕事
- **clip**：縦型リールにする区間を 1〜3 個選ぶ。各区間は 15〜60 秒。最初の 2 秒で話の結論や驚きがある場所から始める。
  各区間：`start`（mm:ss）、`end`、`hook_text`（画面の上に出す 15 字以内の文字）、選んだ理由。
  `output.json`：`{ "clips": [{ "start": "", "end": "", "hook_text": "", "reason": "" }] }`
- **caption**：キャプション（200 字以内。1 行目に要点、最後に「続きは YouTube で（プロフィールのリンク）」）とハッシュタグ 5〜8 個。
  `output.json`：`{ "caption": "", "hashtags": [] }`
