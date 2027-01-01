package dev.mahlernim.timelinevisualizer.export

import android.app.Notification
import android.app.NotificationManager
import android.content.Context
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Looper
import androidx.test.core.app.ApplicationProvider
import dev.mahlernim.timelinevisualizer.MainActivity
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.android.controller.ServiceController
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class VideoExportServiceTest {
    private val context = ApplicationProvider.getApplicationContext<Context>()
    private val notificationManager = context.getSystemService(NotificationManager::class.java)
    private lateinit var controller: ServiceController<VideoExportService>

    @Before
    fun setUp() {
        notificationManager.deleteNotificationChannel("video_creation")
        notificationManager.deleteNotificationChannel("video_completion")
        controller = Robolectric.buildService(VideoExportService::class.java).create()
    }

    @After
    fun tearDown() {
        controller.destroy()
        notificationManager.deleteNotificationChannel("video_creation")
        notificationManager.deleteNotificationChannel("video_completion")
    }

    @Test
    fun usesMediaProcessingTypeOnAndroid15AndNewer() {
        assertEquals(
            ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROCESSING,
            VideoExportService.foregroundServiceTypeForApi(35),
        )
        assertEquals(
            ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROCESSING,
            VideoExportService.foregroundServiceTypeForApi(36),
        )
    }

    @Test
    fun usesRecognizedDataSyncCompatibilityTypeOnOlderAndroid() {
        assertEquals(
            ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC,
            VideoExportService.foregroundServiceTypeForApi(34),
        )
    }

    @Test
    fun separatesQuietProgressFromAlertingCompletionChannels() {
        assertEquals(
            NotificationManager.IMPORTANCE_LOW,
            notificationManager.getNotificationChannel("video_creation").importance,
        )
        assertEquals(
            NotificationManager.IMPORTANCE_DEFAULT,
            notificationManager.getNotificationChannel("video_completion").importance,
        )
    }

    @Test
    fun duplicateStartStopsTheLatestDeliveredCommandAfterTerminalCleanup() {
        VideoExportRequestStore(context).clear()
        val service = controller.get()
        val shadowService = shadowOf(service)

        controller.startCommand(0, 41)
        assertEquals(Notification.VISIBILITY_PUBLIC, shadowService.lastForegroundNotification.visibility)
        controller.startCommand(0, 42)

        repeat(100) {
            shadowOf(Looper.getMainLooper()).idle()
            if (shadowService.stopSelfResultId == 42) return
            Thread.sleep(10)
        }
        fail("Service did not stop the latest delivered start ID")
    }

    @Test
    fun failureResultUsesItsOwnNotificationIdAndReplacesAStaleResult() {
        VideoExportRequestStore(context).clear()
        val service = controller.get()
        notificationManager.notify(
            VideoExportService.RESULT_NOTIFICATION_ID,
            service.buildCompletedNotification(Uri.parse("content://example/video/old"), "Old video"),
        )

        controller.startCommand(0, 1)
        assertEquals(VideoExportService.NOTIFICATION_ID, shadowOf(service).lastForegroundNotificationId)
        assertTrue(
            notificationManager.activeNotifications.none { it.id == VideoExportService.RESULT_NOTIFICATION_ID },
        )

        repeat(100) {
            shadowOf(Looper.getMainLooper()).idle()
            val result = notificationManager.activeNotifications
                .firstOrNull { it.id == VideoExportService.RESULT_NOTIFICATION_ID }
            if (result != null) {
                assertEquals(Notification.CATEGORY_ERROR, result.notification.category)
                VideoExportService.clearNotification(context)
                assertTrue(notificationManager.activeNotifications.isEmpty())
                return
            }
            Thread.sleep(10)
        }
        fail("Failure result was not posted")
    }

    @Test
    fun completedNotificationUsesExplicitAppActions() {
        val uri = Uri.parse("content://example/video/completed")
        val notification = controller.get().buildCompletedNotification(uri, "Completed video")

        assertEquals("video_completion", notification.channelId)
        assertEquals(Notification.CATEGORY_STATUS, notification.category)
        assertEquals(Notification.VISIBILITY_PRIVATE, notification.visibility)
        assertEquals(2, notification.actions.size)

        val watch = shadowOf(notification.actions[0].actionIntent).savedIntent
        assertEquals(MainActivity::class.java.name, watch.component?.className)
        assertEquals(MainActivity.ACTION_WATCH_VIDEO, watch.action)
        assertEquals(uri, watch.data)

        val share = shadowOf(notification.actions[1].actionIntent).savedIntent
        assertEquals(MainActivity::class.java.name, share.component?.className)
        assertEquals(MainActivity.ACTION_SHARE_VIDEO, share.action)
        assertEquals(uri, share.data)
        assertTrue(share.flags and android.content.Intent.FLAG_ACTIVITY_SINGLE_TOP != 0)
    }

    @Test
    fun retryableFailureUsesAlertingResultChannelAndRetryAction() {
        val detail = context.getString(dev.mahlernim.timelinevisualizer.R.string.map_tiles_unavailable)
        val notification = controller.get().buildFailedNotification(
            VideoExportFailure(VideoExportFailureKind.MAP_UNAVAILABLE, detail),
        )

        assertEquals("video_completion", notification.channelId)
        assertEquals(Notification.CATEGORY_ERROR, notification.category)
        assertEquals(Notification.VISIBILITY_PRIVATE, notification.visibility)
        assertEquals(detail, notification.extras.getCharSequence(Notification.EXTRA_TEXT))
        assertEquals(1, notification.actions.size)

        val retry = shadowOf(notification.actions.single().actionIntent).savedIntent
        assertEquals(MainActivity::class.java.name, retry.component?.className)
        assertEquals(MainActivity.ACTION_RETRY_VIDEO, retry.action)
        assertTrue(retry.flags and android.content.Intent.FLAG_ACTIVITY_CLEAR_TOP != 0)
        assertTrue(retry.flags and android.content.Intent.FLAG_ACTIVITY_SINGLE_TOP != 0)
    }

    @Test
    fun userActionFailureDoesNotOfferUnchangedRetry() {
        val notification = controller.get().buildFailedNotification(
            VideoExportFailure(VideoExportFailureKind.STORAGE_FULL, "Free storage"),
        )

        assertEquals(Notification.CATEGORY_ERROR, notification.category)
        assertTrue(notification.actions.isNullOrEmpty())
    }

    @Test
    fun resumeAndServiceRestartDoNotRunWithoutV2MapConsent() {
        val prefs = context.getSharedPreferences("display", Context.MODE_PRIVATE)
        prefs.edit()
            .putBoolean("map_privacy_accepted_v1", true)
            .remove("map_privacy_accepted_v2")
            .commit()
        val request = VideoExportRequest(
            outputUri = "content://example/video/running-v321",
            journey = dev.mahlernim.timelinevisualizer.model.Journey.from(
                listOf(
                    dev.mahlernim.timelinevisualizer.model.GeoPoint(java.time.Instant.parse("2026-01-01T00:00:00Z"), 37.5, 127.0),
                    dev.mahlernim.timelinevisualizer.model.GeoPoint(java.time.Instant.parse("2026-01-01T01:00:00Z"), 37.6, 127.1),
                ),
                dev.mahlernim.timelinevisualizer.model.TimelinePeriod.sameYear(2026),
            ),
            title = "Running v3.2.1",
            durationSeconds = 30,
            useVectorBasemap = true,
            renderText = dev.mahlernim.timelinevisualizer.render.RenderText.ENGLISH.copy(
                attribution = "© OpenStreetMap contributors © CARTO",
            ),
        )
        VideoExportRequestStore(context).save(request)
        VideoExportStateStore(context).save(
            VideoExportSnapshot(
                status = VideoExportStatus.RUNNING,
                outputUri = request.outputUri,
                title = request.title,
            ),
        )
        val shadowApp = shadowOf(context as android.app.Application)
        shadowApp.clearStartedServices()

        assertTrue(VideoExportService.hasPendingResume(context))
        VideoExportService.resumeIfNeeded(context)
        assertEquals(null, shadowApp.nextStartedService)

        val service = controller.get()
        val shadowService = shadowOf(service)
        controller.startCommand(0, 77)
        repeat(100) {
            shadowOf(Looper.getMainLooper()).idle()
            if (shadowService.stopSelfResultId == 77) {
                assertEquals(VideoExportStatus.RUNNING, VideoExportStateStore(context).load().status)
                assertEquals(request.outputUri, VideoExportRequestStore(context).load()?.outputUri)
                return
            }
            Thread.sleep(10)
        }
        fail("Service did not stop cleanly when v2 map consent was missing")
    }

    @Test
    fun normalizeExportRequestDerivesAttributionFromMapMode() {
        val base = VideoExportRequest(
            outputUri = "content://example/video/attr",
            journey = dev.mahlernim.timelinevisualizer.model.Journey.from(
                listOf(
                    dev.mahlernim.timelinevisualizer.model.GeoPoint(java.time.Instant.parse("2026-01-01T00:00:00Z"), 37.5, 127.0),
                    dev.mahlernim.timelinevisualizer.model.GeoPoint(java.time.Instant.parse("2026-01-01T01:00:00Z"), 37.6, 127.1),
                ),
                dev.mahlernim.timelinevisualizer.model.TimelinePeriod.sameYear(2026),
            ),
            title = "Attribution check",
            durationSeconds = 35,
            useVectorBasemap = true,
            renderText = dev.mahlernim.timelinevisualizer.render.RenderText.ENGLISH.copy(
                attribution = "© OpenStreetMap contributors © CARTO",
            ),
        )

        val vectorNormalized = MainActivity.normalizeExportRequest(context, base)
        assertEquals(
            context.getString(dev.mahlernim.timelinevisualizer.R.string.map_attribution_protomaps),
            vectorNormalized.renderText.attribution,
        )
        assertEquals(base.title, vectorNormalized.title)
        assertEquals(base.durationSeconds, vectorNormalized.durationSeconds)
        assertEquals(base.cameraSettings, vectorNormalized.cameraSettings)

        val imageNormalized = MainActivity.normalizeExportRequest(context, base.copy(useVectorBasemap = false))
        assertEquals(
            context.getString(dev.mahlernim.timelinevisualizer.R.string.map_attribution),
            imageNormalized.renderText.attribution,
        )
        assertEquals(base.title, imageNormalized.title)
        assertEquals(base.durationSeconds, imageNormalized.durationSeconds)
        assertEquals(base.cameraSettings, imageNormalized.cameraSettings)
    }
}
