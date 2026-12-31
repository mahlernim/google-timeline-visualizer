import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FLOW_STRINGS } from '../flow-i18n';
import { LOCALES, localeLandingPath, webPrivacyPolicyUrl } from '../language';
import { SHARE_STRINGS } from '../share-i18n';
import { ALL_GUIDE_PAGES, guidePathForLocale } from './guides';
import {
  APP_URL,
  FEEDBACK_FORM_URL,
  GITHUB_URL,
  LANDING_SEO,
  PLAY_STORE_URL,
  SITE_URL,
  injectRootLandingSeo,
  localeCanonicalUrl,
  renderHreflangTags,
  renderJsonLd,
  renderLocalizedLandingHtml,
  renderSitemapXml,
} from './landing-seo';

const rawRootHtml = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const rawAppHtml = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');

function extractJsonLd(html: string): { '@graph': Array<Record<string, unknown>> } {
  const match = /<script type="application\/ld\+json" id="seo-jsonld">([\s\S]*?)<\/script>/.exec(html);
  expect(match, 'JSON-LD script missing').not.toBeNull();
  return JSON.parse(match![1].replaceAll('<\\/', '</')) as { '@graph': Array<Record<string, unknown>> };
}

describe('landing SEO and 12-locale static generation', () => {
  it('uses the non-login Google Form feedback link in both landing and app HTML and keeps brand relative', () => {
    expect(rawRootHtml).toContain('<a href="./" class="brand">');
    expect(rawRootHtml).toContain(`href="${FEEDBACK_FORM_URL}"`);
    expect(rawAppHtml).toContain(`href="${FEEDBACK_FORM_URL}"`);
    expect(rawRootHtml).not.toContain('google-timeline-visualizer/discussions');
    expect(rawAppHtml).not.toContain('google-timeline-visualizer/discussions');
  });

  it('defines complete SEO copy for every supported locale', () => {
    for (const locale of LOCALES) {
      const seo = LANDING_SEO[locale];
      expect(seo.title.length, locale).toBeGreaterThan(20);
      expect(seo.description.length, locale).toBeGreaterThan(50);
      expect(seo.howToSteps, locale).toHaveLength(3);
      expect(seo.faq, locale).toHaveLength(7);
      for (const step of seo.howToSteps) {
        expect(step.title.length).toBeGreaterThan(0);
        expect(step.body.length).toBeGreaterThan(0);
      }
      for (const item of seo.faq) {
        expect(item.question.length).toBeGreaterThan(0);
        expect(item.answer.length).toBeGreaterThan(0);
      }
      expect(seo.originalHeading.length).toBeGreaterThan(0);
      expect(seo.originalBody.length).toBeGreaterThan(0);
    }
  });

  it('emits reciprocal hreflang tags for all 12 locales plus x-default', () => {
    const tags = renderHreflangTags();
    for (const locale of LOCALES) {
      expect(tags).toContain(`hreflang="${locale}" href="${localeCanonicalUrl(locale)}"`);
    }
    expect(tags).toContain(`hreflang="x-default" href="${SITE_URL}"`);
  });

  it('emits valid SoftwareApplication and FAQPage JSON-LD matching visible FAQ items', () => {
    const rootWithSeo = injectRootLandingSeo(rawRootHtml);
    for (const locale of LOCALES) {
      const jsonLdHtml = renderJsonLd(locale);
      const parsed = extractJsonLd(jsonLdHtml);
      expect(parsed['@graph']).toHaveLength(2);
      const appNode = parsed['@graph'].find((node) => node['@type'] === 'SoftwareApplication')!;
      const faqNode = parsed['@graph'].find((node) => node['@type'] === 'FAQPage')!;
      expect(appNode.name).toBe('Timeline Visualizer Original');
      expect(appNode.alternateName).toBe('Timeline Visualizer');
      expect(appNode.url).toBe(localeCanonicalUrl(locale));
      expect(appNode.inLanguage).toBe(locale);
      expect(appNode.isAccessibleForFree).toBe(true);
      expect(appNode.offers).toEqual({ '@type': 'Offer', price: '0', priceCurrency: 'USD' });
      expect(appNode.sameAs).toEqual([GITHUB_URL, PLAY_STORE_URL]);

      const mainEntity = faqNode.mainEntity as Array<{ name: string; acceptedAnswer: { text: string } }>;
      expect(mainEntity).toHaveLength(7);
      mainEntity.forEach((entry, idx) => {
        expect(entry.name).toBe(LANDING_SEO[locale].faq[idx].question);
        expect(entry.acceptedAnswer.text).toBe(LANDING_SEO[locale].faq[idx].answer);
      });
    }
    expect(extractJsonLd(rootWithSeo)['@graph']).toHaveLength(2);
  });

  it('renders localized static HTML with correct lang, canonical, relative assets, and copy', () => {
    const rootWithSeo = injectRootLandingSeo(rawRootHtml);
    for (const locale of LOCALES) {
      if (locale === 'en') continue;
      const html = renderLocalizedLandingHtml(rootWithSeo, locale);
      expect(html, locale).toContain(`<html lang="${locale}" data-static-locale="${locale}">`);
      expect(html, locale).toContain(`<link rel="canonical" href="${localeCanonicalUrl(locale)}">`);
      expect(html, locale).toContain(`<link rel="describedby" href="${SITE_URL}llms.txt">`);
      expect(html, locale).toContain(`<meta property="og:url" content="${localeCanonicalUrl(locale)}">`);
      expect(html, locale).toContain(`<meta property="og:locale" content="${LANDING_SEO[locale].ogLocale}">`);
      expect(html, locale).toContain(`data-locale="${locale}"`);
      expect(html, locale).toContain(`href="../manifest.webmanifest"`);
      expect(html, locale).toContain(`href="../icon.svg"`);
      expect(html, locale).toContain(`src="../icon.svg"`);
      expect(html, locale).toContain(`poster="../demo-mahlerlab.webp"`);
      expect(html, locale).not.toContain('href="./icon.svg"');
      expect(html, locale).not.toContain('poster="./demo-mahlerlab.webp"');
      expect(html, locale).toContain(`href="${FEEDBACK_FORM_URL}"`);
      expect(html, locale).toContain(`href="${webPrivacyPolicyUrl(locale)}"`);
      expect(html, locale).toContain(`<button id="share-app" type="button">${SHARE_STRINGS[locale].button}</button>`);
      expect(html, locale).toContain(`data-flow="heroEyebrow">${FLOW_STRINGS[locale].heroEyebrow.replaceAll('&', '&amp;')}`);
      expect(html, locale).toContain(`data-flow="heroTitle">${FLOW_STRINGS[locale].heroTitle.replaceAll('&', '&amp;')}`);
      expect(html, locale).toContain(`aria-label="${FLOW_STRINGS[locale].advertisement.replaceAll('&', '&amp;')}"`);
    }
  });

  it('links landing FAQs internally with root-relative paths and marks English fallbacks', () => {
    const rootWithSeo = injectRootLandingSeo(rawRootHtml);
    expect(rootWithSeo).toContain(`href="${guidePathForLocale('export-timeline', 'en')}">`);
    expect(rootWithSeo).toContain(`href="${guidePathForLocale('restore-timeline', 'en')}">`);
    const idHtml = renderLocalizedLandingHtml(rootWithSeo, 'id');
    expect(idHtml).toContain(`href="${guidePathForLocale('export-timeline', 'id')}">`);
    expect(idHtml).toContain(`href="${guidePathForLocale('restore-timeline', 'id')}">`);
    const jaHtml = renderLocalizedLandingHtml(rootWithSeo, 'ja');
    expect(jaHtml).toContain(`href="${guidePathForLocale('export-timeline', 'ja')}" hreflang="en">`);
    expect(jaHtml).toContain(`href="${guidePathForLocale('restore-timeline', 'ja')}">`);
    const frHtml = renderLocalizedLandingHtml(rootWithSeo, 'fr');
    expect(frHtml).toContain(`href="${guidePathForLocale('export-timeline', 'fr')}" hreflang="en">`);
    expect(frHtml).toContain(`href="${guidePathForLocale('restore-timeline', 'fr')}" hreflang="en">`);
  });

  it('generates a sitemap containing all 12 localized landing pages, /app/, and 9 guide pages', () => {
    const xml = renderSitemapXml();
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    for (const locale of LOCALES) {
      const expected = `${SITE_URL}${localeLandingPath(locale)}`;
      expect(xml).toContain(`<loc>${expected}</loc>`);
      expect(xml).toContain(`xhtml:link rel="alternate" hreflang="${locale}" href="${expected}"`);
    }
    expect(xml).toContain(`<loc>${APP_URL}</loc>`);
    for (const page of ALL_GUIDE_PAGES) {
      expect(xml).toContain(`<loc>${page.canonicalUrl}</loc>`);
    }
    expect(xml.match(/<loc>/g)).toHaveLength(22);
    expect(xml).toContain(`xhtml:link rel="alternate" hreflang="x-default" href="${SITE_URL}"`);
  });

  it('uses Original (Official) branding in title and hero while keeping social-card alt accurate', () => {
    expect(rawRootHtml).toContain('<title>Timeline Visualizer Original (Official) - Free Google Maps Video</title>');
    expect(rawRootHtml).toContain('data-flow="heroEyebrow"');
    expect(rawRootHtml).toContain('data-flow="heroTitle">Timeline Visualizer Original</h1>');
    expect(rawRootHtml).toContain('property="og:image:alt" content="The original Timeline Visualizer. Your places, in motion.');
    expect(rawAppHtml).toContain('property="og:image:alt" content="The original Timeline Visualizer. Your places, in motion.');
    expect(rawRootHtml).not.toMatch(/no file size limit|any size Timeline\.json/i);
  });

  it('ships an accurate LLM-ready llms.txt aligned with privacy policy and parser limits', () => {
    const llms = readFileSync(new URL('../../public/llms.txt', import.meta.url), 'utf8');
    expect(rawRootHtml).toContain(`<link rel="describedby" href="${SITE_URL}llms.txt">`);
    expect(rawAppHtml).toContain(`<link rel="describedby" href="${SITE_URL}llms.txt" />`);
    expect(llms).toContain('# Timeline Visualizer Original');
    expect(llms).toContain(SITE_URL);
    expect(llms).toContain(APP_URL);
    expect(llms).toContain(PLAY_STORE_URL);
    expect(llms).toContain(GITHUB_URL);
    expect(llms).toContain('December 2025');
    expect(llms).toContain('copycat');
    expect(llms).toContain('30 MB');
    expect(llms).toContain('100,000');
    expect(llms).toContain('16 MiB');
    expect(llms).toContain('rawSignals');
    expect(llms).toContain('Google Takeout');
    expect(llms).toContain('Google Analytics 4');
    expect(llms).toContain('Cloudflare Web Analytics');
    expect(llms).toContain('Google AdSense');
    expect(llms).toContain('Apple Maps');
    expect(llms).toContain('In-app browsers');
    expect(llms).not.toContain('The only network feature');
    expect(llms).not.toContain('raw Google Takeout');
    expect(llms).not.toContain('any size `Timeline.json`');
  });
});
