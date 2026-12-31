# 投資（NISA・金・個別株）

**もうけを当てにいく仕組みではなく、「決めたとおりに続ける」ための仕組みです。**
毎月第1月曜に1回だけ動かします。注文は必ず本人が証券会社の画面で出します。自動売買はしません。

| ファイル | 中身 |
|---|---|
| [`houshin.md`](houshin.md) | **まずここ。** 借入があるときは返済が先。何に何%入れるか、いつ売るか |
| [`flow.md`](flow.md) | 毎月・3か月ごと・毎年の手順と、誰が何をするか |
| [`soba/`](soba/) | 毎月の相場メモ（出典つき）。最初は [`2026-12-31.md`](soba/2026-12-31.md) |
| [`haibun.json`](haibun.json) | 割合と上限の数字（ここが正本。変えるときは理由を `houshin.md` に書く） |
| `tools/keisan.py` | 今月いくら何を買うかを計算する道具 |

## 使い方

```
python3 toushi/tools/keisan.py toushi/kinyurei.json   # 架空の数字での例
python3 toushi/tools/keisan.py toushi/kinyurei_hensai.json   # 借入があるときの例
python3 toushi/tools/test_keisan.py                    # 道具の検査
```

## ここに書かないもの

このリポジトリは**誰でも見られます**。次のものは、ファイルにもコミットの説明にも書きません。

- 口座の残高、投資額、損益、生活費、借入
- 持っている個別株の名前
- 証券口座の画面の写真

本人の数字は `toushi/private/` に置きます（Git に入らない設定です。作業場所が閉じると消えるので、保管は別にします）。
