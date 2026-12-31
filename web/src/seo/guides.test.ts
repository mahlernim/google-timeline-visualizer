import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALL_GUIDE_PAGES,
  EXPORT_GUIDE_LOCALES,
  FEEDBACK_FORM_URL,
  GUIDE_DIAGRAM_FILES,
  RESTORE_GUIDE_LOCALES,
  SITE_BASE_PATH,
  SITE_URL,
  SOCIAL_CARD_URL,
  guideLocalesForSlug,
  guidePathForLocale,
  guideRelPath,
  guideUrlForLocale,
  renderGuideHtml,
  renderGuideSitemapEntries,
} from './guides';

function parseGraph(html: string): Array<Record<string, unknown>> {
  const match = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html);
  expect(match, 'missing JSON-LD').not.toBeNull();
  const data = JSON.parse(match![1].replaceAll('<\\/', '</')) as { '@graph': Array<Record<string, unknown>> };
  return data['@graph'];
}

describe('static SEO guide pages', () => {
  it('defines 5 restore guide locales and 4 export guide locales', () => {
    expect(RESTORE_GUIDE_LOCALES).toEqual(['en', 'id', 'ms', 'ko', 'ja']);
    expect(EXPORT_GUIDE_LOCALES).toEqual(['en', 'id', 'ms', 'ko']);
    expect(ALL_GUIDE_PAGES).toHaveLength(9);
  });

  it('has all 5 localized SVG diagram sources in docs/images', () => {
    expect(GUIDE_DIAGRAM_FILES).toHaveLength(5);
    for (const diagram of GUIDE_DIAGRAM_FILES) {
      const fullPath = resolve(import.meta.dirname, '../../', diagram.sourceRelPath);
      expect(statSync(fullPath).isFile(), fullPath).toBe(true);
    }
  });

  it('renders valid metadata, hreflang, JSON-LD, CTAs, and diagrams for all 9 pages', () => {
    for (const page of ALL_GUIDE_PAGES) {
      const html = renderGuideHtml(page.slug, page.locale);
      expect(html, page.relPath).toContain(`<html lang="${page.locale}">`);
      expect(html, page.relPath).toContain(`<link rel="canonical" href="${page.canonicalUrl}">`);
      expect(html, page.relPath).toContain(`<link rel="describedby" href="${SITE_URL}llms.txt">`);
      expect(html, page.relPath).toContain(`href="${FEEDBACK_FORM_URL}"`);
      expect(html, page.relPath).toContain(`href="${SITE_BASE_PATH}app/#lang=${page.locale}"`);
      expect(html, page.relPath).toContain('G-TWMTXZ388P');
      expect(html, page.relPath).not.toContain('google-timeline-visualizer/discussions');

      for (const alt of guideLocalesForSlug(page.slug)) {
        expect(html, page.relPath).toContain(`hreflang="${alt}" href="${SITE_URL}${guideRelPath(page.slug, alt)}"`);
      }
      expect(html, page.relPath).toContain(`hreflang="x-default" href="${SITE_URL}${guideRelPath(page.slug, 'en')}"`);

      const graph = parseGraph(html);
      const types = graph.map((node) => node['@type']).sort();
      expect(types, page.relPath).toEqual(['Article', 'BreadcrumbList', 'FAQPage']);

      const articleNode = graph.find((node) => node['@type'] === 'Article')!;
      expect(articleNode.image, page.relPath).toBe(SOCIAL_CARD_URL);

      const breadcrumbNode = graph.find((node) => node['@type'] === 'BreadcrumbList')!;
      const crumbs = breadcrumbNode.itemListElement as Array<{ name: string }>;
      expect(html, page.relPath).toContain(`<span>${crumbs[1].name.replaceAll('&', '&amp;')}</span>`);

      const siblingSlug = page.slug === 'restore-timeline' ? 'export-timeline' : 'restore-timeline';
      const siblingPath = guidePathForLocale(siblingSlug, page.locale);
      expect(html, page.relPath).toContain(`href="${siblingPath}"`);
      expect(html, page.relPath).not.toContain(`href="${SITE_URL}${siblingPath.slice(SITE_BASE_PATH.length)}"`);

      const faqNode = graph.find((node) => node['@type'] === 'FAQPage')!;
      const entities = faqNode.mainEntity as Array<{ name: string; acceptedAnswer: { text: string } }>;
      expect(entities.length, page.relPath).toBeGreaterThanOrEqual(3);
      for (const item of entities) {
        expect(html, page.relPath).toContain(`<summary>${item.name.replaceAll('&', '&amp;')}</summary>`);
      }

      if (page.slug === 'restore-timeline') {
        expect(html, page.relPath).toContain(`src="${SITE_BASE_PATH}guides/images/restore-timeline-${page.locale}.svg"`);
        expect(html, page.relPath).toContain('width="960" height="300"');
      }
    }

    const jaRestore = renderGuideHtml('restore-timeline', 'ja');
    expect(jaRestore).toContain(`href="${guidePathForLocale('export-timeline', 'ja')}" hreflang="en"`);
    const koExport = renderGuideHtml('export-timeline', 'ko');
    expect(koExport).toContain(':lang(ko){word-break:keep-all;overflow-wrap:break-word}');
  });

  it('falls back to English guide URL when a locale lacks a translated guide', () => {
    expect(guideUrlForLocale('restore-timeline', 'id')).toBe(`${SITE_URL}id/guides/restore-timeline/`);
    expect(guideUrlForLocale('restore-timeline', 'fr')).toBe(`${SITE_URL}guides/restore-timeline/`);
    expect(guideUrlForLocale('export-timeline', 'ko')).toBe(`${SITE_URL}ko/guides/export-timeline/`);
    expect(guideUrlForLocale('export-timeline', 'ja')).toBe(`${SITE_URL}guides/export-timeline/`);
  });

  it('emits sitemap entries for all 9 guide URLs', () => {
    const entries = renderGuideSitemapEntries();
    for (const page of ALL_GUIDE_PAGES) {
      expect(entries).toContain(`<loc>${page.canonicalUrl}</loc>`);
    }
  });
});
