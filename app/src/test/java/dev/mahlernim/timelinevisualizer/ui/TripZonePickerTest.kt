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

    @Test
    fun prioritizesIndiaExactAliasesOverSubstringOverlaps() {
        val zones = listOf(
            "Africa/Windhoek",
            "America/Boa_Vista",
            "America/Indiana/Indianapolis",
            "America/Indiana/Knox",
            "Asia/Calcutta",
            "Asia/Istanbul",
            "Asia/Jakarta",
            "Asia/Jayapura",
            "Asia/Kolkata",
            "Asia/Makassar",
            "Asia/Pontianak",
            "Australia/Lindeman",
            "Europe/Istanbul",
            "Indian/Christmas",
            "Indian/Maldives",
            "US/East-Indiana",
        )

        val aliases = listOf(
            "IST",
            "ist",
            "India",
            "india",
            "Bengaluru",
            "Bangalore",
            "Mumbai",
            "Delhi",
            "New Delhi",
            "Chennai",
            "Hyderabad",
            "Kochi",
            "Pune",
            "Calcutta",
        )
        for (query in aliases) {
            val result = filterTripZones(zones, query)
            assertEquals("Expected Asia/Kolkata first for $query", "Asia/Kolkata", result.firstOrNull())
            assertEquals("Expected no duplicates for $query", result.size, result.toSet().size)
        }

        val indiaResults = filterTripZones(zones, "India")
        assertTrue(indiaResults.contains("America/Indiana/Indianapolis"))
        assertTrue(indiaResults.contains("Indian/Maldives"))
        assertEquals("Asia/Kolkata", indiaResults.first())

        val istResults = filterTripZones(zones, "IST")
        assertTrue(istResults.contains("Europe/Istanbul"))
        assertTrue(istResults.contains("Asia/Istanbul"))
        assertTrue(istResults.contains("America/Boa_Vista"))
        assertTrue(istResults.contains("Indian/Christmas"))
        assertEquals("Asia/Kolkata", istResults.first())

        val calcuttaResults = filterTripZones(zones, "Calcutta")
        assertEquals(listOf("Asia/Kolkata", "Asia/Calcutta"), calcuttaResults)

        val indPrefix = filterTripZones(zones, "ind")
        assertTrue(indPrefix.contains("Asia/Kolkata"))
        assertTrue(indPrefix.containsAll(listOf("Asia/Jakarta", "Asia/Jayapura", "Asia/Makassar", "Asia/Pontianak")))
        assertTrue(indPrefix.contains("Africa/Windhoek"))
        assertTrue(indPrefix.contains("Australia/Lindeman"))
        assertEquals(indPrefix.size, indPrefix.toSet().size)
    }
}
