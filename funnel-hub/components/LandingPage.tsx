import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { Lp } from "@/lib/lps";
import { brands, COPYRIGHT_YEAR } from "@/lib/site";
import CtaLink from "./CtaLink";
import PixelInit from "./PixelInit";
import StickyBar from "./StickyBar";

/** "**強調**" と改行(\n)を描画 */
export function RichTitle({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <>
      {lines.map((line, i) => (
        <span key={i} style={{ display: "block" }}>
          {line.split("**").map((part, j) => (j % 2 === 1 ? <em key={j}>{part}</em> : <span key={j}>{part}</span>))}
        </span>
      ))}
    </>
  );
}

function Section({ title, children, tone = "plain" }: { title: string; children: ReactNode; tone?: "plain" | "soft" | "dark" }) {
  return (
    <section className={`lp-section lp-section--${tone}`}>
      <div className="lp-inner">
        <h2 className="lp-h2">
          <RichTitle text={title} />
        </h2>
        {children}
      </div>
    </section>
  );
}

export default function LandingPage({ lp }: { lp: Lp }) {
  const brand = brands[lp.brand];
  const bookingHref = `/booking/${lp.funnel}?lp=${lp.slug}${lp.preselectTopic ? `&topic=${lp.preselectTopic}` : ""}`;
  const style = {
    "--primary": brand.theme.primary,
    "--accent": brand.theme.accent,
    "--accent-dark": brand.theme.accentDark,
    "--soft": brand.theme.soft,
  } as CSSProperties;

  return (
    <div className="lp" style={style}>
      <PixelInit pixelId={brand.metaPixelId} event="ViewContent" gaEvent="lp_view" params={{ content_name: lp.slug, lp: lp.slug }} />

      <header className="lp-header">
        <div className="lp-header-inner">
          <div>
            <div className="lp-brand">{brand.name}</div>
            <div className="lp-tagline">{brand.tagline}</div>
          </div>
          <a className="lp-tel" href={`tel:${brand.tel.replace(/[^0-9+]/g, "")}`}>
            📞 {brand.tel}
          </a>
        </div>
      </header>

      {/* ① ファーストビュー */}
      <section className="lp-hero">
        <div className="lp-inner">
          <p className="lp-eyebrow">{lp.hero.eyebrow}</p>
          <h1 className="lp-h1">
            <RichTitle text={lp.hero.title} />
          </h1>
          <p className="lp-lead">{lp.hero.lead}</p>
          <ul className="lp-checks">
            {lp.hero.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
          <CtaLink href={bookingHref} pixelId={brand.metaPixelId} lp={lp.slug} position="hero" className="cta cta--big">
            {lp.hero.cta}
          </CtaLink>
          {lp.hero.note && <p className="lp-note">{lp.hero.note}</p>}
        </div>
      </section>

      {/* ② 共感 */}
      <Section title={lp.problems.title} tone="soft">
        <ul className="lp-problems">
          {lp.problems.items.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </Section>

      {/* ③ 放置するリスク */}
      {lp.risk && (
        <Section title={lp.risk.title}>
          <p className="lp-body">{lp.risk.body}</p>
        </Section>
      )}

      {/* ④ 解決策・選ばれる理由 */}
      <Section title={lp.solution.title} tone="soft">
        <p className="lp-body">{lp.solution.body}</p>
        <div className="lp-points">
          {lp.solution.points.map((pt) => (
            <div className="lp-point" key={pt.title}>
              <h3>{pt.title}</h3>
              <p>{pt.body}</p>
            </div>
          ))}
        </div>
        <div className="lp-mid-cta">
          <CtaLink href={bookingHref} pixelId={brand.metaPixelId} lp={lp.slug} position="solution">
            {lp.hero.cta}
          </CtaLink>
        </div>
      </Section>

      {/* ⑤ サービス・料金 */}
      {lp.services && (
        <Section title={lp.services.title}>
          <div className="lp-services">
            {lp.services.items.map((s) => (
              <div className="lp-service" key={s.name}>
                <div>
                  <h3>{s.name}</h3>
                  <p>{s.desc}</p>
                </div>
                {s.price && <div className="lp-service-price">{s.price}</div>}
              </div>
            ))}
          </div>
          {lp.services.note && <p className="lp-small">{lp.services.note}</p>}
        </Section>
      )}

      {lp.plans && (
        <Section title={lp.plans.title}>
          <div className="lp-plans">
            {lp.plans.items.map((p) => (
              <div className={`lp-plan${p.recommended ? " lp-plan--rec" : ""}`} key={p.name}>
                {p.recommended && <div className="lp-plan-badge">おすすめ</div>}
                <h3>{p.name}</h3>
                <div className="lp-plan-price">
                  {p.price}
                  {p.period && <span>{p.period}</span>}
                </div>
                <ul>
                  {p.features.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {lp.plans.note && <p className="lp-small">{lp.plans.note}</p>}
        </Section>
      )}

      {/* ⑥ 流れ */}
      <Section title={lp.flow.title} tone="soft">
        <ol className="lp-flow">
          {lp.flow.steps.map((s, i) => (
            <li key={s.title}>
              <span className="lp-flow-num">STEP {i + 1}</span>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </li>
          ))}
        </ol>
      </Section>

      {/* ⑦ お客様の声（実在のもののみ） */}
      {lp.voices.length > 0 && (
        <Section title="お客様の声">
          <div className="lp-voices">
            {lp.voices.map((v) => (
              <blockquote key={v.name}>
                <p>{v.body}</p>
                <cite>— {v.name}</cite>
              </blockquote>
            ))}
          </div>
        </Section>
      )}

      {/* ⑧ 担当者 */}
      {lp.profile && (
        <Section title={lp.profile.title}>
          <div className="lp-profile">
            <div className="lp-profile-name">{lp.profile.name}</div>
            <p className="lp-body">{lp.profile.body}</p>
          </div>
        </Section>
      )}

      {/* ⑨ FAQ */}
      <Section title="よくあるご質問" tone="soft">
        <div className="lp-faq">
          {lp.faq.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </Section>

      {/* ⑩ 最後のひと押し */}
      <section className="lp-closing">
        <div className="lp-inner">
          <h2 className="lp-h2 lp-h2--light">
            <RichTitle text={lp.closing.title} />
          </h2>
          <p className="lp-body lp-body--light">{lp.closing.body}</p>
          <CtaLink href={bookingHref} pixelId={brand.metaPixelId} lp={lp.slug} position="closing" className="cta cta--big cta--light">
            {lp.closing.cta}
          </CtaLink>
          <p className="lp-note lp-note--light">
            お電話でも受け付けています：<a href={`tel:${brand.tel.replace(/[^0-9+]/g, "")}`}>{brand.tel}</a>
          </p>
        </div>
      </section>

      <footer className="lp-footer">
        <div className="lp-inner">
          <p>
            {brand.operator}｜{brand.address}
          </p>
          <p className="lp-footer-links">
            <Link href={`/privacy?brand=${brand.id}`}>プライバシーポリシー</Link>
            {lp.showTokushoho && <Link href="/legal/tokushoho">特定商取引法に基づく表記</Link>}
            <a href={brand.homepage}>公式サイト</a>
          </p>
          <p>© {COPYRIGHT_YEAR} {brand.operator}</p>
        </div>
      </footer>

      {/* スマホ固定CTA（Instagram・Facebookからの流入はほぼスマホ） */}
      <StickyBar>
        <CtaLink href={bookingHref} pixelId={brand.metaPixelId} lp={lp.slug} position="sticky" className="cta cta--sticky">
          {lp.hero.cta}
        </CtaLink>
      </StickyBar>
    </div>
  );
}
