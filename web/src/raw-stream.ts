import { isShortImpossibleRawSpike, rawSignalsOverlap } from './timeline';
import type { RawSignalPoint } from './timeline';
import { ImportError, MAX_SELECTED_POINTS } from './import-types';

/** Canonical raw processing in timestamp order, retaining only pending boundary state. */
export class RawSignalStream {
  private group = new Map<string, RawSignalPoint>();
  private time = -Infinity;
  private before: RawSignalPoint | null = null;
  private pending: RawSignalPoint | null = null;
  private stable: RawSignalPoint | null = null;
  constructor(private accuracy: number | null, private emit: (point: RawSignalPoint) => void,
    private unique: (point: RawSignalPoint) => void = () => undefined) {}
  push(point: RawSignalPoint): void {
    const time = point.instant.getTime();
    if (time !== this.time) { this.flushGroup(); this.time = time; }
    const key = point.latitude + ':' + point.longitude;
    const previous = this.group.get(key);
    if (!previous || point.accuracyMeters < previous.accuracyMeters) this.group.set(key, point);
    if (this.group.size > MAX_SELECTED_POINTS) throw new ImportError('rangeTooLarge');
  }
  private flushGroup(): void {
    for (const point of this.group.values()) {
      this.unique(point);
      if (this.accuracy !== null && point.accuracyMeters > this.accuracy) continue;
      if (!this.before) { this.before = point; this.stabilize(point); }
      else {
        if (this.pending && !isShortImpossibleRawSpike(this.before, this.pending, point)) {
          this.before = this.pending;
          this.stabilize(this.pending);
        }
        this.pending = point;
      }
    }
    this.group.clear();
  }
  private stabilize(point: RawSignalPoint): void {
    if (!this.stable) { this.stable = point; return; }
    if (rawSignalsOverlap(this.stable, point)) {
      if (point.accuracyMeters < this.stable.accuracyMeters) this.stable = point;
    } else { this.emit(this.stable); this.stable = point; }
  }
  finish(): void {
    this.flushGroup();
    if (this.pending) this.stabilize(this.pending);
    if (this.stable) this.emit(this.stable);
    this.before = this.pending = this.stable = null;
  }
}

// Keep only one sorted batch of objects and one small read window per run.
// Blobs belong to this import worker. No object URLs, database or durable files.
const RUN_SIZE = 10_000;
const FIELDS = 5;
const PAGE_BYTES = 256 * FIELDS * Float64Array.BYTES_PER_ELEMENT;

class RunCursor {
  private page: Float64Array = new Float64Array();
  private offset = 0;
  private index = 0;
  constructor(private data: Blob, private order: number) {}

  async refill(): Promise<boolean> {
    if (this.offset >= this.data.size) return false;
    const bytes = await this.data.slice(this.offset, this.offset + PAGE_BYTES).arrayBuffer();
    this.page = new Float64Array(bytes);
    this.offset += bytes.byteLength;
    this.index = 0;
    return true;
  }

  earlierThan(other: RunCursor): boolean {
    const delta = this.page[this.index] - other.page[other.index];
    return delta === 0 ? this.order < other.order : delta < 0;
  }

  consume(processor: RawSignalStream): boolean {
    const i = this.index;
    const date = this.page[i + 4];
    const digits = date < 0 ? undefined : String(date).padStart(8, '0');
    processor.push({
      instant: new Date(this.page[i]), latitude: this.page[i + 1], longitude: this.page[i + 2],
      accuracyMeters: this.page[i + 3], timeZoneMissing: date !== -1,
      recordedDate: digits && digits.slice(0, 4) + '-' + digits.slice(4, 6) + '-' + digits.slice(6),
    });
    this.index += FIELDS;
    return this.index < this.page.length;
  }
}

function siftDown(heap: RunCursor[], root: number): void {
  while (root * 2 + 1 < heap.length) {
    let child = root * 2 + 1;
    if (child + 1 < heap.length && heap[child + 1].earlierThan(heap[child])) child++;
    if (!heap[child].earlierThan(heap[root])) break;
    [heap[root], heap[child]] = [heap[child], heap[root]];
    root = child;
  }
}

/** Stable k-way merge. Source batch order breaks timestamp ties across runs. */
export class RawRuns {
  private pending: RawSignalPoint[] = [];
  private runs: RunCursor[] = [];

  push(point: RawSignalPoint): void {
    this.pending.push(point);
    if (this.pending.length === RUN_SIZE) this.flush();
  }

  private flush(): void {
    if (!this.pending.length) return;
    this.pending.sort((a, b) => a.instant.getTime() - b.instant.getTime());
    const values = new Float64Array(this.pending.length * FIELDS);
    let i = 0;
    for (const point of this.pending) {
      values[i++] = point.instant.getTime();
      values[i++] = point.latitude;
      values[i++] = point.longitude;
      values[i++] = point.accuracyMeters;
      values[i++] = point.recordedDate ? Number(point.recordedDate.replaceAll('-', ''))
        : point.timeZoneMissing ? -2 : -1;
    }
    this.runs.push(new RunCursor(new Blob([values]), this.runs.length));
    this.pending = [];
  }

  async merge(processor: RawSignalStream, signal?: AbortSignal): Promise<void> {
    this.flush();
    const heap = this.runs;
    for (const run of heap) {
      signal?.throwIfAborted();
      await run.refill();
    }
    for (let i = (heap.length >> 1) - 1; i >= 0; i--) siftDown(heap, i);
    while (heap.length) {
      signal?.throwIfAborted();
      if (!heap[0].consume(processor) && !await heap[0].refill()) {
        const last = heap.pop()!;
        if (heap.length) heap[0] = last;
      }
      siftDown(heap, 0);
    }
  }
}
