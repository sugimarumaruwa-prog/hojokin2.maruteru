#!/usr/bin/env node
/**
 * レスポンシブ検索広告（Google / Yahoo!）の文字数チェック。
 * 全角=2・半角=1 で数え、見出し30・説明文90・パス15 を超えたらエラー。
 * 使い方: node scripts/check-ad-copy.mjs ../docs/ads/rsa-umimaru.csv
 * CSV列: ad_group,type,text  （type = headline | description | path）
 */
import { readFileSync } from "node:fs";

const LIMITS = { headline: 30, description: 90, path: 15 };
const width = (s) => [...s].reduce((n, ch) => n + (/[\u0000-ÿ｡-ﾟ]/.test(ch) ? 1 : 2), 0);

let errors = 0;
for (const file of process.argv.slice(2)) {
  const lines = readFileSync(file, "utf8").trim().split(/\r?\n/).slice(1);
  const counts = {};
  for (const line of lines) {
    const [group, type, ...rest] = line.split(",");
    const text = rest.join(",").replace(/^"|"$/g, "");
    const limit = LIMITS[type];
    if (!limit) { console.error(`✖ ${file}: 不明なtype "${type}"`); errors++; continue; }
    counts[group] ??= { headline: 0, description: 0, path: 0 };
    counts[group][type]++;
    const w = width(text);
    if (w > limit) { console.error(`✖ [${group}] ${type} ${w}/${limit}: ${text}`); errors++; }
  }
  for (const [g, c] of Object.entries(counts)) {
    if (c.headline < 3 || c.headline > 15) { console.error(`✖ [${g}] 見出しは3〜15本（現在${c.headline}）`); errors++; }
    if (c.description < 2 || c.description > 4) { console.error(`✖ [${g}] 説明文は2〜4本（現在${c.description}）`); errors++; }
  }
  console.log(`${file}: ${lines.length}行チェック`);
}
if (errors) { console.error(`\n${errors}件の問題があります`); process.exit(1); }
console.log("✓ すべて文字数制限内です");
