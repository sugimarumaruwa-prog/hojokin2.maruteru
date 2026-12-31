import json
import unittest

from keisan import RULES, keisan

RULE = json.loads(RULES.read_text(encoding="utf-8"))


def data(core=0, gold=0, stock=0, budget=50000, cash=1200000, t=0, g=0):
    return {
        "月の生活費": 200000,
        "生活用の現金": cash,
        "今月の投資額": budget,
        "保有": {"全世界株": core, "金": gold, "個別株": stock},
        "今年使ったNISA枠": {"つみたて": t, "成長": g},
    }


class Keisan(unittest.TestCase):
    def test_割合の合計は1(self):
        self.assertAlmostEqual(sum(RULE["割合"].values()), 1)

    def test_現金が足りないと土台だけ月1万円まで(self):
        r = keisan(RULE, data(cash=100000))
        self.assertEqual(r["段階"], 0)
        self.assertEqual(r["買う額"], {"全世界株": 10000, "金": 0, "個別株": 0})

    def test_合計が小さいうちは個別株を買わない(self):
        r = keisan(RULE, data())
        self.assertEqual(r["段階"], 1)
        self.assertEqual(r["買う額"]["個別株"], 0)
        self.assertGreater(r["買う額"]["金"], 0)

    def test_割合どおりなら割合どおりに買う(self):
        r = keisan(RULE, data(core=800000, gold=100000, stock=100000))
        self.assertEqual(r["買う額"], {"全世界株": 40000, "金": 5000, "個別株": 5000})

    def test_個別株が多すぎると買い足さない(self):
        r = keisan(RULE, data(core=100000, stock=900000))
        self.assertEqual(r["買う額"]["個別株"], 0)
        self.assertTrue(any("個別株" in n for n in r["注意"]))

    def test_金は12か月以上に分ける(self):
        r = keisan(RULE, data(core=900000, stock=100000, budget=50000))
        self.assertLessEqual(r["買う額"]["金"], 105000 / 12)
        self.assertGreater(r["買う額"]["金"], 5000)

    def test_買う額の合計は投資額と同じで上限を超えない(self):
        for core in (0, 333333, 5000000):
            for gold in (0, 77777, 900000):
                for stock in (0, 123456, 2000000):
                    for budget in (0, 3000, 50000, 1000000):
                        r = keisan(RULE, data(core, gold, stock, budget))
                        self.assertEqual(sum(r["買う額"].values()), budget)
                        for k in ("金", "個別株"):
                            if r["買う額"][k]:
                                self.assertLessEqual(r["割合"][k], RULE["割合"][k] + 1e-9)

    def test_つみたて枠を超えた分は成長枠に入る(self):
        r = keisan(RULE, data(core=8000000, gold=1000000, stock=1000000, budget=100000, t=1190000))
        self.assertEqual(r["NISA枠"], {"つみたて": 10000, "成長": 90000})

    def test_枠がなければ知らせる(self):
        r = keisan(RULE, data(core=800000, gold=100000, stock=100000, t=1200000, g=2400000))
        self.assertTrue(any("NISA" in n for n in r["注意"]))

    def test_危機の想定は方針に書いた半分(self):
        r = keisan(RULE, data(core=800000, gold=100000, stock=100000, budget=0))
        self.assertIn(-500000, r["下落したら"].values())

    def test_マイナスは受け付けない(self):
        with self.assertRaises(ValueError):
            keisan(RULE, data(budget=-1))


if __name__ == "__main__":
    unittest.main()
