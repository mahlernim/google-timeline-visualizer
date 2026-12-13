package dev.mahlernim.timelinevisualizer.journal

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BackfillBoundsTest {
    @Test
    fun matchesExhaustiveCoverageIncludingTouchingEdgesAndPointRecords() {
        val covered = listOf(1L to 4L, 5L to 5L, 7L to 10L, 12L to 14L)
        for (start in 0L..15L) for (end in start..15L) {
            // Half steps retain the boundary of each open gap.
            val gaps = (2 * start..2 * end).filter { tick ->
                covered.none { (a, b) -> tick in 2 * a..2 * b }
            }
            val expected = if (gaps.isEmpty()) null else gaps.first() / 2 to (gaps.last() + 1) / 2
            assertEquals(expected, uncoveredBounds(listOf(SemanticSegmentInput(start, end, "PATH")), covered))
        }
    }

    @Test
    fun largeBackfillUsesLogarithmicLookups() {
        var reads = 0
        val intervals = object : AbstractList<Pair<Long, Long>>() {
            override val size = 10_000
            override fun get(index: Int): Pair<Long, Long> {
                reads++
                return index * 4L to index * 4L + 2
            }
        }
        val incoming = List(10_000) { SemanticSegmentInput(it * 4L + 1, it * 4L + 3, "PATH") }
        assertEquals(2L to 39_999L, uncoveredBounds(incoming.reversed(), intervals))
        assertTrue("Read $reads intervals", reads < 320_000)
    }
}
