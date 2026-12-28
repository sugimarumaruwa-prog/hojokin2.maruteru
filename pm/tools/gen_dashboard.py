"""portfolio.csv から優先順位ボード（pm/dashboard.html）を作り直す。

使い方: python3 pm/tools/gen_dashboard.py
1時間あたりの金額を変えるときは HOURLY を直す。
"""
import csv, html, os, datetime

HERE = os.path.dirname(os.path.abspath(__file__))
PM = os.path.join(HERE, "..")
HOURLY = 3000  # 仮：1時間あたりの金額（円）

def num(v):
    try:
        return float(str(v).replace(",", ""))
    except ValueError:
        return None

def man(yen):
    v = yen / 10000
    return f"{v:.1f}".rstrip("0").rstrip(".") + "万円"

rows = list(csv.DictReader(open(os.path.join(PM, "portfolio.csv"), encoding="utf-8-sig")))
for r in rows:
    g, p, h, c = (num(r["成功したら12か月の粗利（円）"]), num(r["90日で成果が出る確率（%）"]),
                  num(r["90日の手間（時間）"]), num(r["90日の現金（円）"]))
    if None not in (g, p, h, c):
        r["ev"] = g * p / 100
        r["cost"] = h * HOURLY + c
        r["roi"] = r["ev"] / r["cost"] if r["cost"] else 0
        r["p"] = p
    else:
        r["roi"] = None

scored = sorted([r for r in rows if r["roi"] is not None], key=lambda r: -r["roi"])
top = scored[0]["roi"] if scored else 1
updated = max(r["更新日"] for r in rows)
e = html.escape

def tag(k):
    icon = {"攻める": "▲", "小さく試す": "◆", "低コスト運転": "●", "寝かせる": "－", "土台": "■", "未採点": "？"}.get(k, "")
    return f'<span class="tag t-{e(k)}">{icon} {e(k)}</span>'

attack = [r for r in scored if r["区分"] == "攻める"]
trial = [r for r in scored if r["区分"] == "小さく試す"]

def card(r, rank):
    return f'''<article class="card">
<div class="card-hd"><span class="rank">{rank}</span>{tag(r["区分"])}</div>
<h3>{e(r["プロジェクト"])}</h3>
<div class="kpis"><div><b>{r["roi"]:.1f}倍</b><span>費用対効果</span></div><div><b>{r["p"]:.0f}%</b><span>確率（90日）</span></div><div><b>{man(r["ev"])}</b><span>期待値</span></div></div>
<p class="next"><span>次の打ち手</span>{e(r["次の打ち手"])}</p>
<p class="measure"><span>測る数字</span>{e(r["いま測る数字"])}</p>
</article>'''

cards = "".join(card(r, i + 1) for i, r in enumerate(attack)) + "".join(card(r, "試") for r in trial)

bars = "".join(f'''<div class="row">
<div class="name"><span class="id">{e(r["id"])}</span>{e(r["プロジェクト"])}<div class="sub">{tag(r["区分"])} 確率 {r["p"]:.0f}%・期待値 {man(r["ev"])}・費用 {man(r["cost"])}</div></div>
<div class="barcell"><div class="bar" style="width:{max(r["roi"] / top * 100, 1.5):.1f}%"></div><span class="val">{r["roi"]:.1f}倍</span></div>
</div>''' for r in scored)

def mini(kind, field):
    items = [r for r in rows if r["区分"] == kind]
    return "".join(f'<li><b>{e(r["プロジェクト"])}</b><span>{e(r[field])}</span></li>' for r in items)

steps = [("計測", "月曜、あなたが5つの数字を声で伝える"), ("採点", "Claude が確率・期待値・費用対効果を直す"),
         ("事例調査", "今週の問いを1つ。公的データ・同業の事例・発注サイトで調べる"), ("打ち手", "事例から3つ出し、安くて早い1つを選ぶ"),
         ("2週間テスト", "あなた＋ChatGPTで作る・送る・測る"), ("判定", "伸ばす・続ける・変える・寝かせる")]
loop = "".join(f'<li><span class="n">{i + 1}</span><b>{a}</b><span>{b}</span></li>' for i, (a, b) in enumerate(steps))

doc = f'''<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>マールテル｜プロジェクト優先順位ボード</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Zen+Kaku+Gothic+New:wght@400;500;700;900&display=swap" rel="stylesheet">
<style>
:root{{color-scheme:light;--bg:#F6F4EE;--surface:#FFFFFF;--text:#191919;--sub:#666666;--line:#E3DFD3;--ink:#141414;--accent:#FFC93C;--series:#257de0}}
*{{box-sizing:border-box;margin:0;padding:0}}
body{{font-family:'Zen Kaku Gothic New',system-ui,sans-serif;background:var(--bg);color:var(--text);line-height:1.7;-webkit-font-smoothing:antialiased}}
.wrap{{width:min(1240px,100% - 32px);margin-inline:auto}}
header{{background:var(--ink);color:#fff;padding:28px 0}}
header .wrap{{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap}}
header h1{{font-weight:900;font-size:clamp(22px,3vw,32px);line-height:1.3}}
header h1 small{{display:block;font-size:13px;font-weight:700;letter-spacing:.14em;color:var(--accent)}}
header p{{font-size:14px;color:#cfcfcf}}
section{{padding:36px 0 8px}}
h2{{font-weight:900;font-size:22px;margin-bottom:6px}}
.lead{{color:var(--sub);font-size:14px;margin-bottom:18px}}
.cards{{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}}
.card{{background:var(--surface);border:2px solid var(--ink);border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:10px}}
.card-hd{{display:flex;align-items:center;justify-content:space-between}}
.rank{{width:34px;height:34px;border-radius:50%;background:var(--accent);border:2px solid var(--ink);display:grid;place-items:center;font-weight:900}}
.card h3{{font-weight:900;font-size:17px;line-height:1.45}}
.kpis{{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:10px 0}}
.kpis b{{display:block;font-weight:900;font-size:20px;line-height:1.2}}
.kpis span{{font-size:11px;color:var(--sub);line-height:1.35;display:block}}
.next,.measure{{font-size:13px}}
.next span,.measure span{{display:block;font-weight:700;font-size:11px;color:var(--sub)}}
.tag{{display:inline-block;font-weight:700;font-size:12px;border:1.5px solid var(--ink);border-radius:999px;padding:1px 10px;background:var(--surface);white-space:nowrap}}
.t-攻める{{background:var(--accent)}}
.chart{{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:8px 20px}}
.row{{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:20px;align-items:center;padding:14px 0;border-top:1px solid var(--line)}}
.row:first-child{{border-top:0}}
.name{{font-weight:700;font-size:15px}}
.name .id{{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:6px;background:var(--ink);color:#fff;font-size:12px;margin-right:8px;vertical-align:1px}}
.sub{{font-weight:400;font-size:12px;color:var(--sub);margin-top:4px}}
.barcell{{display:flex;align-items:center;gap:10px}}
.bar{{height:14px;background:var(--series);border-radius:0 4px 4px 0}}
.val{{font-weight:900;font-size:16px;white-space:nowrap}}
.axisnote{{font-size:12px;color:var(--sub);padding:8px 0 4px;border-top:1px solid var(--line)}}
.loop{{list-style:none;display:grid;grid-template-columns:repeat(6,1fr);gap:12px;counter-reset:s}}
.loop li{{background:var(--surface);border:2px solid var(--ink);border-radius:14px;padding:14px;position:relative;display:flex;flex-direction:column;gap:4px}}
.loop li:not(:last-child)::after{{content:"→";position:absolute;right:-6px;top:50%;transform:translate(50%,-50%);font-weight:900;font-size:20px;z-index:2;background:var(--bg);line-height:1;padding:2px 0}}
.loop .n{{width:28px;height:28px;border-radius:50%;background:var(--accent);border:2px solid var(--ink);display:grid;place-items:center;font-weight:900;font-size:14px}}
.loop b{{font-weight:900;font-size:16px}}
.loop li span:last-child{{font-size:12px;color:var(--sub);line-height:1.5}}
.back{{font-size:13px;font-weight:700;margin-top:10px}}
.two{{display:grid;grid-template-columns:1fr 1fr;gap:16px}}
.box{{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:18px 20px}}
.box h3{{font-weight:900;font-size:16px;margin-bottom:8px}}
.rules{{width:100%;border-collapse:collapse;font-size:13px}}
.rules th,.rules td{{text-align:left;padding:8px 6px;border-top:1px solid var(--line);vertical-align:top}}
.rules th{{white-space:nowrap;font-weight:900}}
ol.q{{padding-left:1.3em;font-size:14px}}
.three{{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}}
.mini{{list-style:none;display:grid;gap:10px}}
.mini li{{font-size:13px;border-top:1px solid var(--line);padding-top:8px}}
.mini li b{{display:block;font-size:14px}}
.mini li span{{color:var(--sub)}}
footer{{padding:32px 0 48px;font-size:12px;color:var(--sub)}}
footer p+p{{margin-top:6px}}
@media(max-width:1000px){{.cards{{grid-template-columns:1fr 1fr}}.loop{{grid-template-columns:repeat(3,1fr)}}.loop li:nth-child(3)::after{{content:none}}}}
@media(max-width:680px){{
 .cards,.two,.three{{grid-template-columns:1fr}}
 .row{{grid-template-columns:1fr;gap:8px}}
 .loop{{grid-template-columns:1fr}}
 .loop li::after{{content:none!important}}
 .chart{{padding:4px 14px}}
}}
</style>
</head>
<body>
<header><div class="wrap"><h1><small>MARTELL PM BOARD</small>プロジェクト優先順位ボード</h1><p>{e(updated)} 更新・毎週月曜に見直し</p></div></header>
<main class="wrap">
<section><h2>いま攻める3つ＋小さく試す1つ</h2><p class="lead">時間の約8割を「攻める」に、約1割を「小さく試す」に使います。同時に攻めるのは3つまで。</p><div class="cards">{cards}</div></section>
<section><h2>費用対効果の順位</h2><p class="lead">期待値（成功したら12か月の粗利 × 90日で成果が出る確率）÷ 90日の費用（手間 × {HOURLY:,}円 ＋ 現金）。数字は仮置きで、毎週の実績で直します。</p>
<div class="chart">{bars}<p class="axisnote">棒の長さ＝費用対効果（1位を100%として表示）。1倍を超えると、かけた費用より期待値が大きい。</p></div></section>
<section><h2>フィードバックループ（毎週）</h2><p class="lead">数字と事例で、どこに時間を使うかを毎週決め直します。</p><ol class="loop">{loop}</ol><p class="back">⑥のあとは①に戻る。毎月第1月曜は、全部のプロジェクトを並べ直して時間の配分を決め直す。</p></section>
<section class="two">
<div class="box"><h3>判定ルール</h3><table class="rules">
<tr><th>伸ばす</th><td>2回続けて目標を達成 → 時間を増やす</td></tr>
<tr><th>続ける</th><td>目標の50%以上 → そのまま次の2週間</td></tr>
<tr><th>変える</th><td>目標の50%未満 → 事例調査に戻って打ち手を変える</td></tr>
<tr><th>寝かせる</th><td>打ち手を2回変えても50%未満 → 止めて再開の条件を書く</td></tr></table></div>
<div class="box"><h3>毎週の5つの質問（月曜）</h3><ol class="q"><li>今週、提案・案内した数は？</li><li>返信・商談・受注は？（受注は金額も）</li><li>使った時間は？（だいたいでOK）</li><li>Instagram の数字は？（フォロワー・保存数）</li><li>新しく始めたいこと、やめたいことは？</li></ol></div>
</section>
<section class="three">
<div class="box"><h3>{tag("低コスト運転")}　回すだけ</h3><ul class="mini">{mini("低コスト運転", "次の打ち手")}</ul></div>
<div class="box"><h3>{tag("寝かせる")}　再開の条件</h3><ul class="mini">{mini("寝かせる", "次の打ち手")}</ul></div>
<div class="box"><h3>{tag("土台")} {tag("未採点")}</h3><ul class="mini">{mini("土台", "次の打ち手")}{mini("未採点", "次の打ち手")}</ul></div>
</section>
</main>
<footer class="wrap"><p>土台（HP・Instagram・ChatGPTキット）は売上が他のプロジェクトにつくため採点しません。未採点は数字が来たら採点します。</p>
<p>根拠と出典：pm/reviews/ の最新のレビュー（厚生労働省 外国人雇用状況、持続化補助金 第17回の採択結果、改正行政書士法の解説、発注サイトの募集、PR単価の相場など）</p></footer>
</body>
</html>
'''
open(os.path.join(PM, "dashboard.html"), "w", encoding="utf-8").write(doc)
print("ok", len(scored), "scored")
