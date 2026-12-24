import { JSONParser, TokenType } from '@streamparser/json';
import { filterLocationOutliers } from './outlier';
import {
  parseTimelineSegment, reconcileTimelineSegments, parseRawSignalsJson,
  pointDateKey, TimelineParseError,
} from './timeline';
import type { ParsedTimelineSegment, TimeInterval } from './timeline';
import { RawSignalStream, RawRuns } from './raw-stream';
import type { GeoPoint } from './types';
import { ImportError, MAX_SELECTED_POINTS } from './import-types';
import type { TimelineScan, RangeRequest, ImportResult, TimelineIndex } from './import-types';
import { TimelineIndexBuilder } from './import-index';

const CHUNK_BYTES = 64 * 1024;
// Bounds unusually large single records and strings as well as the selected route.
const MAX_RECORD_BYTES = 16 * 1024 * 1024;
type RecordKind = 'semantic' | 'raw';

async function readChunk(file: Blob, position: number, signal?: AbortSignal): Promise<Uint8Array> {
  signal?.throwIfAborted();
  let buffer: ArrayBuffer;
  try {
    buffer = await file.slice(position, position + CHUNK_BYTES).arrayBuffer();
  } catch (error) {
    signal?.throwIfAborted();
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ImportError('file-unreadable');
  }
  signal?.throwIfAborted();
  return new Uint8Array(buffer);
}

async function records(
  file: Blob,
  receive: (kind: RecordKind, value: unknown, span: { start: number; end: number; group: number }) => void,
  signal?: AbortSignal,
  progress?: (fraction: number) => void,
): Promise<void> {
  let parser: JSONParser | undefined;
  let rootArray = false;
  let depth = 0;
  let rootKey = '';
  let rootExpectsKey = false;
  let offset = 0;
  let lastRecordOffset = 0;
  let supported = false;
  let legacy = false;
  let recordStart = 0;
  let group = 0;
  let parserBase = 0;
  try {
    for (let position = 0; position < file.size; position += CHUNK_BYTES) {
      let chunk = await readChunk(file, position, signal);
      let chunkStart = position;
      if (position === 0 && chunk.length >= 3
        && chunk[0] === 0xef && chunk[1] === 0xbb && chunk[2] === 0xbf) {
        chunk = chunk.subarray(3);
        chunkStart = 3;
      }
      if (!parser) {
        const first = chunk.find((byte) => ![9, 10, 13, 32].includes(byte));
        if (first === undefined) { progress?.(Math.min(1, (chunkStart + chunk.length) / file.size)); continue; }
        rootArray = first === 91;
        if (!rootArray && first !== 123) throw new ImportError('unsupported-format');
        supported = rootArray;
        parserBase = chunkStart;
        lastRecordOffset = chunkStart;
        parser = new JSONParser({
          paths: rootArray ? ['$.*'] : ['$.semanticSegments.*', '$.rawSignals.*'],
          keepStack: false,
          stringBufferSize: 64 * 1024,
        });
        parser.onToken = ({ token, value, offset: at }) => {
          offset = parserBase + at;
          if (token === TokenType.LEFT_BRACE && depth === (rootArray ? 1 : 2)) recordStart = offset;
          if (!rootArray && depth === 1) {
            if (token === TokenType.STRING && rootExpectsKey) { rootKey = String(value); rootExpectsKey = false; }
            if (token === TokenType.COMMA) rootExpectsKey = true;
            if (token === TokenType.COLON && ['locations', 'timelineObjects'].includes(rootKey)) {
              legacy = true;
            }
            if (token === TokenType.LEFT_BRACKET && ['semanticSegments', 'rawSignals'].includes(rootKey)) { supported = true; group += 1; }
          }
          if (token === TokenType.LEFT_BRACE || token === TokenType.LEFT_BRACKET) {
            depth += 1;
            if (depth === 1 && !rootArray) rootExpectsKey = true;
          }
          if (token === TokenType.RIGHT_BRACE || token === TokenType.RIGHT_BRACKET) depth -= 1;
        };
        parser.onValue = ({ value, stack }) => {
          lastRecordOffset = offset;
          const kind = rootArray || stack.at(-1)?.key === 'semanticSegments' ? 'semantic' : 'raw';
          receive(kind, value, { start: recordStart, end: offset + 1, group });
        };
      }
      if (position - lastRecordOffset > MAX_RECORD_BYTES) throw new ImportError('rangeTooLarge');
      parser.write(chunk);
      progress?.(Math.min(1, (chunkStart + chunk.length) / file.size));
    }
    signal?.throwIfAborted();
    if (!parser) throw new ImportError('empty-file');
    if (!parser.isEnded) {
      try {
        parser.end();
      } catch (error) {
        if (error instanceof ImportError || error instanceof TimelineParseError
          || (error instanceof DOMException && error.name === 'AbortError')) throw error;
        if (legacy && !supported) throw new ImportError('legacy-format');
        throw new ImportError('truncated-json');
      }
    }
    if (!supported) throw new ImportError(legacy ? 'legacy-format' : 'unsupported-format');
  } catch (error) {
    if (error instanceof ImportError || error instanceof TimelineParseError
      || (error instanceof DOMException && error.name === 'AbortError')) throw error;
    throw new ImportError('malformed-json');
  }
}

export async function scanTimeline(
  file: Blob, signal?: AbortSignal, progress?: (fraction: number) => void,
): Promise<TimelineScan> {
  const dates = { first: '', last: '' };
  const months = new Set<string>();
  const rawMonths = new Set<string>();
  const rawDates = { first: '', last: '' };
  let hasSemantic = false;
  let hasRaw = false;
  let timezoneMissing = false;
  const index = new TimelineIndexBuilder();
  const direction = new Direction();
  let preserveRecordedOrder = false;
  await records(file, (kind, record, span) => {
    const segment = kind === 'semantic' ? parseTimelineSegment(record) : null;
    const points = kind === 'semantic'
      ? segment?.points ?? []
      : parseRawSignalsJson({ rawSignals: [record] });
    if (kind === 'semantic' && points.length) hasSemantic = true;
    if (kind === 'raw' && points.length) hasRaw = true;
    let firstDate = '';
    let lastDate = '';
    for (const point of points) {
      const date = pointDateKey(point);
      if (!firstDate || date < firstDate) firstDate = date;
      if (date > lastDate) lastDate = date;
      const target = kind === 'semantic' ? dates : rawDates;
      if (!target.first || date < target.first) target.first = date;
      if (date > target.last) target.last = date;
      (kind === 'semantic' ? months : rawMonths).add(date.slice(0, 7));
      timezoneMissing ||= point.timeZoneMissing === true;
      if (kind === 'semantic') preserveRecordedOrder ||= point.timeZoneMissing === true;
    }
    if (segment) {
      direction.add(segment.anchor);
      index.add({ ...span, firstDate, lastDate,
        intervalStart: segment.interval?.start ?? Infinity,
        intervalEnd: segment.interval?.end ?? -Infinity });
    }
  }, signal, progress);
  if (!dates.first && !rawDates.first) throw new ImportError('no-usable-locations');
  const blocks = index.finish();
  return { months: [...(hasSemantic ? months : rawMonths)].sort(), firstDate: dates.first || rawDates.first, lastDate: dates.last || rawDates.last, rawMonths: [...rawMonths].sort(), rawFirstDate: rawDates.first, rawLastDate: rawDates.last, hasSemantic, hasRaw, timezoneMissing,
    index: blocks ? { fileSize: file.size, blocks, reversed: direction.reversed(), preserveRecordedOrder } : undefined };
}

function adjacentDate(value: string, days: number): string {
  const date = new Date(value + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Carries the full-file ordering signal without retaining full-file coordinates. */
class Direction {
  private first: number | undefined;
  private last: number | undefined;
  private ascending = 0;
  private descending = 0;
  add(anchor: Date | null): void {
    if (!anchor) return;
    const next = anchor.getTime();
    if (this.first === undefined) this.first = next;
    if (this.last !== undefined && Math.abs(next - this.last) >= 36 * 3600_000) {
      if (next > this.last) this.ascending += 1; else this.descending += 1;
    }
    this.last = next;
  }
  reversed(): boolean {
    const delta = (this.last ?? 0) - (this.first ?? 0);
    return this.descending + (delta <= -36 * 3600_000 ? 2 : 0)
      > this.ascending + (delta >= 36 * 3600_000 ? 2 : 0);
  }
}

export async function extractTimeline(
  file: Blob, range: RangeRequest, signal?: AbortSignal, progress?: (fraction: number) => void,
  index?: TimelineIndex,
): Promise<ImportResult> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(range.start) || !/^\d{4}-\d{2}-\d{2}$/.test(range.end) || range.start > range.end) {
    throw new ImportError('invalidDates');
  }
  if (range.raw) return extractRaw(file, range, signal, progress);
  const startContext = adjacentDate(range.start, -1);
  const endContext = adjacentDate(range.end, 1);
  const inRange = (point: GeoPoint): boolean => {
    const date = pointDateKey(point);
    return date >= range.start && date <= range.end;
  };
  const inContext = (point: GeoPoint): boolean => {
    const date = pointDateKey(point);
    return date >= startContext && date <= endContext;
  };
  const segments: ParsedTimelineSegment[] = [];
  const intervals: TimeInterval[] = [];
  const direction = new Direction();
  let preserveRecordedOrder = false;
  const contextStartMillis = Date.parse(startContext + 'T00:00:00Z') - 86400_000;
  const contextEndMillis = Date.parse(endContext + 'T23:59:59Z') + 86400_000;
  let retained = 0;
  let selected = 0;
  const retain = (points: GeoPoint[]): void => {
    retained += points.length;
    selected += points.filter(inRange).length;
    if (selected > MAX_SELECTED_POINTS || retained > MAX_SELECTED_POINTS * 2) throw new ImportError('rangeTooLarge');
  };
  const receive = (kind: RecordKind, record: unknown): void => {
    if (kind !== 'semantic') return;
    const segment = parseTimelineSegment(record);
    if (!segment) return;
    direction.add(segment.anchor);
    preserveRecordedOrder ||= segment.points.some((point) => point.timeZoneMissing === true);
    // Coverage must also include visits whose endpoints lie outside the selected dates.
    if (segment.interval && segment.interval.end >= contextStartMillis
      && segment.interval.start <= contextEndMillis) {
      intervals.push(segment.interval);
      if (intervals.length > MAX_SELECTED_POINTS) throw new ImportError('rangeTooLarge');
    }
    segment.points = segment.points.filter(inContext);
    if (segment.points.length) { retain(segment.points); segments.push(segment); }
  };
  if (index && index.fileSize === file.size) {
    const blocks = index.blocks.filter((block) =>
      (block.lastDate >= startContext && block.firstDate <= endContext)
      || (block.intervalEnd >= contextStartMillis && block.intervalStart <= contextEndMillis));
    const bytes = blocks.reduce((sum, block) => sum + block.end - block.start, 0);
    let completed = 0;
    for (const block of blocks) {
      signal?.throwIfAborted();
      const length = block.end - block.start;
      // Blob slices reference the original bytes. Only selected blocks are decoded.
      await records(new Blob(['[', file.slice(block.start, block.end), ']']), receive, signal,
        (fraction) => progress?.((completed + fraction * length) / bytes));
      completed += length;
    }
    progress?.(1);
  } else await records(file, receive, signal, progress);
  signal?.throwIfAborted();
  if (!segments.length) return { points: [], rejected: 0 };
  let normalized: GeoPoint[];
  try { normalized = reconcileTimelineSegments(segments, intervals,
    index?.fileSize === file.size ? index.reversed : direction.reversed(),
    index?.fileSize === file.size ? index.preserveRecordedOrder : preserveRecordedOrder); }
  catch (error) {
    if (error instanceof TimelineParseError && error.reason === 'no-usable-locations') return { points: [], rejected: 0 };
    throw error;
  }
  const filtered = filterLocationOutliers(normalized, range.filter).points.filter(inRange);
  return { points: filtered, rejected: normalized.filter(inRange).length - filtered.length };
}

async function extractRaw(file: Blob, range: RangeRequest, signal?: AbortSignal, progress?: (fraction: number) => void): Promise<ImportResult> {
  let points: GeoPoint[] = [];
  let selected = 0;
  let previousTime = -Infinity;
  let uniqueSelected = 0;
  let ordered = true;
  const inRange = (point: GeoPoint) => { const date = pointDateKey(point); return date >= range.start && date <= range.end; };
  const emit = (point: GeoPoint): void => { if (inRange(point)) points.push(point); };
  const unique = (point: GeoPoint): void => { if (inRange(point)) uniqueSelected += 1; };
  let processor = new RawSignalStream(range.accuracy, emit, unique);
  // Carry spike and stabilization state from the complete ordered stream, not just one
  // neighboring day. Stationary clusters can otherwise shift their anchors indefinitely.
  await records(file, (kind, value) => {
    if (kind !== 'raw') return;
    for (const point of parseRawSignalsJson({ rawSignals: [value] })) {
      if (inRange(point) && ++selected > MAX_SELECTED_POINTS) throw new ImportError('rangeTooLarge');
      if (point.instant.getTime() < previousTime) ordered = false;
      previousTime = point.instant.getTime();
      if (ordered) processor.push(point);
    }
  }, signal, (fraction) => progress?.(fraction / 2));
  if (!ordered) {
    points = [];
    uniqueSelected = 0;
    processor = new RawSignalStream(range.accuracy, emit, unique);
    const runs = new RawRuns();
    await records(file, (kind, value) => {
      if (kind !== 'raw') return;
      for (const point of parseRawSignalsJson({ rawSignals: [value] })) runs.push(point);
    }, signal, (fraction) => progress?.(0.5 + fraction * 0.45));
    await runs.merge(processor, signal);
  }
  signal?.throwIfAborted();
  progress?.(1);
  processor.finish();
  return { points, rejected: Math.max(0, uniqueSelected - points.length) };
}
