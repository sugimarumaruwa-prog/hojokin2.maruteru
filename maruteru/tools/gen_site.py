"""Generate maruteru/site/index.html (JA) and en/index.html (EN) from one template."""
import os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "site")

HERO_ART = '''<svg viewBox="0 0 520 560" role="img" aria-label="{alt}" xmlns="http://www.w3.org/2000/svg">
<rect x="4" y="4" width="512" height="552" rx="10" fill="#FFFFFF" stroke="#141414" stroke-width="6"/>
<rect x="24" y="24" width="300" height="250" fill="#FFF6D6" stroke="#141414" stroke-width="5"/>
<g stroke="#141414" stroke-opacity=".12" stroke-width="3">{speed}</g>
<rect x="88" y="120" width="70" height="120" fill="#fff" stroke="#141414" stroke-width="5"/><rect x="168" y="80" width="90" height="160" fill="#fff" stroke="#141414" stroke-width="5"/>
<g fill="#141414"><rect x="102" y="138" width="14" height="14"/><rect x="130" y="138" width="14" height="14"/><rect x="102" y="168" width="14" height="14"/><rect x="130" y="168" width="14" height="14"/><rect x="184" y="98" width="16" height="16"/><rect x="224" y="98" width="16" height="16"/><rect x="184" y="132" width="16" height="16"/><rect x="224" y="132" width="16" height="16"/><rect x="184" y="166" width="16" height="16"/><rect x="224" y="166" width="16" height="16"/></g>
<circle cx="270" cy="70" r="30" fill="#FFC93C" stroke="#141414" stroke-width="5"/><text x="270" y="82" text-anchor="middle" font-family="DM Serif Display,serif" font-size="34" fill="#141414">¥</text>
<line x1="24" y1="240" x2="324" y2="240" stroke="#141414" stroke-width="5"/>
<rect x="340" y="24" width="156" height="250" fill="#FFC93C" stroke="#141414" stroke-width="5"/>
<path d="M360 70 h116 a12 12 0 0 1 12 12 v64 a12 12 0 0 1 -12 12 h-60 l-24 22 v-22 h-32 a12 12 0 0 1 -12 -12 v-64 a12 12 0 0 1 12 -12z" fill="#fff" stroke="#141414" stroke-width="5"/>
<text x="418" y="128" text-anchor="middle" font-family="Zen Kaku Gothic New,sans-serif" font-weight="900" font-size="{bubble_size}" fill="#141414">{bubble}</text>
<g stroke="#141414" stroke-width="5" stroke-linecap="round"><line x1="372" y1="214" x2="392" y2="232"/><line x1="418" y1="206" x2="418" y2="236"/><line x1="464" y1="214" x2="444" y2="232"/></g>
<rect x="24" y="290" width="472" height="246" fill="#DDF1F6" stroke="#141414" stroke-width="5"/>
<circle cx="420" cy="350" r="34" fill="#FFC93C" stroke="#141414" stroke-width="5"/>
<path d="M24 430 C110 400 180 460 260 430 C340 400 410 450 496 420 V536 H24Z" fill="#7CC7DD" stroke="#141414" stroke-width="5"/>
<path d="M24 480 C120 455 190 505 280 478 C360 455 420 495 496 470 V536 H24Z" fill="#fff" stroke="#141414" stroke-width="5"/>
<path d="M90 420 l40 -70 l40 70z" fill="#E85F40" stroke="#141414" stroke-width="5"/><rect x="104" y="420" width="52" height="34" fill="#fff" stroke="#141414" stroke-width="5"/>
<text x="44" y="330" font-family="DM Serif Display,serif" font-size="26" fill="#141414">{panel3}</text>
</svg>'''

def speed():
    import math
    out = []
    for i in range(18):
        a = math.pi * (i / 18) * 2
        out.append(f'<line x1="{174+math.cos(a)*60:.0f}" y1="{149+math.sin(a)*60:.0f}" x2="{174+math.cos(a)*220:.0f}" y2="{149+math.sin(a)*220:.0f}"/>')
    return "".join(out)

def work_panel(bg, accent, kind):
    figs = {
        "job": '<rect x="70" y="150" width="180" height="130" rx="10" fill="#fff" stroke="#141414" stroke-width="5"/><rect x="88" y="168" width="144" height="80" fill="#DDF1F6" stroke="#141414" stroke-width="4"/><circle cx="160" cy="110" r="34" fill="#fff" stroke="#141414" stroke-width="5"/><path d="M128 100 q32 -40 64 0" fill="#3B2A20" stroke="#141414" stroke-width="5"/><circle cx="182" cy="92" r="6" fill="#FFC93C" stroke="#141414" stroke-width="3"/>',
        "jobEn": '<rect x="80" y="160" width="160" height="110" rx="10" fill="#fff" stroke="#141414" stroke-width="5"/><path d="M80 170 l80 56 l80 -56" fill="none" stroke="#141414" stroke-width="5"/><circle cx="160" cy="104" r="34" fill="#fff" stroke="#141414" stroke-width="5"/><path d="M128 96 q32 -34 64 0" fill="#141414"/>',
        "sea": '<circle cx="230" cy="100" r="30" fill="#FFC93C" stroke="#141414" stroke-width="5"/><path d="M0 220 C60 200 110 240 170 220 C230 200 280 235 320 215 V400 H0Z" fill="#7CC7DD" stroke="#141414" stroke-width="5"/><path d="M0 270 C70 250 120 290 190 268 C250 250 290 280 320 262 V400 H0Z" fill="#fff" stroke="#141414" stroke-width="5"/><circle cx="110" cy="170" r="26" fill="#fff" stroke="#141414" stroke-width="5"/>',
    }
    return f'''<svg viewBox="0 0 320 400" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="320" height="400" fill="{bg}"/>
<rect x="14" y="14" width="292" height="372" fill="none" stroke="#141414" stroke-width="5"/>{figs[kind]}
<rect x="22" y="326" width="120" height="34" rx="17" fill="{accent}" stroke="#141414" stroke-width="4"/><text x="82" y="349" text-anchor="middle" font-family="DM Serif Display,serif" font-size="18" fill="#141414">Sample</text></svg>'''

RING = '''<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="41" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="3 3"/>
<polygon points="79,23 74.5,21.5 77.8,26" fill="#E85F40"/><polygon points="77,79 78.5,74.5 74,77.8" fill="#E85F40"/><polygon points="21,77 25.5,78.5 22.2,74" fill="#E85F40"/><polygon points="23,21 21.5,25.5 26,22.2" fill="#E85F40"/></svg>'''

T = {
 "ja": dict(
  lang="ja", title="マールテル合同会社｜補助金サポートと漫画広告", desc="大阪・玉造のマールテル合同会社。補助金のサポート、日本向け・海外向けの漫画広告、SNSメディアの運営で、地域の仕事を回します。",
  css="css/style.css", js="js/main.js", home="./", other="en/", other_label="English",
  nav=[("about","私たちについて"),("service","事業内容"),("works","作品"),("price","料金"),("media","メディア"),("company","会社概要"),("contact","お問い合わせ")],
  menu="メニュー", eyebrow="MARUTERU LLC ／ 大阪・玉造",
  h1='<span class="nw">補助金と、</span><span class="nw"><mark>伝わる広告</mark>で、</span><br><span class="nw">地域の仕事を</span><span class="nw">回す。</span>',
  lead="マールテルは、補助金のサポートと、日本向け・海外向けの漫画広告、SNSメディアの運営をひとつにつないで、地域の会社とお店の「次の一歩」をつくります。",
  cta1="無料で相談する", cta2="漫画広告の作品を見る",
  art_alt="ビル、吹き出し、沖縄の海を3つのコマで描いたイラスト", bubble="伝わる！", bubble_size="34", panel3="Okinawa",
  about_h='<span class="nw">お金の話と、</span><span class="nw">伝え方の話を、</span><span class="nw">一緒にする会社です。</span>',
  about_p=["補助金で設備やサービスをつくっても、お客さんに伝わらなければ売上になりません。逆に、いい広告があっても、つくる資金がなければ始まりません。",
           "マールテルは、この2つを一緒に考えます。補助金選びの相談から、漫画広告やSNSでの発信まで、ひとつの窓口で進められます（申請書類の作成・提出は、提携の行政書士が担当します）。"],
  facts=[("大阪・玉造","拠点"),("日本語・英語","漫画広告の対応言語"),("沖縄・東京・大阪","運営するメディア")],
  svc_lead="4つの事業が、ひとつの輪でつながっています。補助金でつくり、漫画広告で伝え、メディアで広げ、地域の仕事が次の相談を連れてきます。",
  core="地域の<br>仕事の輪",
  nodes=[("補助金サポート","つくる資金"),("漫画広告","伝える"),("SNS・メディア","広げる"),("観光・地域事業","続ける")],
  cards=[("補助金サポート","設備投資や新しいサービスに使える補助金を一緒に探し、事業の中身づくりを相談しながら進めます。申請書類の作成・提出は、提携の行政書士が担当します。","合う補助金の診断|事業の中身・進め方の相談|申請書類は提携の行政書士が担当"),
         ("漫画広告（日本向け・海外向け）","読んで、買いたくなる漫画広告をつくります。海外向けは直訳せず、その国の人の感覚に合わせてつくり直します。","Instagram・LP・Meta広告|日本語・英語（ほかの言語も相談可）|広告文と表現チェックつき"),
         ("SNS・メディア運営","沖縄ウェルネスなど、地域のSNSメディアを自社で運営しています。取材や記事、PRの相談も受けます。","沖縄ウェルネス（Instagram）|東京・大阪ウェルネスメディア（準備中）|取材・PR投稿"),
         ("観光・地域の事業","旅館や体験、観光の事業者さんの集客と、補助金の活用を一緒に考えます。","観光の補助金に使える診断ツールを自社で開発|インバウンド向けの発信|イベントの企画")],
  works_lead="漫画広告のサンプルです。お客様の許可が取れた実際の作品は、順に追加します。",
  works=[("job","#FFF6D6","#FFC93C",["日本向け","転職"],"転職サポートの漫画広告","「日曜の夜がこわい」20代の販売職に向けた、縦読み8コマ。"),
         ("jobEn","#EEF6FF","#FFFFFF",["海外向け","English"],"Job change support (English)","同じ商品を、日本で働く外国人向けにつくり直した英語版。"),
         ("sea","#DDF1F6","#FFFFFF",["海外向け","中文"],"沖縄ウェルネス旅（台湾向け）","朝ヨガと海の旅を、台湾の30代に向けて。繁体字中国語。")],
  cmp_head=["","日本向け","海外向け（英語）"],
  cmp=[("主人公","27歳・アパレル販売","日本に住んで3年・飲食のアルバイト"),("1コマ目","また日曜の夜が来た…","Another “we’ll let you know” email…"),("最後の行動","LINEで無料相談","英語で無料相談（フォーム）")],
  cmp_note="同じ転職サービスでも、日本向けと海外向けでは悩みも行動も違います。マールテルは、ここから作り直します。",
  price_lead="料金は目安です。内容と量でお見積もりします。",
  price=[("4コマ（SNS投稿）","¥30,000〜","$200〜"),("縦読み8コマ（広告）","¥80,000〜","$550〜"),("縦読み16コマ（LP）","¥150,000〜","$1,000〜"),("言語の追加（1言語）","¥20,000〜","$140〜")],
  price_note="【仮】税別。公開前に金額を確定してください。",
  steps=["お問い合わせ・ヒアリング","企画とネーム（コマ割り）の確認","作画・文字入れ","海外向けの言語版（ご希望の場合）","納品・広告での使い方の相談"],
  media_lead="地域のSNSメディアを、自社で運営しています。",
  media=[("Okinawa","沖縄ウェルネス","沖縄旅行の天気・服装・ホテル選びを、気象庁の数字と現地の目線で。","運営中"),
         ("Tokyo","東京ウェルネスメディア","経営者の朝の習慣や、街のととのう場所を取材します。","準備中"),
         ("Osaka","大阪ウェルネスメディア","大阪の、からだと心が軽くなる場所と人を紹介します。","準備中")],
  news=[("2026.12.28","お知らせ","コーポレートサイトを公開しました（サンプル）"),("2026.12.27","メディア","沖縄ウェルネスの投稿を始めました（サンプル）"),("2026.12.20","サービス","日本向け・海外向けの漫画広告の受付を始めました（サンプル）")],
  co=[("社名","マールテル合同会社"),("所在地",'大阪府大阪市天王寺区玉造 <span class="todo">【番地を記入】</span>'),("代表",'<span class="todo">【代表社員の名前を記入】</span>'),("設立",'<span class="todo">【設立日を記入】</span>'),
      ("事業内容","補助金の活用サポート／漫画広告の企画・制作（日本向け・海外向け）／SNSメディアの運営／観光・地域事業の支援")],
  contact_h="お問い合わせ", contact_lead="補助金のこと、漫画広告のこと、取材のこと、どれでもお気軽にどうぞ。送信ボタンを押すと、メールの作成画面が開きます。",
  f_name="お名前", f_company="会社名・店名（任意）", f_email="メールアドレス", f_topic="ご相談の内容", topics=["補助金のこと","漫画広告（日本向け）","漫画広告（海外向け）","SNS・取材・PR","そのほか"],
  f_msg="ご相談の詳細", f_send="メールを作成する",
  sec=dict(about=("About","私たちについて"),service=("Service","事業内容"),works=("Works","漫画広告の作品"),price=("Price","料金と流れ"),media=("Media","運営するメディア"),news=("News","お知らせ"),company=("Company","会社概要"),contact=("Contact","お問い合わせ")),
  foot="© <span id=\"year\">2026</span> MARUTERU LLC", sample="サンプル"),
 "en": dict(
  lang="en", title="MARUTERU LLC | Subsidy support & manga ads", desc="MARUTERU LLC in Osaka, Japan. Subsidy support, manga ads for Japan and overseas, and local social media, working together to keep local business moving.",
  css="../css/style.css", js="../js/main.js", home="./", other="../", other_label="日本語",
  nav=[("about","About"),("service","Services"),("works","Works"),("price","Price"),("media","Media"),("company","Company"),("contact","Contact")],
  menu="Menu", eyebrow="MARUTERU LLC / OSAKA, JAPAN",
  h1='<span class="nw">Funding and</span> <span class="nw"><mark>ads that speak</mark>,</span><br><span class="nw">for local business.</span>',
  lead="We connect subsidy support, manga ads for Japan and the world, and our own local social media, so local companies and shops can take their next step.",
  cta1="Free consultation", cta2="See our manga ads",
  art_alt="Three manga panels: buildings, a speech bubble and the Okinawa sea", bubble="Wow!", bubble_size="36", panel3="Okinawa",
  about_h='<span class="nw">We talk about money</span> <span class="nw">and messaging,</span> <span class="nw">together.</span>',
  about_p=["A subsidy can fund a new service, but sales only come when customers understand it. And a great ad needs a budget to begin with.",
           "MARUTERU handles both. From choosing a subsidy in Japan to manga ads and social media, you work with one team. Application documents are prepared and filed by our partner gyoseishoshi (licensed administrative scrivener)."],
  facts=[("Osaka, Japan","Based in"),("Japanese & English","Manga ad languages"),("Okinawa, Tokyo, Osaka","Our local media")],
  svc_lead="Four services form one cycle: subsidies fund it, manga ads explain it, our media spreads it, and local work brings the next project.",
  core="Local<br>business<br>cycle",
  nodes=[("Subsidy support","Fund"),("Manga ads","Explain"),("Social media","Spread"),("Tourism & local","Sustain")],
  cards=[("Subsidy support (Japan)","We help you find Japanese subsidies for equipment or new services and plan the project. Application documents are prepared and filed by our partner gyoseishoshi (licensed administrative scrivener).","Subsidy matching|Project planning advice|Applications by a partner gyoseishoshi"),
         ("Manga ads for Japan & overseas","Manga ads that people read and want to buy from. For overseas audiences we never translate word for word: we rebuild the story for that culture.","Instagram, landing pages, Meta ads|Japanese & English (other languages on request)|Ad copy and claim check included"),
         ("Social media & local media","We run our own local media such as Okinawa Wellness, and offer interviews, articles and PR posts.","Okinawa Wellness (Instagram)|Tokyo & Osaka Wellness Media (coming soon)|Interviews & PR posts"),
         ("Tourism & local business","For inns, tours and tourism businesses: marketing to visitors and using tourism subsidies.","Our own tourism-subsidy check tool|Inbound marketing|Event planning")],
  works_lead="Sample manga ads. Client work will be added once clients approve.",
  works=[("job","#FFF6D6","#FFC93C",["Japan","Japanese"],"Job change support (Japanese)","An 8-panel vertical manga for retail workers in their 20s who dread Sunday nights."),
         ("jobEn","#EEF6FF","#FFFFFF",["Overseas","English"],"Job change support (English)","The same service, rebuilt for foreign residents working in Japan."),
         ("sea","#DDF1F6","#FFFFFF",["Overseas","Chinese"],"Okinawa wellness trip (Taiwan)","Morning yoga and the sea, for travellers in their 30s from Taiwan. Traditional Chinese.")],
  cmp_head=["","For Japan","For overseas (English)"],
  cmp=[("Main character","27, retail clerk","3 years in Japan, part-time at a restaurant"),("First panel","“Another Sunday night…”","Another “we’ll let you know” email…"),("Call to action","Free chat on LINE","Free consultation in English (form)")],
  cmp_note="Same service, different worries and different next steps. That is why we rebuild, not translate.",
  price_lead="Guide prices. We quote by scope and volume.",
  price=[("4-panel (social post)","¥30,000+","$200+"),("8-panel vertical (ad)","¥80,000+","$550+"),("16-panel vertical (landing page)","¥150,000+","$1,000+"),("Extra language (each)","¥20,000+","$140+")],
  price_note="[Draft] Excluding tax. Finalise before publishing.",
  steps=["Inquiry and brief","Concept and panel script review","Drawing and lettering","Language versions (optional)","Delivery and ad-use advice"],
  media_lead="We run our own local social media.",
  media=[("Okinawa","Okinawa Wellness","Weather, what to wear and where to stay in Okinawa, based on official weather data and local experience.","Live"),
         ("Tokyo","Tokyo Wellness Media","Interviews on leaders’ morning routines and places to recharge in the city.","Coming soon"),
         ("Osaka","Osaka Wellness Media","People and places in Osaka that make body and mind feel lighter.","Coming soon")],
  news=[("2026.12.28","News","Our corporate website is live (sample)"),("2026.12.27","Media","Okinawa Wellness started posting (sample)"),("2026.12.20","Service","Now taking manga ad orders for Japan and overseas (sample)")],
  co=[("Company","MARUTERU LLC (マールテル合同会社)"),("Address",'Tamatsukuri, Tennoji-ku, Osaka, Japan <span class="todo">[add street address]</span>'),("Representative",'<span class="todo">[add name]</span>'),("Founded",'<span class="todo">[add date]</span>'),
      ("Business","Subsidy support / manga ad planning and production for Japan and overseas / local social media / support for tourism and local business")],
  contact_h="Contact", contact_lead="Questions about subsidies, manga ads or media coverage are all welcome. The button opens your email app with the message filled in.",
  f_name="Name", f_company="Company (optional)", f_email="Email", f_topic="Topic", topics=["Subsidies in Japan","Manga ads for Japan","Manga ads for overseas","Media / PR","Other"],
  f_msg="Message", f_send="Write email",
  sec=dict(about=("About","Who we are"),service=("Services","What we do"),works=("Works","Manga ads"),price=("Price","Price & process"),media=("Media","Our media"),news=("News","Updates"),company=("Company","Company profile"),contact=("Contact","Get in touch")),
  foot="© <span id=\"year\">2026</span> MARUTERU LLC", sample="Sample"),
}

def hd(t, key, extra=""):
    en, jp = t["sec"][key]
    return f'<div class="sec-hd"><div><div class="en">{en}</div><h2>{jp}</h2></div>{f"<p>{extra}</p>" if extra else ""}</div>'

def page(t):
    nav = "".join(f'<a href="#{i}">{l}</a>' for i, l in t["nav"]) + f'<a class="lang" href="{t["other"]}" hreflang="{"en" if t["lang"]=="ja" else "ja"}">{t["other_label"]}</a>'
    art = HERO_ART.format(alt=t["art_alt"], speed=speed(), bubble=t["bubble"], bubble_size=t["bubble_size"], panel3=t["panel3"])
    facts = "".join(f'<div class="fact"><b>{a}</b><span>{b}</span></div>' for a, b in t["facts"])
    nodes = "".join(f'<div class="node n{i+1}">{a}<small>{b}</small></div>' for i, (a, b) in enumerate(t["nodes"]))
    cards = "".join(f'<article class="card"><div class="no">0{i+1}</div><h3>{a}</h3><p>{b}</p><ul>{"".join(f"<li>{x}</li>" for x in c.split("|"))}</ul></article>' for i, (a, b, c) in enumerate(t["cards"]))
    works = "".join(f'<article class="work"><div class="pnl">{work_panel(bg, ac, k)}</div><div class="meta"><div class="tags">{"".join(f"<span class=\"tag{" y" if j==0 else ""}\">{x}</span>" for j, x in enumerate(tags))}<span class="tag">{t["sample"]}</span></div><h3>{h}</h3><p>{p}</p></div></article>' for k, bg, ac, tags, h, p in t["works"])
    cmp = "".join(f"<div>{x}</div>" for x in t["cmp_head"]) + "".join(f"<div><b>{a}</b></div><div>{b}</div><div>{c}</div>" for a, b, c in t["cmp"])
    price = "".join(f'<div class="prow"><b>{a}</b><span>{b}</span><span class="en">{c}</span></div>' for a, b, c in t["price"])
    steps = "".join(f'<div class="step">{s}</div>' for s in t["steps"])
    media = "".join(f'<article class="mcard"><div class="city">{c}</div><h3>{h}</h3><p>{p}</p><span class="status{"" if i==0 else " wait"}">{s}</span></article>' for i, (c, h, p, s) in enumerate(t["media"]))
    news = "".join(f'<a href="#"><time>{d}</time><span class="cat">{c}</span><span>{x}</span></a>' for d, c, x in t["news"])
    co = "".join(f"<tr><th>{a}</th><td>{b}</td></tr>" for a, b in t["co"])
    topics = "".join(f"<option>{x}</option>" for x in t["topics"])
    return f'''<!DOCTYPE html>
<html lang="{t["lang"]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{t["title"]}</title>
<meta name="description" content="{t["desc"]}">
<link rel="alternate" hreflang="{"en" if t["lang"]=="ja" else "ja"}" href="{t["other"]}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=Zen+Kaku+Gothic+New:wght@400;500;700;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{t["css"]}">
</head>
<body>
<header class="hd"><div class="wrap"><a class="logo" href="{t["home"]}"><span class="logo-mark">M</span>MARUTERU</a>
<button class="menu-btn" aria-expanded="false" aria-controls="nav">{t["menu"]}</button><nav class="nav" id="nav">{nav}</nav></div></header>
<main>
<section class="hero"><div class="wrap"><div><span class="eyebrow">{t["eyebrow"]}</span><h1>{t["h1"]}</h1><p class="lead">{t["lead"]}</p>
<div class="btns"><a class="btn" href="#contact">{t["cta1"]}</a><a class="btn ghost" href="#works">{t["cta2"]}</a></div></div>
<div class="hero-art">{art}</div></div></section>
<section class="sec" id="about"><div class="wrap">{hd(t,"about")}<div class="about"><h3>{t["about_h"]}</h3><div>{"".join(f"<p>{p}</p>" for p in t["about_p"])}<div class="facts">{facts}</div></div></div></div></section>
<section class="sec" id="service"><div class="wrap">{hd(t,"service",t["svc_lead"])}<div class="svc"><div class="ring">{RING}<div class="core">{t["core"]}</div>{nodes}</div><div class="cards">{cards}</div></div></div></section>
<section class="sec" id="works"><div class="wrap">{hd(t,"works",t["works_lead"])}<div class="works">{works}</div><div class="compare">{cmp}</div><p class="note">{t["cmp_note"]}</p></div></section>
<section class="sec" id="price"><div class="wrap">{hd(t,"price",t["price_lead"])}<div class="price"><div><div class="ptable">{price}</div><p class="note">{t["price_note"]}</p></div><div class="steps">{steps}</div></div></div></section>
<section class="sec" id="media"><div class="wrap">{hd(t,"media",t["media_lead"])}<div class="media">{media}</div></div></section>
<section class="sec" id="news"><div class="wrap">{hd(t,"news")}<div class="news">{news}</div></div></section>
<section class="sec" id="company"><div class="wrap">{hd(t,"company")}<table class="co">{co}</table></div></section>
<section class="sec" id="contact"><div class="wrap"><div class="contact"><div>{hd(t,"contact")}<p>{t["contact_lead"]}</p></div>
<form class="form" id="contact-form"><label>{t["f_name"]}<input name="name" required autocomplete="name"></label><label>{t["f_company"]}<input name="company" autocomplete="organization"></label>
<label>{t["f_email"]}<input name="email" type="email" required autocomplete="email"></label><label>{t["f_topic"]}<select name="topic">{topics}</select></label>
<label>{t["f_msg"]}<textarea name="message" required></textarea></label><button class="btn" type="submit">{t["f_send"]}</button></form></div></div></section>
</main>
<footer class="ft"><div class="wrap"><span>{t["foot"]}</span><a href="{t["other"]}">{t["other_label"]}</a></div></footer>
<script src="{t["js"]}"></script>
</body>
</html>
'''

os.makedirs(ROOT + "/en", exist_ok=True)
open(ROOT + "/index.html", "w", encoding="utf-8").write(page(T["ja"]))
open(ROOT + "/en/index.html", "w", encoding="utf-8").write(page(T["en"]))
print("ok")
