#!/usr/bin/env python3
"""今月、何をいくら買うかを計算する。売りの指示は出さない。

使い方: python3 toushi/tools/keisan.py 数字のファイル.json
"""
import json
import sys
from pathlib import Path

RULES = Path(__file__).resolve().parent.parent / "haibun.json"
CORE = "全世界株"
GOLD = "金"
STOCK = "個別株"
UNIT = 100  # 投資信託は100円から買えるので、100円単位でそろえる


def keisan(rules, data):
    target = rules["割合"]
    hold = {k: data["保有"].get(k, 0) for k in target}
    budget = data["今月の投資額"]
    if budget < 0 or data["月の生活費"] <= 0 or min(hold.values()) < 0:
        raise ValueError("金額はマイナスにできません。生活費は1円以上にしてください")

    notes = []
    total = sum(hold.values())
    need = data["月の生活費"] * rules["生活用の現金の月数"]
    short = need - data["生活用の現金"]
    allowed = set(target)

    if short > 0:
        stage = 0
        allowed = {CORE}
        cap = rules["段階0の月の上限"]
        notes.append(f"生活用の現金があと{short:,}円足りません。先に現金をためます")
        if budget > cap:
            notes.append(f"投資は月{cap:,}円まで。残り{budget - cap:,}円は現金に回します")
            budget = cap
    elif total < rules["個別株を新しく買ってよい合計額"]:
        stage = 1
        allowed.discard(STOCK)
    else:
        stage = 2

    if total and hold[STOCK] / total > target[STOCK]:
        notes.append(
            f"個別株が全体の{hold[STOCK] / total:.0%}で、上限の{target[STOCK]:.0%}を超えています。買い足しません"
        )

    # 買ったあとの合計を基準に、足りない分の大きさに応じて分ける
    budget = budget // UNIT * UNIT
    after = total + budget
    lack = {k: max(0, target[k] * after - hold[k]) if k in allowed else 0 for k in target}
    lack_sum = sum(lack.values())
    buy = {k: 0 for k in target}
    if budget:
        for k in target:
            if k != CORE and lack_sum:
                share = min(lack[k], budget * lack[k] / lack_sum)
                if k == GOLD:  # 一度に買わず、足りない分を何か月にも分ける
                    share = min(share, max(budget * target[k], lack[k] / rules["金を分ける月数"]))
                buy[k] = int(share // UNIT * UNIT)
        buy[CORE] = budget - sum(buy.values())  # 端数と行き場のない分は土台へ

    used, limit = data["今年使ったNISA枠"], rules["NISA年間枠"]
    room_t = max(0, limit["つみたて"] - used["つみたて"])
    room_g = max(0, limit["成長"] - used["成長"])
    tsumitate = min(buy[CORE], room_t)
    growth_want = buy[CORE] - tsumitate + sum(v for k, v in buy.items() if k != CORE)
    growth = min(growth_want, room_g)
    if growth_want > growth:
        notes.append(f"NISAの年間枠に{growth_want - growth:,}円入りません。来年に回します")

    new = {k: hold[k] + buy[k] for k in target}
    new_total = sum(new.values())
    stress = {
        name: round(sum(new[k] * r[k] for k in target))
        for name, r in rules["下落の想定"].items()
    }
    return {
        "段階": stage,
        "買う額": buy,
        "NISA枠": {"つみたて": tsumitate, "成長": growth},
        "買ったあと": new,
        "割合": {k: (v / new_total if new_total else 0) for k, v in new.items()},
        "下落したら": stress,
        "注意": notes,
    }


def hyouji(r):
    print(f"段階 {r['段階']}\n\n今月買う額")
    for k, v in r["買う額"].items():
        print(f"  {k}: {v:,}円（買ったあと {r['買ったあと'][k]:,}円・{r['割合'][k]:.0%}）")
    print("\n使うNISA枠")
    for k, v in r["NISA枠"].items():
        print(f"  {k}: {v:,}円")
    print("\nもし下がったら（仮の想定）")
    for k, v in r["下落したら"].items():
        print(f"  {k}: {v:,}円")
    if r["注意"]:
        print("\n注意")
        for n in r["注意"]:
            print(f"  - {n}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    rules = json.loads(RULES.read_text(encoding="utf-8"))
    hyouji(keisan(rules, json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))))
