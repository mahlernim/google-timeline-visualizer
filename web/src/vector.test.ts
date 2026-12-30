import { describe, expect, it } from 'vitest';
import { authenticatedCartoUrl, buildProtomapsStyle, vectorCamera } from './vector/vector-map';
import { expandedViewport, reusableBackground, cropRectangle } from './vector/background-cache';

describe('vector projection and credential scope', () => {
  it('matches the existing normalized Mercator viewport with a 512px world at zoom zero', () => {
    const camera = vectorCamera({ minX: 0, maxX: 1, minY: 0, maxY: 1, zoom: 0 }, { width: 512, height: 512 });
    expect(camera).toEqual({ center: [0, 0], zoom: 0 });
  });
  it('preserves unwrapped longitude across the date line', () => {
    const camera = vectorCamera({ minX: .9, maxX: 1.1, minY: .4, maxY: .6, zoom: 2 }, {width:512,height:512});
    expect(camera.center).toEqual([180, 0]);
    expect(camera.zoom).toBeCloseTo(Math.log2(5));
  });
  it('authenticates every CARTO asset but never unrelated or insecure hosts', () => {
    expect(new URL(authenticatedCartoUrl('https://tiles.basemaps.cartocdn.com/fonts/test.pbf', 'test key')).searchParams.get('key')).toBe('test key');
    for (const url of ['https://example.com/style.json','https://basemaps.cartocdn.com.evil.test/a','http://basemaps.cartocdn.com/a']) {
      expect(authenticatedCartoUrl(url, 'test key')).toBe(url);
    }
  });
});

describe('vector background reuse boundaries', () => {
  const view = { minX: .9, maxX: 1.1, minY: .4, maxY: .6, zoom: 2 };
  const cached = expandedViewport(view);
  it('crops the exact original viewport from an oversized bitmap across the date line', () => {
    const crop = cropRectangle(cached, view, {width:720,height:720});
    expect(crop.x).toBeCloseTo(120); expect(crop.y).toBeCloseTo(120);
    expect(crop.width).toBeCloseTo(480); expect(crop.height).toBeCloseTo(480);
    expect(reusableBackground(cached, view)).toBe(true);
    expect(reusableBackground(cached, {...view,minX:.94,maxX:1.14})).toBe(true);
  });
  it('refreshes before uncovering an edge or magnifying labels beyond the tolerance', () => {
    expect(reusableBackground(cached, {...view,minX:1,maxX:1.2})).toBe(false);
    expect(reusableBackground(cached, {...view,minX:.91,maxX:1.09})).toBe(false);
    expect(reusableBackground(cached, {...view,minX:.89,maxX:1.11})).toBe(false);
  });
});

describe('Protomaps Positron-like style', () => {
  it('omits highway shields and one-way arrows, uses bright land/minor roads, and formats single-line labels', () => {
    const style = buildProtomapsStyle();
    const layerIds = new Set(style.layers.map((layer) => layer.id));

    expect(layerIds.has('roads_shields')).toBe(false);
    expect(layerIds.has('roads_oneway')).toBe(false);
    expect(layerIds.has('water_label_ocean')).toBe(false);

    const background = style.layers.find((layer) => layer.id === 'background');
    const earth = style.layers.find((layer) => layer.id === 'earth');
    expect((background as { paint?: Record<string, unknown> })?.paint?.['background-color']).toBe('#fafaf8');
    expect((earth as { paint?: Record<string, unknown> })?.paint?.['fill-color']).toBe('#fafaf8');

    const locality = style.layers.find((layer) => layer.id === 'places_locality');
    expect((locality as { layout?: Record<string, unknown> })?.layout?.['text-field']).toEqual([
      'coalesce',
      ['get', 'name:en'],
      ['get', 'name'],
    ]);

    const region = style.layers.find((layer) => layer.id === 'places_region');
    expect((region as { layout?: Record<string, unknown> })?.layout?.['text-field']).toEqual([
      'step',
      ['zoom'],
      ['coalesce', ['get', 'ref:en'], ['get', 'ref']],
      6,
      ['coalesce', ['get', 'name:en'], ['get', 'name']],
    ]);

    const address = style.layers.find((layer) => layer.id === 'address_label');
    expect((address as { layout?: Record<string, unknown> })?.layout?.['text-field']).toEqual([
      'get',
      'addr_housenumber',
    ]);

    for (const layer of style.layers) {
      if (layer.type !== 'symbol') continue;
      const textField = (layer as { layout?: Record<string, unknown> }).layout?.['text-field'];
      if (textField) {
        expect(JSON.stringify(textField)).not.toContain('\\n');
      }
    }
  });
});
