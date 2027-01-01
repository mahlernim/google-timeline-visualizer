package dev.mahlernim.timelinevisualizer.data

import com.google.gson.JsonParser
import dev.mahlernim.timelinevisualizer.render.VectorBasemapRenderer
import dev.mahlernim.timelinevisualizer.render.Viewport
import org.junit.Assert.*
import org.junit.Test
import java.io.File

class VectorMapPolicyTest {
    @Test fun bundledProtomapsStylePointsToSelfHostedEndpointsWithoutCarto() {
        val asset = File("src/main/assets/protomaps-positron-style.json")
        assertTrue("Missing bundled style asset at ${asset.absolutePath}", asset.isFile)
        val raw = asset.readText(Charsets.UTF_8)
        assertFalse("Style must not reference cartocdn", raw.contains("cartocdn", ignoreCase = true))
        val json = JsonParser.parseString(raw).asJsonObject
        assertEquals(8, json.get("version").asInt)
        assertEquals(
            "https://map-assets.ahn-lab.org/fonts/{fontstack}/{range}.pbf",
            json.get("glyphs").asString,
        )
        assertEquals(
            "https://map-assets.ahn-lab.org/sprites/v4/light",
            json.get("sprite").asString,
        )
        val source = json.getAsJsonObject("sources").getAsJsonObject("protomaps")
        assertEquals("vector", source.get("type").asString)
        assertEquals("https://tiles.ahn-lab.org/planet-z13.json", source.get("url").asString)
        assertEquals("© OpenStreetMap contributors © Protomaps", source.get("attribution").asString)
        val layers = json.getAsJsonArray("layers")
        val layerIds = layers.map { it.asJsonObject.get("id").asString }.toSet()
        assertFalse(layerIds.contains("roads_shields"))
        assertFalse(layerIds.contains("roads_oneway"))
        assertFalse(layerIds.contains("water_label_ocean"))
        assertEquals("asset://protomaps-positron-style.json", VectorBasemapRenderer.PROTOMAPS_STYLE_ASSET_URI)
    }

    @Test fun credentialsOnlyBelongToCartoBasemapHosts() {
        assertTrue(CartoAuthentication.isCartoHost("basemaps.cartocdn.com"))
        assertTrue(CartoAuthentication.isCartoHost("tiles.basemaps.cartocdn.com"))
        assertFalse(CartoAuthentication.isCartoHost("basemaps.cartocdn.com.example.com"))
        assertFalse(CartoAuthentication.isCartoHost("evilbasemaps.cartocdn.com"))
    }

    @Test fun cacheExpiresOnFirstUseAtThirtyDaysAndAfterClockRollback() {
        val start = 1_800_000_000_000L
        assertTrue(VectorMapCache.mustClear(0, start))
        assertTrue(VectorMapCache.mustClear(start, start - 1))
        assertFalse(VectorMapCache.mustClear(start, start + CARTO_TILE_CACHE_MAX_AGE_MILLIS - 1))
        assertTrue(VectorMapCache.mustClear(start, start + CARTO_TILE_CACHE_MAX_AGE_MILLIS))
    }

    @Test fun oversizedVideoFormatsKeepSnapshotMemoryBoundedAndAspectRatio() {
        for ((width, height) in listOf(480 to 480, 3412 to 1920, 1920 to 3412, 3840 to 2160)) {
            val (w, h) = VectorBasemapRenderer.snapshotDimensions(width, height)
            assertTrue(w <= 4096 && h <= 4096)
            assertTrue(w.toLong() * h * 4 <= 64L * 1024 * 1024)
            assertEquals(width.toDouble() / height, w.toDouble() / h, 0.002)
        }
    }

    @Test fun worldViewsClipPolesWithoutNegativeNativeZoom() {
        val geometry = VectorBasemapRenderer.snapshotGeometry(Viewport(-.4, 1.4, -.4, 1.4, 0), 720)
        assertEquals(0.0, geometry.viewport.minY, 0.0)
        assertEquals(1.0, geometry.viewport.maxY, 0.0)
        assertTrue(geometry.width >= 512 * 1.8)
        assertTrue(geometry.height <= 513)
        val portrait = VectorBasemapRenderer.snapshotGeometry(Viewport(.1, .9, -.5, 1.5, 0), 720)
        assertEquals(900, portrait.height)
    }

    @Test fun reuseRejectsUncoveredPanAndZoomChanges() {
        val view = Viewport(.45, .55, .45, .55, 8)
        val cached = VectorBasemapRenderer.expanded(view)
        assertTrue(VectorBasemapRenderer.reusable(cached, view.copy(minX=.46, maxX=.56)))
        assertFalse(VectorBasemapRenderer.reusable(cached, view.copy(minX=.5, maxX=.6)))
        assertFalse(VectorBasemapRenderer.reusable(cached, view.copy(minX=.46, maxX=.54)))
    }
}
