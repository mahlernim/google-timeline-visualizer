import { StreamTarget, CanvasSource, Mp4OutputFormat, Output, Quality } from 'mediabunny';
import { createMp4OutputSink } from './mp4-sink';
import type { Mp4ExportResult } from './mp4-sink';
import { frameAtElapsedSeconds, OUTRO_SECONDS } from './animation';
import { AppError, EncoderError, TileLoadError, VectorMapError } from './errors';
import { drawJourneyFrame } from './renderer';
import type { PreparedJourney } from './types';

import {
  hasVideoEncoder,
  estimatedOutputBytes,
  fitFormatToOutputLimit,
  probeVideoFormat,
  MAX_OUTPUT_BYTES,
} from './video-format';
import type { ExportOptions } from './video-format';
export * from './video-format';
export type { Mp4ExportResult } from './mp4-sink';

export const STREAM_TARGET_CHUNK_BYTES = 2 * 1024 * 1024;

export async function createJourneyMp4(
  canvas: HTMLCanvasElement,
  journey: PreparedJourney,
  options: ExportOptions,
): Promise<Mp4ExportResult> {
  if (!hasVideoEncoder()) {
    throw new AppError(
      'errorNoEncoder',
      'This browser cannot create MP4 video. Use an up-to-date browser with H.264 support, or try the Android app.',
    );
  }

  const requestedMaxBytes = Math.max(MAX_OUTPUT_BYTES, options.maxOutputBytes ?? MAX_OUTPUT_BYTES);
  const estimatedBytes = estimatedOutputBytes(options.format, options.durationSeconds);
  if (estimatedBytes > requestedMaxBytes) throw new Error('outputTooLarge');
  const { width, height, frameRate: fps } = options.format;
  if (canvas.width !== width || canvas.height !== height) {
    throw new AppError('errorCanvasSize', 'The preview is not using the selected video format size.');
  }

  options.signal?.throwIfAborted();
  const sink = await createMp4OutputSink({
    maxBytes: requestedMaxBytes,
    estimatedBytes,
    signal: options.signal,
    sinkFactory: options.createSink,
  });

  // Start cleanup scope immediately after acquiring the sink so setup errors release it.
  let output: Output | null = null;
  let cancelPromise: Promise<void> | null = null;
  const cancelOutput = (): Promise<void> => {
    if (!output) return Promise.resolve();
    return cancelPromise ??= output.cancel().catch(() => undefined);
  };
  const onAbort = (): void => { void cancelOutput(); };
  options.signal?.addEventListener('abort', onAbort, { once: true });

  let finalizedResult: Mp4ExportResult | null = null;
  let handedOff = false;
  try {
    options.signal?.throwIfAborted();
    let effectiveMaxBytes = sink.kind === 'opfs' ? requestedMaxBytes : Math.min(requestedMaxBytes, MAX_OUTPUT_BYTES);
    let activeFormat = options.format;
    if (sink.kind === 'memory' && requestedMaxBytes > MAX_OUTPUT_BYTES) {
      const refitted = fitFormatToOutputLimit(options.format, options.durationSeconds, effectiveMaxBytes);
      if (estimatedOutputBytes(refitted, options.durationSeconds) > effectiveMaxBytes) {
        options.onMemoryFallback?.(effectiveMaxBytes, null);
        throw new Error('outputTooLarge');
      }
      if (refitted.bitrate !== options.format.bitrate) {
        const probeFn = options.probeFormat ?? probeVideoFormat;
        const codec = await probeFn(refitted);
        options.signal?.throwIfAborted();
        if (!codec) {
          options.onMemoryFallback?.(effectiveMaxBytes, null);
          throw new AppError('errorFormatUnsupported', 'This browser cannot create this video format.');
        }
        activeFormat = { ...refitted, codec };
      }
      options.onMemoryFallback?.(effectiveMaxBytes, activeFormat);
    }

    const frameDuration = 1 / fps;
    const frameCount = Math.max(1, Math.round(options.durationSeconds * fps));
    const outroFrameCount = Math.min(Math.round(OUTRO_SECONDS * fps), frameCount - 1);
    const journeyFrameCount = frameCount - outroFrameCount;
    const target = new StreamTarget(
      new WritableStream({
        write: ({ data, position }) => sink.write(data, position, options.signal),
      }),
      { chunked: true, chunkSize: STREAM_TARGET_CHUNK_BYTES },
    );
    target.onwrite = (_start, end) => { if (end > effectiveMaxBytes) throw new Error('outputTooLarge'); };
    output = new Output({
      format: new Mp4OutputFormat({ fastStart: 'reserve' }),
      target,
    });
    const source = new CanvasSource(canvas, {
      codec: 'avc',
      fullCodecString: activeFormat.codec,
      quality: new Quality({ bitrate: activeFormat.bitrate }),
      keyFrameInterval: 1,
      hardwareAcceleration: 'no-preference',
    });
    output.addVideoTrack(source, { frameRate: fps, maximumPacketCount: frameCount });
    output.setMetadataTags({ title: options.overlay.title });

    const runEncoderStep = async <T>(step: () => Promise<T>): Promise<T> => {
      try {
        return await step();
      } catch (error) {
        if (options.signal?.aborted) {
          throw new DOMException('Video creation was cancelled.', 'AbortError');
        }
        if (error instanceof AppError
          || error instanceof VectorMapError
          || error instanceof TileLoadError
          || error instanceof EncoderError
          || (error instanceof Error && (error.message === 'outputTooLarge' || error.name === 'AbortError'))) {
          throw error;
        }
        throw new EncoderError('Video encoding failed.', { cause: error });
      }
    };

    await runEncoderStep(() => output!.start());
    for (let frame = 0; frame < frameCount; frame += 1) {
      if (options.signal?.aborted) {
        throw new DOMException('Video creation was cancelled.', 'AbortError');
      }
      const animationFrame = frame < journeyFrameCount
        ? {
          journeyProgress: journeyFrameCount === 1 ? 1 : frame / (journeyFrameCount - 1),
          outroProgress: 0,
        }
        : frameAtElapsedSeconds(
          options.durationSeconds - outroFrameCount / fps + (frame - journeyFrameCount) / fps,
          options.durationSeconds,
        );
      await drawJourneyFrame(canvas, journey, animationFrame, options.overlay, options.signal);
      await runEncoderStep(() => source.add(frame * frameDuration, frameDuration, { keyFrame: frame % fps === 0 }));
      options.onProgress?.((frame + 1) / frameCount);
    }

    await runEncoderStep(() => output!.finalize());
    try {
      finalizedResult = await sink.finalize(options.signal);
    } catch (error) {
      if (error instanceof AppError
        || (error instanceof Error && (error.message === 'outputTooLarge' || error.name === 'AbortError'))) {
        throw error;
      }
      throw new AppError('errorEncoderOutput', 'The video encoder did not produce a valid MP4 file.');
    }
    if (options.signal?.aborted) {
      throw new DOMException('Video creation was cancelled.', 'AbortError');
    }
    handedOff = true;
    return finalizedResult;
  } catch (error) {
    // cancel() is a no-op once finalize() has run, and cleanup failures must never
    // replace the error that actually stopped the export.
    await cancelOutput();
    if (finalizedResult) {
      const toRelease = finalizedResult;
      finalizedResult = null;
      await toRelease.release().catch(() => undefined);
    } else {
      await sink.abort().catch(() => undefined);
    }
    throw error;
  } finally {
    options.signal?.removeEventListener('abort', onAbort);
    if (!handedOff && finalizedResult) {
      await finalizedResult.release().catch(() => undefined);
    }
  }
}
