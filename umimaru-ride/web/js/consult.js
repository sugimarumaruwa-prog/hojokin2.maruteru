// 相談の画面。看板 → 状況を選ぶ → LINE・フォーム・メール
import { LINKS, WHO, PILL, services, letter, tell } from './services.js';
const $ = id => document.getElementById(id); let asked = [], wrote = false, done = null, kind = '';
const svc = id => services.find(v => v.id === id);
export const isOpen = () => !$('veil').hidden;
export function panel(k, html, after) { kind = k; done = after || null; $('inside').innerHTML = html; $('sheet').className = k; $('veil').className = k; $('veil').hidden = false; $('sheet').scrollTop = 0; $('dismiss').hidden = k === 'over'; ($('dismiss').hidden ? $('inside').querySelector('button') : $('dismiss')).focus({ preventScroll: true }); }
export function close() { if ($('veil').hidden) return; $('veil').hidden = true; const f = done; done = null; f && f(); }
export const head = (a, b) => `<div class="label">${a}</div><h2 id="caption">${b}</h2>`;
export const rows = (ids) => ids.map(i => { const v = svc(i); return `<button class="serve" data-ask="${i}"><b>${v.name}</b><span>${v.line}</span></button>`; }).join('');
let back = null;
export function list(after) { back = null; panel('list', head('相談できること', 'どれを相談しますか') + `<h3>${WHO.u.name}</h3>` + rows(services.filter(v => v.who === 'u').map(v => v.id)) + `<h3>${WHO.m.name}</h3>` + rows(services.filter(v => v.who === 'm').map(v => v.id)), after); }
export function consult(id, after, bk = null) {
  const v = svc(id), who = WHO[v.who]; asked = []; wrote = false; back = bk;
  panel('consult', head(who.name, v.name) + `<p>${v.line}</p><div class="asks">${v.asks.map((a, i) => `<button data-tick="${i}" aria-pressed="false">${a}</button>`).join('')}</div><label for="msg">送る文</label><textarea id="msg" data-id="${id}" rows="7">${letter(v)}</textarea>` +
    (v.who === 'u' ? `<a class="wide primary" data-copy="1" href="${LINKS.line}" target="_blank" rel="noopener noreferrer">文をコピーしてLINEを開く</a><a class="wide second" data-copy="1" href="${LINKS.form}" target="_blank" rel="noopener noreferrer">文をコピーしてフォームを開く</a>` : `<a class="wide primary" id="mailto" href="#">メールで送る</a><button class="wide second" data-do="copy">文をコピーする</button><p class="to">宛先　${LINKS.mail}</p>`) +
    `<p id="told" role="status">${who.note}</p><p class="links"><button data-do="list">ほかのサービスを見る</button><button data-do="close">${bk ? '結果に戻る' : 'ゲームに戻る'}</button></p>`, after);
  mail(); $('msg').oninput = () => { wrote = true; mail(); }; tell('consult', id);
}
function mail() { const a = $('mailto'); if (a) a.href = 'mailto:' + LINKS.mail + '?subject=' + encodeURIComponent('「' + svc($('msg').dataset.id).name + '」の相談') + '&body=' + encodeURIComponent($('msg').value); }
// LINEの画面が先に開くと、あとからのコピーは断られる。押した瞬間に、その場でコピーを終える
function copyText(ok) {
  const text = $('msg').value, say = m => { if ($('told')) $('told').textContent = m; }, t = document.createElement('textarea'), b = document.activeElement; t.value = text; t.readOnly = true; t.setAttribute('aria-hidden', 'true'); t.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px;user-select:text;-webkit-user-select:text'; $('sheet').append(t); t.select(); t.setSelectionRange(0, text.length); let did = false; try { did = document.execCommand('copy'); } catch {} t.remove(); b?.focus?.({ preventScroll: true }); if (did) return say(ok);
  const fail = () => say('コピーできませんでした。上の文を長押しして、コピーしてください'); try { navigator.clipboard.writeText(text).then(() => say(ok), fail); } catch { fail(); }
}
export const acts = {}; // 結果画面のボタンは、ゲーム側で足す
function leave() { const b = back; if (b) { back = null; done = null; b(); } else close(); }
$('dismiss').onclick = leave; $('veil').onclick = e => { if (e.target === $('veil') && kind !== 'over') leave(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen() && kind !== 'over') { e.stopImmediatePropagation(); leave(); } });
$('inside').onclick = e => {
  const b = e.target.closest('button,a'); if (!b) return; const d = b.dataset, keep = done, bk = back;
  if (d.copy) { copyText('文をコピーしました。開いた先の入力欄に貼りつけてください'); tell('send', $('msg').dataset.id); } if (b.id === 'mailto') tell('send', $('msg').dataset.id);
  if (d.ask) { if (kind === 'over') consult(d.ask, null, acts.result); else consult(d.ask, keep, bk); }
  if (d.tick !== undefined) { const v = svc($('msg').dataset.id), was = letter(v, asked), t = $('msg'); asked = asked.includes(v.asks[d.tick]) ? asked.filter(a => a !== v.asks[d.tick]) : [...asked, v.asks[d.tick]]; b.setAttribute('aria-pressed', asked.includes(v.asks[d.tick])); const line = asked.length ? 'いまの状況：' + asked.join('、') + '\n' : ''; t.value = !wrote || t.value === was ? letter(v, asked) : /いまの状況：.*\n?/.test(t.value) ? t.value.replace(/いまの状況：.*\n?/, line) : t.value.replace(/\n*$/, '\n' + line); mail(); }
  if (d.do === 'copy') { copyText('文をコピーしました'); tell('send', $('msg').dataset.id); } else if (d.do === 'close') leave(); else if (d.do === 'list') { const r = kind === 'over' ? acts.result : bk; list(keep); back = r; } else if (d.do) acts[d.do]?.();
};
// 新しい版に切りかわっても、書きかけの文を残す
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ id: kind === 'consult' && isOpen() ? $('msg').dataset.id : '', text: $('msg')?.value || '' })); hot?.ready?.(d => { if (d?.id && svc(d.id)) { consult(d.id); $('msg').value = d.text; wrote = true; mail(); } });
