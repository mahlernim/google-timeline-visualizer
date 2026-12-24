package dev.mahlernim.timelinevisualizer.export

import android.content.Context
import android.media.MediaCodecInfo
import android.media.MediaCodecList
import android.media.MediaFormat
import android.os.Build
import dev.mahlernim.timelinevisualizer.R
import dev.mahlernim.timelinevisualizer.render.VideoFormat
import dev.mahlernim.timelinevisualizer.render.VideoQuality
import java.text.NumberFormat
import java.util.Locale
import kotlin.math.abs

internal data class EncoderProfile(
    val name: String,
    val hardwareAccelerated: Boolean,
    val widthRange: IntRange,
    val heightRange: IntRange,
    val widthAlignment: Int,
    val heightAlignment: Int,
    val bitrateRange: IntRange,
    val maxFrameRateFor: (Int, Int) -> Double,
    val colorFormats: Set<Int>,
)

internal sealed interface EncoderSupport {
    data class Supported(
        val name: String,
        val colorFormat: Int,
        val bitrate: Int,
        val requestedBitrate: Int = bitrate,
    ) : EncoderSupport {
        val isBitrateReduced: Boolean get() = bitrate < requestedBitrate
        val isBitrateAdapted: Boolean get() = bitrate != requestedBitrate
    }

    data class Unsupported(val reason: Reason) : EncoderSupport

    enum class Reason { NO_ENCODER, SIZE, ALIGNMENT, FRAME_RATE, BITRATE, COLOR_FORMAT, CONFIGURATION }
}

internal data class VideoFormatStatus(val supported: Boolean, val message: String?)

internal fun EncoderSupport.Reason.describe(context: Context, format: VideoFormat): String =
    context.getString(R.string.format_not_supported_with_rate, format.width, format.height, format.frameRate)

internal fun formatBitrateMbps(bitrate: Int, locale: Locale = Locale.getDefault()): String =
    NumberFormat.getNumberInstance(locale).apply {
        maximumFractionDigits = 1
    }.format(bitrate / 1_000_000.0)

internal fun describeExportBitrateAdjustment(
    context: Context,
    effectiveBitrate: Int?,
    requestedBitrate: Int?,
): String? {
    if (effectiveBitrate == null || requestedBitrate == null || effectiveBitrate == requestedBitrate) return null
    return context.getString(R.string.export_bitrate_adjusted, formatBitrateMbps(effectiveBitrate))
}

internal fun EncoderSupport.Supported.describeBitrateAdaptation(context: Context, format: VideoFormat): String {
    return context.getString(
        R.string.format_bitrate_adapted,
        formatBitrateMbps(bitrate),
        format.width,
        format.height,
        format.frameRate.displayValue,
    )
}

internal fun resolveVideoFormatStatus(
    context: Context,
    format: VideoFormat,
    profiles: List<EncoderProfile>,
): VideoFormatStatus {
    if (profiles.isEmpty()) return VideoFormatStatus(supported = true, message = null)
    return when (val support = VideoEncoderSupport.select(format, profiles)) {
        is EncoderSupport.Supported -> VideoFormatStatus(
            supported = true,
            message = when {
                support.isBitrateReduced -> support.describeBitrateAdaptation(context, format)
                support.isBitrateAdapted -> describeExportBitrateAdjustment(context, support.bitrate, support.requestedBitrate)
                else -> null
            },
        )
        is EncoderSupport.Unsupported -> VideoFormatStatus(
            supported = false,
            message = support.reason.describe(context, format),
        )
    }
}

internal class UnsupportedVideoFormatException(
    val reason: EncoderSupport.Reason,
    val format: VideoFormat,
) : RuntimeException(
    "No H.264 encoder accepts ${format.width}x${format.height}@${format.frameRate} ($reason)",
)

internal object VideoEncoderSupport {
    // Flexible YUV does not identify the planar or semi-planar byte layout required by the frame converter.
    @Suppress("DEPRECATION")
    private val preferredColorFormats = listOf(
        MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Planar,
        MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420SemiPlanar,
    )

    fun evaluate(format: VideoFormat): EncoderSupport = select(format, deviceProfiles())

    fun select(format: VideoFormat, profiles: List<EncoderProfile>): EncoderSupport {
        if (profiles.isEmpty()) return EncoderSupport.Unsupported(EncoderSupport.Reason.NO_ENCODER)
        candidates(format, profiles).firstOrNull()?.let { return it }
        var closest = EncoderSupport.Reason.NO_ENCODER
        profiles.forEach { profile ->
            val result = evaluate(format, profile)
            if (result is EncoderSupport.Unsupported && result.reason.ordinal > closest.ordinal) {
                closest = result.reason
            }
        }
        return EncoderSupport.Unsupported(closest)
    }

    fun select(format: VideoQuality, profiles: List<EncoderProfile>): EncoderSupport =
        select(format.format, profiles)

    fun candidates(format: VideoFormat, profiles: List<EncoderProfile> = deviceProfiles()): List<EncoderSupport.Supported> =
        profiles
            .mapNotNull { profile ->
                val supported = evaluate(format, profile) as? EncoderSupport.Supported ?: return@mapNotNull null
                profile.hardwareAccelerated to supported
            }
            .sortedWith(
                compareByDescending<Pair<Boolean, EncoderSupport.Supported>> { it.first }
                    .thenByDescending { !it.second.isBitrateAdapted }
                    .thenBy { abs(it.second.bitrate - it.second.requestedBitrate) }
                    .thenByDescending { it.second.bitrate },
            )
            .map { it.second }

    fun createMediaFormat(format: VideoFormat, candidate: EncoderSupport.Supported): MediaFormat =
        MediaFormat.createVideoFormat(
            MediaFormat.MIMETYPE_VIDEO_AVC,
            format.width,
            format.height,
        ).apply {
            setInteger(MediaFormat.KEY_COLOR_FORMAT, candidate.colorFormat)
            setInteger(MediaFormat.KEY_BIT_RATE, candidate.bitrate)
            setFloat(MediaFormat.KEY_FRAME_RATE, format.frameRate.value.toFloat())
            setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
        }

    fun <T> firstUsable(
        candidates: List<EncoderSupport.Supported>,
        attempt: (EncoderSupport.Supported) -> T,
    ): Pair<T, EncoderSupport.Supported>? {
        candidates.forEach { candidate ->
            runCatching { attempt(candidate) }.getOrNull()?.let { return it to candidate }
        }
        return null
    }

    fun deviceProfiles(): List<EncoderProfile> =
        runCatching { MediaCodecList(MediaCodecList.REGULAR_CODECS).codecInfos.toList() }
            .getOrDefault(emptyList())
            .mapNotNull(::toProfile)

    private fun evaluate(format: VideoFormat, profile: EncoderProfile): EncoderSupport {
        if (format.width !in profile.widthRange || format.height !in profile.heightRange) {
            return EncoderSupport.Unsupported(EncoderSupport.Reason.SIZE)
        }
        if (
            format.width % profile.widthAlignment.coerceAtLeast(1) != 0 ||
            format.height % profile.heightAlignment.coerceAtLeast(1) != 0
        ) {
            return EncoderSupport.Unsupported(EncoderSupport.Reason.ALIGNMENT)
        }
        val maximumFrameRate = runCatching { profile.maxFrameRateFor(format.width, format.height) }
            .getOrDefault(0.0)
        if (maximumFrameRate <= 0.0) return EncoderSupport.Unsupported(EncoderSupport.Reason.SIZE)
        if (format.frameRate.value > maximumFrameRate) {
            return EncoderSupport.Unsupported(EncoderSupport.Reason.FRAME_RATE)
        }
        if (profile.bitrateRange.isEmpty() || profile.bitrateRange.last <= 0) {
            return EncoderSupport.Unsupported(EncoderSupport.Reason.BITRATE)
        }
        val effectiveBitrate = format.bitrate.coerceIn(
            profile.bitrateRange.first.coerceAtLeast(1),
            profile.bitrateRange.last,
        )
        val colorFormat = preferredColorFormats.firstOrNull(profile.colorFormats::contains)
            ?: return EncoderSupport.Unsupported(EncoderSupport.Reason.COLOR_FORMAT)
        return EncoderSupport.Supported(
            name = profile.name,
            colorFormat = colorFormat,
            bitrate = effectiveBitrate,
            requestedBitrate = format.bitrate,
        )
    }

    private fun toProfile(info: MediaCodecInfo): EncoderProfile? {
        if (!info.isEncoder) return null
        if (!info.supportedTypes.any { it.equals(MediaFormat.MIMETYPE_VIDEO_AVC, ignoreCase = true) }) return null
        val capabilities = runCatching { info.getCapabilitiesForType(MediaFormat.MIMETYPE_VIDEO_AVC) }
            .getOrNull() ?: return null
        val video = capabilities.videoCapabilities ?: return null
        return EncoderProfile(
            name = info.name,
            hardwareAccelerated = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && info.isHardwareAccelerated,
            widthRange = video.supportedWidths.lower..video.supportedWidths.upper,
            heightRange = video.supportedHeights.lower..video.supportedHeights.upper,
            widthAlignment = video.widthAlignment,
            heightAlignment = video.heightAlignment,
            bitrateRange = video.bitrateRange.lower..video.bitrateRange.upper,
            maxFrameRateFor = { width, height ->
                runCatching { video.getSupportedFrameRatesFor(width, height).upper }.getOrDefault(0.0)
            },
            colorFormats = capabilities.colorFormats.toSet(),
        )
    }
}
