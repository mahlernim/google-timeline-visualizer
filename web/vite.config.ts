import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';

import { LOCALES, localeLandingPath } from './src/language.ts';
import { ALL_GUIDE_PAGES, GUIDE_DIAGRAM_FILES, renderGuideHtml } from './src/seo/guides.ts';
import { injectRootLandingSeo, renderLocalizedLandingHtml, renderSitemapXml } from './src/seo/landing-seo.ts';
import { renderServiceWorker, SERVICE_WORKER_CACHE_PREFIX } from './src/service-worker-build.ts';

interface PublicAsset {
  readonly path: string;
  readonly source: Buffer;
}

function collectPublicAssets(directory: string, root = directory): PublicAsset[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = join(directory, entry.name);
    if (entry.isDirectory()) return collectPublicAssets(absolute, root);
    if (!entry.isFile() || entry.name === '.nojekyll' || entry.name === 'service-worker.js') return [];
    return [{
      path: relative(root, absolute).split(sep).join('/'),
      source: readFileSync(absolute),
    }];
  });
}

function staticSeoPages(): Plugin {
  const basePath = '/google-timeline-visualizer/';
  const slugToLocale = new Map(
    LOCALES.filter((locale) => locale !== 'en').map((locale) => [locale.toLowerCase(), locale] as const),
  );
  const guideByPath = new Map<string, (typeof ALL_GUIDE_PAGES)[number]>(
    ALL_GUIDE_PAGES.map((page) => [`${basePath}${page.relPath}`, page]),
  );
  const guideNoSlash = new Map<string, string>(
    ALL_GUIDE_PAGES.map((page) => [`${basePath}${page.relPath.slice(0, -1)}`, `${basePath}${page.relPath}`]),
  );
  const diagramByPath = new Map(
    GUIDE_DIAGRAM_FILES.map((diagram) => [diagram.publicUrl, diagram] as const),
  );
  return {
    name: 'static-seo-pages',
    enforce: 'post',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if ((req.method !== 'GET' && req.method !== 'HEAD') || !req.url) {
          next();
          return;
        }
        const pathname = req.url.split('?')[0];
        if (pathname === `${basePath}sitemap.xml`) {
          const xml = renderSitemapXml();
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/xml; charset=utf-8');
          res.end(req.method === 'HEAD' ? undefined : xml);
          return;
        }
        const diagram = diagramByPath.get(pathname);
        if (diagram) {
          const svg = readFileSync(resolve(import.meta.dirname, diagram.sourceRelPath));
          res.statusCode = 200;
          res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
          res.end(req.method === 'HEAD' ? undefined : svg);
          return;
        }
        const redirectTarget = guideNoSlash.get(pathname);
        if (redirectTarget) {
          res.statusCode = 302;
          res.setHeader('Location', redirectTarget);
          res.end();
          return;
        }
        const guidePage = guideByPath.get(pathname) ?? guideByPath.get(pathname.replace(/index\.html$/, ''));
        if (guidePage) {
          const html = renderGuideHtml(guidePage.slug, guidePage.locale);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(req.method === 'HEAD' ? undefined : html);
          return;
        }
        const match = /^\/google-timeline-visualizer\/([^/]+)(\/(?:index\.html)?)?$/.exec(pathname);
        const matchedLocale = match ? slugToLocale.get(match[1]) : undefined;
        if (!matchedLocale) {
          next();
          return;
        }
        if (!match?.[2]) {
          res.statusCode = 302;
          res.setHeader('Location', `${basePath}${match![1]}/`);
          res.end();
          return;
        }
        try {
          const rawHtml = readFileSync(resolve(import.meta.dirname, 'index.html'), 'utf8');
          const transformed = await server.transformIndexHtml(`${basePath}index.html`, rawHtml);
          const localized = renderLocalizedLandingHtml(transformed, matchedLocale);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(req.method === 'HEAD' ? undefined : localized);
        } catch (error) {
          next(error);
        }
      });
    },
    transformIndexHtml(html, ctx) {
      const normalized = (ctx.filename ?? ctx.path ?? '').replaceAll('\\', '/');
      if (normalized.endsWith('/app/index.html')) return html;
      return injectRootLandingSeo(html);
    },
    generateBundle(_options, bundle) {
      const rootAsset = bundle['index.html'];
      if (!rootAsset || rootAsset.type !== 'asset') {
        throw new Error('Missing built root index.html asset for localized SEO generation.');
      }
      const rootHtml = typeof rootAsset.source === 'string'
        ? rootAsset.source
        : Buffer.from(rootAsset.source).toString('utf8');
      for (const locale of LOCALES) {
        if (locale === 'en') continue;
        this.emitFile({
          type: 'asset',
          fileName: `${localeLandingPath(locale)}index.html`,
          source: renderLocalizedLandingHtml(rootHtml, locale),
        });
      }
      for (const page of ALL_GUIDE_PAGES) {
        this.emitFile({
          type: 'asset',
          fileName: `${page.relPath}index.html`,
          source: renderGuideHtml(page.slug, page.locale),
        });
      }
      for (const diagram of GUIDE_DIAGRAM_FILES) {
        this.emitFile({
          type: 'asset',
          fileName: diagram.outputPath,
          source: readFileSync(resolve(import.meta.dirname, diagram.sourceRelPath)),
        });
      }
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: renderSitemapXml(),
      });
    },
  };
}

function generatedServiceWorker(): Plugin {
  const publicDirectory = resolve(import.meta.dirname, 'public');
  const publicAssets = statSync(publicDirectory).isDirectory() ? collectPublicAssets(publicDirectory) : [];
  return {
    name: 'generated-service-worker',
    generateBundle(_options, bundle) {
      const digest = createHash('sha256');
      const urls = new Set(['./', './manifest.webmanifest', './icon.svg', './demo-mahlerlab.webp']);
      const visit = (name: string): void => {
        const output = bundle[name];
        if (!output || urls.has('./' + name)) return;
        urls.add('./' + name);
        if (output.type === 'chunk') {
          for (const dependency of output.imports) visit(dependency);
          const metadata = (output as typeof output & { viteMetadata?: { importedCss: Set<string> } }).viteMetadata;
          for (const css of metadata?.importedCss ?? []) urls.add('./' + css);
        }
      };
      for (const [name, output] of Object.entries(bundle)) {
        if (output.type === 'chunk' && output.isEntry && output.name === 'landing') visit(name);
      }
      for (const asset of publicAssets) {
        digest.update(asset.path);
        digest.update(asset.source);
      }
      for (const [fileName, output] of Object.entries(bundle).sort(([left], [right]) => left.localeCompare(right))) {
        digest.update(fileName);
        digest.update(output.type === 'asset' ? output.source : output.code);
      }
      const cacheName = `${SERVICE_WORKER_CACHE_PREFIX}${digest.digest('hex').slice(0, 16)}`;
      this.emitFile({
        type: 'asset',
        fileName: 'service-worker.js',
        source: renderServiceWorker(cacheName, [...urls]),
      });
    },
  };
}

export default defineConfig({
  base: '/google-timeline-visualizer/',
  define: {
    'import.meta.env.VITE_SW_VERSION': JSON.stringify(process.env.GITHUB_RUN_ID
      ? `${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT ?? '1'}` : 'development'),
  },
  plugins: [staticSeoPages(), generatedServiceWorker(), {
    name: 'stable-apk-link',
    transformIndexHtml(html) {
      const url = process.env.VITE_STABLE_APK_URL || 'https://github.com/mahlernim/google-timeline-visualizer/releases/latest';
      if (!/^https:\/\/github\.com\/mahlernim\/google-timeline-visualizer\/releases\//.test(url)) throw new Error('Invalid APK release URL');
      return html.replaceAll('__APK_URL__', url.replaceAll('&', '&amp;').replaceAll('"', '&quot;'));
    },
  }],
  build: {
    target: 'safari16.4',
    manifest: true,
    rollupOptions: { input: { landing: resolve(import.meta.dirname, 'index.html'), app: resolve(import.meta.dirname, 'app/index.html') } },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
