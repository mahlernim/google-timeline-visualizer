package dev.mahlernim.timelinevisualizer.ui

import android.content.Context
import android.content.res.Configuration
import android.graphics.Rect
import android.view.ContextThemeWrapper
import android.view.LayoutInflater
import android.view.View
import android.view.View.MeasureSpec
import android.view.ViewGroup
import androidx.test.core.app.ApplicationProvider
import dev.mahlernim.timelinevisualizer.R
import dev.mahlernim.timelinevisualizer.databinding.ItemVideoBinding
import java.util.Locale
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class VideoCardLayoutTest {
    private val baseContext = ApplicationProvider.getApplicationContext<Context>()

    @Test
    fun allSupportedLocalesKeepActionsReadableAt360dpAcrossFontScalesAndCardWidths() {
        val locales = listOf(
            "en", "ko", "ja", "zh-CN", "zh-TW", "es",
            "fr", "de", "pt-BR", "id", "vi", "ms",
        )
        val fontScales = listOf(1.0f, 1.3f)
        // screen_videos.xml has 20dp horizontal padding on each side: 320dp top-level, 288dp nested inside item_trip.xml.
        val cardWidthsDp = listOf(320, 288)

        for (tag in locales) {
            for (fontScale in fontScales) {
                val localized = localizedContext(tag, fontScale)
                val density = localized.resources.displayMetrics.density
                val minTouchPx = (48 * density).toInt()
                for (cardWidthDp in cardWidthsDp) {
                    val label = "$tag fontScale=$fontScale width=${cardWidthDp}dp"
                    val binding = ItemVideoBinding.inflate(LayoutInflater.from(localized))
                    binding.videoTitle.text = "Seoul to Bohol 2025"
                    binding.videoDetails.text = "January–August 2025 · Aug 18, 2026"

                    val widthPx = (cardWidthDp * density).toInt()
                    val root: ViewGroup = binding.root
                    root.measure(
                        MeasureSpec.makeMeasureSpec(widthPx, MeasureSpec.EXACTLY),
                        MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED),
                    )
                    root.layout(0, 0, root.measuredWidth, root.measuredHeight)

                    val more = binding.videoMoreButton
                    assertTrue("$label: more button width=${more.width} < $minTouchPx", more.width >= minTouchPx)
                    assertTrue("$label: more button height=${more.height} < $minTouchPx", more.height >= minTouchPx)
                    assertEquals(
                        "$label: more button contentDescription",
                        localized.getString(R.string.more),
                        more.contentDescription?.toString(),
                    )
                    val moreRect = assertInsideRoot(label, "videoMoreButton", more, root)

                    val actionsRow = binding.videoActionsRow
                    val rowInnerWidth = actionsRow.width - actionsRow.paddingLeft - actionsRow.paddingRight
                    val watchRect = assertInsideRoot(label, "videoWatchButton", binding.videoWatchButton, root)
                    val shareRect = assertInsideRoot(label, "videoShareButton", binding.videoShareButton, root)

                    assertFalse("$label: watch intersects share ($watchRect vs $shareRect)", Rect.intersects(watchRect, shareRect))
                    assertFalse("$label: more intersects watch ($moreRect vs $watchRect)", Rect.intersects(moreRect, watchRect))
                    assertFalse("$label: more intersects share ($moreRect vs $shareRect)", Rect.intersects(moreRect, shareRect))

                    for ((name, button) in listOf(
                        "videoWatchButton" to binding.videoWatchButton,
                        "videoShareButton" to binding.videoShareButton,
                    )) {
                        val layout = button.layout
                        assertNotNull("$label: $name layout", layout)
                        assertEquals("$label: $name lineCount", 1, button.lineCount)
                        assertEquals("$label: $name ellipsized", 0, layout.getEllipsisCount(0))
                        assertTrue(
                            "$label: $name measuredWidth=${button.measuredWidth} > row=$rowInnerWidth",
                            button.measuredWidth <= rowInnerWidth,
                        )
                    }
                }
            }
        }
    }

    @Test
    fun boundsCheckRejectsButtonExtendingPastCardBottom() {
        val localized = localizedContext("en", 1.0f)
        val density = localized.resources.displayMetrics.density
        val binding = ItemVideoBinding.inflate(LayoutInflater.from(localized))
        val root: ViewGroup = binding.root
        root.measure(
            MeasureSpec.makeMeasureSpec((320 * density).toInt(), MeasureSpec.EXACTLY),
            MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED),
        )
        root.layout(0, 0, root.measuredWidth, root.measuredHeight)
        binding.videoShareButton.offsetTopAndBottom(root.height)

        var failed = false
        try {
            assertInsideRoot("negative-check", "videoShareButton", binding.videoShareButton, root)
        } catch (_: AssertionError) {
            failed = true
        }
        assertTrue("Expected assertInsideRoot to reject a button offset past the card bottom", failed)
    }

    @Test
    fun wrapRowLayoutMovesSecondChildToNextLineWhenRowIsFull() {
        val row = WrapRowLayout(baseContext)
        val first = fixedView(120, 40)
        val second = fixedView(120, 40)
        row.addView(first)
        row.addView(second)

        row.measure(
            MeasureSpec.makeMeasureSpec(180, MeasureSpec.EXACTLY),
            MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED),
        )
        row.layout(0, 0, row.measuredWidth, row.measuredHeight)

        assertEquals(0, first.top)
        assertEquals(40, second.top)
        assertEquals(80, row.measuredHeight)
    }

    private fun fixedView(width: Int, height: Int) = View(baseContext).apply {
        layoutParams = ViewGroup.MarginLayoutParams(width, height)
    }

    private fun rectInRoot(view: View, root: ViewGroup): Rect = Rect().also { rect ->
        view.getDrawingRect(rect)
        root.offsetDescendantRectToMyCoords(view, rect)
    }

    private fun assertInsideRoot(label: String, name: String, view: View, root: ViewGroup): Rect {
        val cardBounds = Rect(0, 0, root.width, root.height)
        val rect = rectInRoot(view, root)
        assertTrue("$label: $name rect=$rect outside cardBounds=$cardBounds", cardBounds.contains(rect))
        return rect
    }

    private fun localizedContext(tag: String, fontScale: Float): Context {
        val config = Configuration(baseContext.resources.configuration).apply {
            setLocale(Locale.forLanguageTag(tag))
            this.fontScale = fontScale
        }
        val localized = baseContext.createConfigurationContext(config)
        return ContextThemeWrapper(localized, R.style.Theme_TimelineVisualizer)
    }
}
