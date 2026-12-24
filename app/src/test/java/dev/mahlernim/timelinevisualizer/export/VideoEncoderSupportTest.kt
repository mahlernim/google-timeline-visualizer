package dev.mahlernim.timelinevisualizer.export

import android.media.MediaCodecInfo
import dev.mahlernim.timelinevisualizer.render.ExportFormatSettings
import dev.mahlernim.timelinevisualizer.render.VideoAspectRatio
import dev.mahlernim.timelinevisualizer.render.VideoQuality
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

@Suppress("DEPRECATION")
class VideoEncoderSupportTest {
    @Test
    fun acceptsSquarePortraitAndLandscapeWhenTheEncoderSupportsThem() {
        val profile = profile()

        VideoQuality.values().forEach { format ->
            assertTrue(format.name, VideoEncoderSupport.select(format, listOf(profile)) is EncoderSupport.Supported)
        }
    }

    @Test
    fun adaptsBitrateWhenOnlyTheNominalBitrateExceedsTheEncoderCeiling() {
        val uhd = ExportFormatSettings(2160, 30).format(VideoAspectRatio.LANDSCAPE)
        val qhd = ExportFormatSettings(1440, 30).format(VideoAspectRatio.LANDSCAPE)
        val cappedProfile = profile(bitrateRange = 1_000_000..15_000_000)

        listOf(uhd, qhd).forEach { format ->
            assertTrue(format.bitrate > 15_000_000)
            val selected = VideoEncoderSupport.select(format, listOf(cappedProfile)) as EncoderSupport.Supported
            val candidate = VideoEncoderSupport.candidates(format, listOf(cappedProfile)).single()
            assertEquals(selected, candidate)
            assertEquals(15_000_000, selected.bitrate)
            assertEquals(format.bitrate, selected.requestedBitrate)
            assertTrue(selected.isBitrateReduced)
        }
    }

    @Test
    fun prefersHigherBitrateHardwareEncoderAndPassesEachCandidatesOwnBitrateOnRetry() {
        val uhd = ExportFormatSettings(2160, 30).format(VideoAspectRatio.LANDSCAPE)
        val cappedHw = profile(name = "hw.capped", hardwareAccelerated = true, bitrateRange = 1_000_000..12_000_000)
        val fullHw = profile(name = "hw.full", hardwareAccelerated = true, bitrateRange = 1_000_000..60_000_000)
        val fullSw = profile(name = "sw.full", hardwareAccelerated = false, bitrateRange = 1_000_000..60_000_000)

        val candidates = VideoEncoderSupport.candidates(uhd, listOf(fullSw, cappedHw, fullHw))
        assertEquals(listOf("hw.full", "hw.capped", "sw.full"), candidates.map { it.name })
        assertEquals(listOf(uhd.bitrate, 12_000_000, uhd.bitrate), candidates.map { it.bitrate })
        assertFalse(candidates.first().isBitrateAdapted)

        val seenBitrates = mutableListOf<Int>()
        val selected = VideoEncoderSupport.firstUsable(candidates) { candidate ->
            seenBitrates += candidate.bitrate
            if (candidate.name == "hw.full") error("configuration failed")
            candidate.bitrate
        }

        assertEquals(listOf(uhd.bitrate, 12_000_000), seenBitrates)
        assertEquals("hw.capped", selected?.second?.name)
        assertEquals(12_000_000, selected?.first)
        assertTrue(selected!!.second.isBitrateAdapted)
        val progress = ExportProgress(0.5f, ExportPhase.CREATING_VIDEO, 1, 2).withEncoder(selected.second)
        assertEquals(12_000_000, progress.effectiveBitrate)
        assertEquals(uhd.bitrate, progress.requestedBitrate)
    }

    @Test
    fun prefersExactBitrateMatchOverForcedIncreaseWithinSameHardwareTier() {
        val standard = VideoQuality.STANDARD.format.copy(bitrate = 5_000_000)
        val exactHw = profile(name = "hw.exact", hardwareAccelerated = true, bitrateRange = 1_000_000..20_000_000)
        val raisedHw = profile(name = "hw.raised", hardwareAccelerated = true, bitrateRange = 10_000_000..20_000_000)

        val candidates = VideoEncoderSupport.candidates(standard, listOf(raisedHw, exactHw))
        assertEquals(listOf("hw.exact", "hw.raised"), candidates.map { it.name })
        assertEquals(listOf(5_000_000, 10_000_000), candidates.map { it.bitrate })
        assertFalse(candidates[0].isBitrateAdapted)
        assertTrue(candidates[1].isBitrateAdapted)
        assertEquals("hw.exact", (VideoEncoderSupport.select(standard, listOf(raisedHw, exactHw)) as EncoderSupport.Supported).name)
    }

    @Test
    fun clampsNominalBitrateUpToPositiveLowerBoundWithoutMarkingAsReduced() {
        val format = VideoQuality.STANDARD.format
        val minBitrate = format.bitrate + 500_000
        val profile = profile(bitrateRange = minBitrate..(minBitrate + 5_000_000))

        val selected = VideoEncoderSupport.select(format, listOf(profile)) as EncoderSupport.Supported
        assertEquals(minBitrate, selected.bitrate)
        assertEquals(format.bitrate, selected.requestedBitrate)
        assertFalse(selected.isBitrateReduced)
        assertTrue(selected.isBitrateAdapted)
    }

    @Test
    fun rejectsEmptyOrNonPositiveBitrateRangeAndOtherUnsupportedCapabilities() {
        val format = VideoQuality.PORTRAIT.format
        assertEquals(
            EncoderSupport.Unsupported(EncoderSupport.Reason.BITRATE),
            VideoEncoderSupport.select(format, listOf(profile(bitrateRange = IntRange.EMPTY))),
        )
        assertEquals(
            EncoderSupport.Unsupported(EncoderSupport.Reason.BITRATE),
            VideoEncoderSupport.select(format, listOf(profile(bitrateRange = 0..0))),
        )
        assertEquals(
            EncoderSupport.Unsupported(EncoderSupport.Reason.SIZE),
            VideoEncoderSupport.select(format, listOf(profile(widthRange = 240..480, heightRange = 240..480))),
        )
        assertEquals(
            EncoderSupport.Unsupported(EncoderSupport.Reason.ALIGNMENT),
            VideoEncoderSupport.select(format, listOf(profile(widthAlignment = 16, heightAlignment = 16))),
        )
    }

    @Test
    fun reportsUnsupportedFrameRateWithoutSubstitution() {
        val profile = profile(maxFrameRate = 24.0)

        val result = VideoEncoderSupport.select(VideoQuality.PORTRAIT, listOf(profile))

        assertEquals(
            EncoderSupport.Unsupported(EncoderSupport.Reason.FRAME_RATE),
            result,
        )
    }

    @Test
    fun rejectsMissingColorLayoutAndEmptyEncoderLists() {
        val missingColor = VideoEncoderSupport.select(
            VideoQuality.LANDSCAPE,
            listOf(profile(colorFormats = emptySet())),
        )

        assertEquals(EncoderSupport.Unsupported(EncoderSupport.Reason.COLOR_FORMAT), missingColor)
        assertEquals(
            EncoderSupport.Unsupported(EncoderSupport.Reason.NO_ENCODER),
            VideoEncoderSupport.select(VideoQuality.STANDARD, emptyList()),
        )
    }

    @Test
    fun retriesTheNextCompatibleEncoderWhenThePreferredOneFails() {
        val candidates = listOf(
            EncoderSupport.Supported("hardware.encoder", MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Planar, 5_000_000),
            EncoderSupport.Supported("software.encoder", MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Planar, 4_000_000),
        )

        val selected = VideoEncoderSupport.firstUsable(candidates) { candidate ->
            if (candidate.name == "hardware.encoder") error("configuration failed")
            "configured"
        }

        assertEquals("configured", selected?.first)
        assertEquals("software.encoder", selected?.second?.name)
    }

    private fun profile(
        name: String = "test.encoder",
        hardwareAccelerated: Boolean = true,
        widthRange: IntRange = 240..3840,
        heightRange: IntRange = 240..3840,
        widthAlignment: Int = 2,
        heightAlignment: Int = 2,
        bitrateRange: IntRange = 1_000_000..20_000_000,
        maxFrameRate: Double = 60.0,
        colorFormats: Set<Int> = setOf(MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Planar),
    ) = EncoderProfile(
        name = name,
        hardwareAccelerated = hardwareAccelerated,
        widthRange = widthRange,
        heightRange = heightRange,
        widthAlignment = widthAlignment,
        heightAlignment = heightAlignment,
        bitrateRange = bitrateRange,
        maxFrameRateFor = { _, _ -> maxFrameRate },
        colorFormats = colorFormats,
    )
}
