package dev.mahlernim.timelinevisualizer.ui

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TripZonePickerTest {
    private val sampleZones = listOf(
        "Asia/Jakarta",
        "Asia/Jayapura",
        "Asia/Kuala_Lumpur",
        "Asia/Kuching",
        "Asia/Makassar",
        "Asia/Pontianak",
        "Asia/Seoul",
        "UTC",
    )

    @Test
    fun returnsAllZonesForBlankQuery() {
        assertEquals(sampleZones, filterTripZones(sampleZones, ""))
        assertEquals(sampleZones, filterTripZones(sampleZones, "   "))
    }

    @Test
    fun matchesRegionalAliasesCaseInsensitively() {
        assertEquals(listOf("Asia/Jakarta", "Asia/Pontianak"), filterTripZones(sampleZones, "WIB"))
        assertEquals(listOf("Asia/Jakarta", "Asia/Pontianak"), filterTripZones(sampleZones, "wib"))
        assertEquals(listOf("Asia/Makassar"), filterTripZones(sampleZones, "Wita"))
        assertEquals(listOf("Asia/Makassar"), filterTripZones(sampleZones, "wita"))
        assertEquals(listOf("Asia/Jayapura"), filterTripZones(sampleZones, "WIT"))
        assertEquals(listOf("Asia/Jayapura"), filterTripZones(sampleZones, "wit"))
        assertEquals(listOf("Asia/Kuala_Lumpur", "Asia/Kuching"), filterTripZones(sampleZones, "MYT"))
        assertEquals(listOf("Asia/Makassar"), filterTripZones(sampleZones, "bali"))
        assertEquals(
            listOf("Asia/Jakarta", "Asia/Jayapura", "Asia/Makassar", "Asia/Pontianak"),
            filterTripZones(sampleZones, "Indonesia"),
        )
        assertEquals(
            listOf("Asia/Kuala_Lumpur", "Asia/Kuching"),
            filterTripZones(sampleZones, "malaysia"),
        )
    }

    @Test
    fun supportsAliasPrefixMatchingStartingAtTwoCharacters() {
        assertEquals(
            listOf("Asia/Jakarta", "Asia/Jayapura", "Asia/Makassar", "Asia/Pontianak"),
            filterTripZones(sampleZones, "wi"),
        )
        assertEquals(
            listOf("Asia/Kuala_Lumpur", "Asia/Kuching"),
            filterTripZones(sampleZones, "malay"),
        )
        assertFalse(filterTripZones(sampleZones, "w").contains("Asia/Jakarta"))
    }

    @Test
    fun matchesIanaSubstringsWithSpacesWithoutDuplicates() {
        assertEquals(listOf("Asia/Kuala_Lumpur"), filterTripZones(sampleZones, "Kuala Lumpur"))
        val combined = filterTripZones(sampleZones, "Asia")
        assertTrue(combined.size == combined.toSet().size)
        assertEquals(combined.sorted(), combined)
    }
}
