package dev.mahlernim.timelinevisualizer

import android.app.Notification
import com.google.android.material.materialswitch.MaterialSwitch
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.net.Uri
import android.os.Looper
import android.text.InputType
import android.text.method.DigitsKeyListener
import android.util.TypedValue
import android.view.View
import android.view.ViewGroup
import android.widget.LinearLayout
import android.widget.AutoCompleteTextView
import android.widget.SeekBar
import android.widget.TextView
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatDelegate
import androidx.core.os.LocaleListCompat
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.google.android.material.button.MaterialButton
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.progressindicator.LinearProgressIndicator
import androidx.test.core.app.ApplicationProvider
import dev.mahlernim.timelinevisualizer.videos.VideoRecord
import dev.mahlernim.timelinevisualizer.videos.VideoStore
import dev.mahlernim.timelinevisualizer.videos.VideoMedia
import dev.mahlernim.timelinevisualizer.data.TimelineSourceStore
import dev.mahlernim.timelinevisualizer.export.VideoExportCoordinator
import dev.mahlernim.timelinevisualizer.export.ExportPhase
import dev.mahlernim.timelinevisualizer.export.ExportProgress
import dev.mahlernim.timelinevisualizer.export.VideoExportSnapshot
import dev.mahlernim.timelinevisualizer.export.VideoExportStateStore
import dev.mahlernim.timelinevisualizer.export.VideoExportStatus
import dev.mahlernim.timelinevisualizer.export.VideoExportService
import dev.mahlernim.timelinevisualizer.export.VideoExportRequest
import dev.mahlernim.timelinevisualizer.export.VideoExportRequestStore
import dev.mahlernim.timelinevisualizer.export.PendingVideoExportRequestStore
import dev.mahlernim.timelinevisualizer.journal.JournalOnboardingStore
import dev.mahlernim.timelinevisualizer.model.GeoPoint
import dev.mahlernim.timelinevisualizer.model.Journey
import dev.mahlernim.timelinevisualizer.model.Timeline
import dev.mahlernim.timelinevisualizer.model.TimelinePeriod
import dev.mahlernim.timelinevisualizer.model.VideoDuration
import dev.mahlernim.timelinevisualizer.render.VideoQuality
import dev.mahlernim.timelinevisualizer.render.CameraMovement
import dev.mahlernim.timelinevisualizer.render.CameraSettings
import dev.mahlernim.timelinevisualizer.render.FrameRate
import dev.mahlernim.timelinevisualizer.render.LocalFraming
import dev.mahlernim.timelinevisualizer.render.LongTripCompression
import dev.mahlernim.timelinevisualizer.render.TripDetection
import dev.mahlernim.timelinevisualizer.render.VideoAspectRatio
import dev.mahlernim.timelinevisualizer.presets.PresetRepository
import dev.mahlernim.timelinevisualizer.presets.PresetValues
import dev.mahlernim.timelinevisualizer.render.DistanceUnit
import dev.mahlernim.timelinevisualizer.render.DistanceUnitPreference
import dev.mahlernim.timelinevisualizer.ui.CameraSettingsPreferences
import dev.mahlernim.timelinevisualizer.ui.DistanceUnitPreferences
import dev.mahlernim.timelinevisualizer.ui.AppLanguage
import dev.mahlernim.timelinevisualizer.ui.TimelineView
import org.junit.After
import org.junit.Assert.assertFalse
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeFalse
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.shadows.ShadowDialog
import org.robolectric.Shadows.shadowOf
import org.robolectric.android.controller.ActivityController
import org.robolectric.annotation.Config
import java.io.File
import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth
import dev.mahlernim.timelinevisualizer.trips.TripKind
import dev.mahlernim.timelinevisualizer.trips.TripSuggestion
import dev.mahlernim.timelinevisualizer.trips.SuggestionConfidence
import dev.mahlernim.timelinevisualizer.trips.TripsStore

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class MainActivityTest {
    private val context = ApplicationProvider.getApplicationContext<Context>()
    private val store = VideoStore(context)
    private val timelineSourceStore = TimelineSourceStore(context)
    private val testNotificationChannel = "test_completed_export"
    private lateinit var controller: ActivityController<MainActivity>

    @Before
    fun setUp() {
        store.clear()
        VideoExportStateStore(context).clear()
        VideoExportRequestStore(context).clear()
        PendingVideoExportRequestStore(context).clear()
        VideoExportCoordinator.resetForTest()
        context.getSharedPreferences("display", Context.MODE_PRIVATE).edit().clear().commit()
        context.getSharedPreferences("camera-settings", Context.MODE_PRIVATE).edit().clear().commit()
        context.getSharedPreferences("timeline-filter-settings", Context.MODE_PRIVATE).edit().clear().commit()
        context.getSharedPreferences("distance-unit-settings", Context.MODE_PRIVATE).edit().clear().commit()
        AppCompatDelegate.setApplicationLocales(LocaleListCompat.getEmptyLocaleList())
        timelineSourceStore.clearForTest()
        context.getSharedPreferences("video-presets", Context.MODE_PRIVATE).edit().clear().commit()
        context.getSharedPreferences("trips_lab", Context.MODE_PRIVATE).edit().clear().commit()
        context.deleteDatabase("travel-journal.db")
        if (BuildConfig.IS_JOURNAL_LAB) JournalOnboardingStore(context).complete()
        context.getSystemService(NotificationManager::class.java).deleteNotificationChannel(testNotificationChannel)
    }

    @Test
    fun presetAppliesOnlyFiveDraftFieldsAndKeepsResolutionAndDefaults() {
        val defaults = CameraSettings(videoQuality = VideoQuality.LANDSCAPE_720)
        CameraSettingsPreferences(context).save(defaults)
        val repository = PresetRepository(context)
        val preset = repository.add(
            "Portrait close",
            PresetValues(
                VideoAspectRatio.PORTRAIT,
                CameraMovement.CLOSE_UP,
                TripDetection.SENSITIVE,
                LocalFraming.CLOSE,
                LongTripCompression.STRONGER,
            ),
        )
        val activity = launchActivity()

        val dropdown = activity.findViewById<AutoCompleteTextView>(R.id.presetDropdown)
        val presetPosition = repository.presets().indexOfFirst { it.id == preset.id } + 1
        dropdown.onItemClickListener?.onItemClick(null, null, presetPosition, preset.id.hashCode().toLong())

        assertEquals("Portrait close", dropdown.text.toString())
        assertEquals(
            activity.getString(R.string.aspect_portrait),
            activity.findViewById<AutoCompleteTextView>(R.id.aspectRatioDropdown).text.toString(),
        )
        assertEquals(
            activity.getString(R.string.preset_resolution_selected, 720, 720, 1280),
            activity.findViewById<AutoCompleteTextView>(R.id.videoQualityDropdown).text.toString(),
        )
        assertEquals(defaults, CameraSettingsPreferences(context).load())

        controller.recreate()
        val recreated = controller.get()
        assertEquals("Portrait close", recreated.findViewById<AutoCompleteTextView>(R.id.presetDropdown).text.toString())
        assertEquals(
            recreated.getString(R.string.aspect_portrait),
            recreated.findViewById<AutoCompleteTextView>(R.id.aspectRatioDropdown).text.toString(),
        )
        assertEquals(
            recreated.getString(R.string.preset_resolution_selected, 720, 720, 1280),
            recreated.findViewById<AutoCompleteTextView>(R.id.videoQualityDropdown).text.toString(),
        )
        assertEquals(defaults, CameraSettingsPreferences(context).load())
    }

    @Test
    fun relevantManualChangeMarksPresetCustomButResolutionDoesNot() {
        val repository = PresetRepository(context)
        val preset = repository.add("Balanced", PresetValues.from(CameraSettings.DEFAULT))
        val activity = launchActivity()
        val presetDropdown = activity.findViewById<AutoCompleteTextView>(R.id.presetDropdown)
        val presetPosition = repository.presets().indexOfFirst { it.id == preset.id } + 1
        presetDropdown.onItemClickListener?.onItemClick(null, null, presetPosition, preset.id.hashCode().toLong())

        activity.findViewById<AutoCompleteTextView>(R.id.videoQualityDropdown)
            .onItemClickListener?.onItemClick(null, null, 1, 1L)
        assertEquals("Balanced", presetDropdown.text.toString())

        activity.findViewById<AutoCompleteTextView>(R.id.cameraMovementDropdown)
            .onItemClickListener?.onItemClick(null, null, 2, 2L)
        assertEquals(activity.getString(R.string.preset_modified, "Balanced"), presetDropdown.text.toString())
    }

    @Test
    fun videoSettingsSummaryStaysCompactAndKeepsAdvancedValuesInDetails() {
        val activity = launchActivity()
        val summary = activity.currentVideoSettingsSummary()

        assertTrue(summary.contains(activity.getString(R.string.aspect_square)))
        assertTrue(summary.contains(activity.resources.getQuantityString(R.plurals.duration_seconds, 30, 30)))
        assertTrue(!summary.contains(activity.getString(R.string.camera_movement)))
        assertTrue(!summary.contains("\n"))
    }

    @Test
    fun tripWizardSelectsRecommendedPresetAndRestoresStyleStep() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        acceptPrivacyDisclosure()
        val source = Uri.fromFile(repoRoot().resolve("test-fixtures/seoul-bohol-sample.json"))
        val activity = launchActivity(Intent(Intent.ACTION_VIEW, source))
        waitUntil { timelineSourceStore.importInProgress() == null }

        activity.findViewById<View>(R.id.navigationVideos).performClick()
        activity.findViewById<View>(R.id.createTripButton).performClick()
        activity.findViewById<TextView>(R.id.projectTitleInput).text = "Bohol"
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.projectStepGroup).visibility)
        activity.findViewById<View>(R.id.wizardContinueButton).performClick()

        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.styleStepGroup).visibility)
        assertEquals("Bohol", activity.findViewById<TextView>(R.id.titleInput).text.toString())
        assertEquals("Trip defaults", activity.findViewById<AutoCompleteTextView>(R.id.presetDropdown).text.toString())
        assertEquals(
            activity.resources.getQuantityString(R.plurals.duration_seconds, 20, 20),
            activity.findViewById<AutoCompleteTextView>(R.id.durationDropdown).text.toString(),
        )
        assertTrue(
            activity.findViewById<TextView>(R.id.createStepDetails).contentDescription.toString()
                .contains(activity.getString(R.string.step_status_completed)),
        )
        assertTrue(
            activity.findViewById<TextView>(R.id.createStepStyle).contentDescription.toString()
                .contains(activity.getString(R.string.step_status_current)),
        )

        controller.recreate()
        val recreated = controller.get()
        assertEquals(View.VISIBLE, recreated.findViewById<View>(R.id.styleStepGroup).visibility)
        assertEquals("Bohol", recreated.findViewById<TextView>(R.id.titleInput).text.toString())
    }

    @Test
    fun createStepperProvidesBottomContinueAndInlinePreviewControls() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        acceptPrivacyDisclosure()
        val source = Uri.fromFile(repoRoot().resolve("test-fixtures/seoul-bohol-sample.json"))
        val activity = launchActivity(Intent(Intent.ACTION_VIEW, source))
        waitUntil { timelineSourceStore.importInProgress() == null }

        activity.findViewById<View>(R.id.navigationVideos).performClick()
        activity.findViewById<View>(R.id.createTripButton).performClick()
        activity.findViewById<TextView>(R.id.projectTitleInput).text = "Bohol"
        activity.findViewById<View>(R.id.wizardContinueButton).performClick()

        val stepper = activity.findViewById<ViewGroup>(R.id.createStepperGroup)
        val back = activity.findViewById<View>(R.id.wizardBackButton)
        assertEquals(stepper, back.parent)

        val navigation = activity.findViewById<View>(R.id.wizardNavigationGroup)
        val editor = activity.findViewById<View>(R.id.editorGroup)
        val screen = navigation.parent as ViewGroup
        assertTrue(screen.indexOfChild(navigation) > screen.indexOfChild(editor))

        activity.findViewById<View>(R.id.createStepDetails).performClick()
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.projectStepGroup).visibility)
        activity.findViewById<View>(R.id.createStepStyle).performClick()
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.styleStepGroup).visibility)
        activity.findViewById<View>(R.id.createStepCreate).performClick()
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.previewStepGroup).visibility)

        val play = activity.findViewById<MaterialButton>(R.id.playButton)
        assertEquals("", play.text.toString())
        assertEquals(activity.getString(R.string.preview), play.contentDescription.toString())
        assertNotNull(play.icon)
        assertTrue(activity.findViewById<TimelineView>(R.id.timelineView).hasOnClickListeners())
        assertEquals(
            activity.getString(R.string.journey_preview),
            activity.findViewById<TextView>(R.id.journeyPreviewTitle).text.toString(),
        )
        play.performClick()
        assertEquals(activity.getString(R.string.pause_preview), play.contentDescription.toString())
    }

    @Test
    fun editedBuiltInIsMarkedModifiedAndCanReturnToExactMatch() {
        val activity = launchActivity()
        val preset = activity.findViewById<AutoCompleteTextView>(R.id.presetDropdown)
        preset.onItemClickListener?.onItemClick(null, null, 1, 1L)
        val duration = activity.findViewById<AutoCompleteTextView>(R.id.durationDropdown)

        duration.onItemClickListener?.onItemClick(null, null, VideoDuration.presets.indexOf(30), 30L)

        assertEquals(
            activity.getString(R.string.preset_modified, "Trip defaults"),
            preset.text.toString(),
        )
        assertTrue(activity.findViewById<View>(R.id.presetSaveButton).isEnabled)

        duration.onItemClickListener?.onItemClick(null, null, VideoDuration.presets.indexOf(20), 20L)
        assertEquals("Trip defaults", preset.text.toString())
    }

    @After
    fun tearDown() {
        if (::controller.isInitialized) controller.close()
        store.clear()
        VideoExportStateStore(context).clear()
        VideoExportRequestStore(context).clear()
        PendingVideoExportRequestStore(context).clear()
        VideoExportCoordinator.resetForTest()
        timelineSourceStore.clearForTest()
        context.getSharedPreferences("video-presets", Context.MODE_PRIVATE).edit().clear().commit()
        context.getSystemService(NotificationManager::class.java).deleteNotificationChannel(testNotificationChannel)
    }

    @Test
    fun savedCreationAppearsAfterActivityRestart() {
        store.upsert(
            VideoRecord(
                uri = "content://example/video",
                title = "2026 Mina's Timeline",
                fileName = "timeline.mp4",
                createdAtMillis = 1_786_900_000_000L,
                durationSeconds = 30,
                startYear = 2026,
                startMonth = 1,
                endYear = 2026,
                endMonth = 12,
            ),
        )

        val activity = launchActivity()
        val list = activity.findViewById<LinearLayout>(R.id.videosList)

        assertEquals(1, list.childCount)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.emptyVideosText).visibility)
        assertEquals(
            "2026 Mina's Timeline",
            list.getChildAt(0).findViewById<android.widget.TextView>(R.id.videoTitle).text.toString(),
        )
    }

    @Test
    fun removeFromListDoesNotRequireTheVideoFileToBeDeletable() {
        val record = VideoRecord(
            uri = "content://missing/video",
            title = "Missing video",
            fileName = "missing.mp4",
            createdAtMillis = 1_786_900_000_000L,
            durationSeconds = 30,
        )
        store.upsert(record)
        val activity = launchActivity()
        val card = activity.findViewById<LinearLayout>(R.id.videosList).getChildAt(0)

        card.findViewById<View>(R.id.videoMoreButton).performClick()
        val dialog = ShadowDialog.getLatestDialog() as AlertDialog
        assertEquals(activity.getString(R.string.remove_from_list), dialog.listView.adapter.getItem(3))
        dialog.listView.performItemClick(null, 3, 3L)

        assertTrue(store.list().isEmpty())
    }

    @Test
    fun undoingRemoveFromListPreservesTheCachedThumbnail() {
        val uri = Uri.parse("content://example/undo-thumbnail")
        val record = VideoRecord(
            uri = uri.toString(),
            title = "Undo thumbnail",
            fileName = "undo-thumbnail.mp4",
            createdAtMillis = 1_786_900_000_000L,
            durationSeconds = 30,
        )
        val media = VideoMedia(context)
        val overview = Bitmap.createBitmap(64, 64, Bitmap.Config.ARGB_8888).apply {
            eraseColor(android.graphics.Color.BLUE)
        }
        media.saveGeneratedOverview(uri, overview)
        overview.recycle()
        store.upsert(record)

        try {
            val activity = launchActivity()
            val snackbar = activity.removeVideoForTest(record)

            assertNotNull(media.loadThumbnail(uri))
            snackbar.view.findViewById<View>(com.google.android.material.R.id.snackbar_action).performClick()
            shadowOf(Looper.getMainLooper()).idle()

            assertTrue(store.list().any { it.uri == record.uri })
            assertNotNull(media.loadThumbnail(uri))
        } finally {
            media.deleteThumbnail(uri)
            media.deleteOverview(uri)
        }
    }

    @Test
    @Config(sdk = [28])
    fun latestLegacyDestinationPreparationWinsAndKeepsItsNonEmptyJourney() {
        val activity = launchActivity()
        val first = pendingDestinationRequest("First", 37.5)
        val second = pendingDestinationRequest("Second", 35.7)

        activity.queuePendingVideoDestinationForTest(first, "first.mp4")
        activity.queuePendingVideoDestinationForTest(second, "second.mp4")

        waitUntil {
            activity.hasPendingExportDestinationForTest() &&
                PendingVideoExportRequestStore(context).load()?.title == second.title
        }
        val restored = requireNotNull(PendingVideoExportRequestStore(context).load())
        assertEquals(second.journey.points, restored.journey.points)
        val pickerIntent = shadowOf(activity).nextStartedActivity
        assertEquals(Intent.ACTION_CREATE_DOCUMENT, pickerIntent.action)
        assertEquals("second.mp4", pickerIntent.getStringExtra(Intent.EXTRA_TITLE))
        assertEquals(null, shadowOf(activity).nextStartedActivity)
    }

    @Test
    fun activityResultSideStateSurvivesRecreationWithoutBundlingTheExportRequest() {
        val request = pendingDestinationRequest("Pending video", 37.5)
        val overview = Uri.parse("content://videos/overview-source")
        val copy = Uri.parse("content://videos/copy-source")
        val activity = launchActivity()
        PendingVideoExportRequestStore(context).save(request)
        setPrivateField(activity, "pendingExportDestination", true)
        setPrivateField(activity, "pendingOverviewVideoUri", overview)
        setPrivateField(activity, "pendingVideoCopyUri", copy)

        controller.recreate()
        val recreated = controller.get()

        assertTrue(recreated.hasPendingExportDestinationForTest())
        assertEquals(overview, recreated.pendingOverviewVideoUriForTest())
        assertEquals(copy, recreated.pendingVideoCopyUriForTest())
        val restoredRequest = requireNotNull(PendingVideoExportRequestStore(context).load())
        assertEquals(request.outputUri, restoredRequest.outputUri)
        assertEquals(request.title, restoredRequest.title)
        assertEquals(request.durationSeconds, restoredRequest.durationSeconds)
        assertEquals(request.period, restoredRequest.period)

        recreated.cancelPendingVideoDestinationForTest()
        waitUntil { PendingVideoExportRequestStore(context).load() == null }
    }

    @Test
    fun destinationDeliveredDuringRestoredRequestLoadSurvivesAnotherRecreation() {
        val request = pendingDestinationRequest("Restored destination", 37.5)
        val destination = Uri.parse("content://documents/restored-destination.mp4")
        val activity = launchActivity()
        activity.queuePendingVideoDestinationForTest(request, "restored-destination.mp4")
        waitUntil { activity.hasPendingExportDestinationForTest() }

        controller.recreate()
        var recreated = controller.get()
        // Hold the synchronized store read so this exercises recreation during loading,
        // regardless of how quickly the IO dispatcher runs on the test machine.
        val storeLazy = MainActivity::class.java.getDeclaredField("pendingVideoExportRequestStore\$delegate")
            .apply { isAccessible = true }.get(recreated) as Lazy<*>
        val pendingStore = requireNotNull(storeLazy.value)
        val readLock = PendingVideoExportRequestStore::class.java.getDeclaredField("delegate")
            .apply { isAccessible = true }.get(pendingStore)
        synchronized(readLock) {
            recreated.deliverPendingVideoDestinationForTest(destination)
            assertEquals(destination, recreated.pendingExportDestinationUriForTest())
            controller.recreate()
        }
        recreated = controller.get()
        waitUntil { VideoExportRequestStore(context).load()?.outputUri == destination.toString() }

        assertEquals(false, recreated.hasPendingExportDestinationForTest())
        assertEquals(null, recreated.pendingExportDestinationUriForTest())
    }

    @Test
    fun cancellingDestinationPickerKeepsAResumableFailedExportRequest() {
        val resumable = VideoExportRequest(
            outputUri = "content://documents/failed-export.mp4",
            journey = Journey.from(emptyList(), 2026),
            title = "Failed export",
            durationSeconds = 30,
        )
        val pending = resumable.copy(outputUri = "", title = "New export")
        VideoExportRequestStore(context).save(resumable)
        val activity = launchActivity()
        PendingVideoExportRequestStore(context).save(pending)
        setPrivateField(activity, "pendingExportDestination", true)

        activity.cancelPendingVideoDestinationForTest()

        assertEquals(resumable.outputUri, VideoExportRequestStore(context).load()?.outputUri)
        assertEquals(null, PendingVideoExportRequestStore(context).load())
    }

    @Test
    fun cancellingDestinationPickerClearsSensitiveRequestBeforeActivityDestroy() {
        val request = pendingDestinationRequest("Cancelled export", 37.5)
        val activity = launchActivity()
        PendingVideoExportRequestStore(context).save(request)
        setPrivateField(activity, "pendingExportDestination", true)

        activity.cancelPendingVideoDestinationForTest()
        controller.pause().stop().destroy()

        assertEquals(null, PendingVideoExportRequestStore(context).load())
    }

    @Test
    fun projectAssociatedLibraryVideoUsesTheSharedThumbnailBinder() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        val project = TripsStore(context).create(
            title = "Bohol",
            start = LocalDate.parse("2026-07-01"),
            end = LocalDate.parse("2026-07-05"),
            kind = TripKind.TRIP,
        )
        val file = File.createTempFile("project-video", ".mp4", context.cacheDir)
        val uri = Uri.fromFile(file)
        val media = VideoMedia(context)
        val overview = Bitmap.createBitmap(64, 64, Bitmap.Config.ARGB_8888)
        overview.eraseColor(android.graphics.Color.CYAN)
        media.saveGeneratedOverview(uri, overview)
        overview.recycle()
        store.upsert(
            VideoRecord(
                uri = uri.toString(),
                title = "Bohol video",
                fileName = file.name,
                createdAtMillis = 1_786_900_000_000L,
                durationSeconds = 20,
                projectId = project.id,
            ),
        )

        try {
            val activity = launchActivity()
            val card = activity.window.decorView.findViewWithTag<View>(uri.toString())
            assertNotNull(card)
            waitUntil { card!!.findViewById<android.widget.ImageView>(R.id.videoThumbnail).paddingLeft == 0 }
            assertNotNull(card!!.findViewById<android.widget.ImageView>(R.id.videoThumbnail).drawable)
        } finally {
            media.deleteThumbnail(uri)
            media.deleteOverview(uri)
            file.delete()
            TripsStore(context).remove(project.id)
        }
    }

    @Test
    fun checkForUpdatesOpensConfiguredDistributionPage() {
        val activity = launchActivity()
        activity.findViewById<View>(R.id.checkUpdatesButton).performClick()

        val intent = shadowOf(activity).nextStartedActivity
        assertNotNull(intent)
        assertEquals(Intent.ACTION_VIEW, intent.action)
        assertEquals(
            BuildConfig.UPDATE_URL,
            intent.dataString,
        )
    }

    @Test
    fun firstTimelineLoadShowsMapPrivacyDisclosure() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        val activity = launchActivity()
        activity.findViewById<View>(R.id.importButton).performClick()

        val dialog = ShadowDialog.getLatestDialog()
        assertNotNull(dialog)
        assertEquals(true, dialog.isShowing)
        assertEquals(
            activity.getString(R.string.map_privacy_message),
            dialog.findViewById<android.widget.TextView>(android.R.id.message)?.text?.toString(),
        )
    }

    @Test
    fun firstTimelineDisclosureLinksToTheFullPrivacyPolicy() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        val activity = launchActivity()
        activity.findViewById<View>(R.id.importButton).performClick()

        val dialog = ShadowDialog.getLatestDialog() as AlertDialog
        dialog.getButton(android.content.DialogInterface.BUTTON_NEUTRAL).performClick()
        shadowOf(Looper.getMainLooper()).idle()

        val intent = shadowOf(activity).nextStartedActivity
        assertEquals(Intent.ACTION_VIEW, intent.action)
        assertEquals(
            "https://github.com/mahlernim/google-timeline-visualizer/blob/main/docs/privacy.md",
            intent.dataString,
        )
    }

    @Test
    fun emptyTimelineExplainsThatTimelineMayNotHaveBeenEnabled() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        acceptPrivacyDisclosure()
        val empty = File.createTempFile("empty-timeline", ".json", context.cacheDir)
        try {
            val activity = launchActivity(Intent(Intent.ACTION_VIEW, Uri.fromFile(empty)))
            waitUntil { activity.findViewById<View>(R.id.loadingGroup).visibility == View.GONE }

            assertEquals(
                activity.getString(R.string.timeline_error_no_locations),
                activity.findViewById<TextView>(R.id.statusText).text.toString(),
            )
        } finally {
            empty.delete()
        }
    }

    @Test
    fun privacyPolicyOpensPublicEnglishPolicy() {
        val activity = launchActivity()
        activity.findViewById<View>(R.id.privacyPolicyButton).performClick()

        val intent = shadowOf(activity).nextStartedActivity
        assertEquals(Intent.ACTION_VIEW, intent.action)
        assertEquals(
            "https://github.com/mahlernim/google-timeline-visualizer/blob/main/docs/privacy.md",
            intent.dataString,
        )
    }

    @Test
    fun restorationHelpOpensPublicEnglishGuide() {
        val activity = launchActivity()
        activity.findViewById<View>(R.id.restoreTimelineHelpLink).performClick()

        val intent = shadowOf(activity).nextStartedActivity
        assertEquals(Intent.ACTION_VIEW, intent.action)
        assertEquals(MainActivity.restoreGuideUrl("en"), intent.dataString)
    }

    @Test
    fun restorationGuideHasLocalizedUrlsAndEnglishFallback() {
        assertTrue(MainActivity.restoreGuideUrl("ko").endsWith("restore-google-maps-timeline.ko.md"))
        assertTrue(MainActivity.restoreGuideUrl("ja").endsWith("restore-google-maps-timeline.ja.md"))
        assertTrue(MainActivity.restoreGuideUrl("id").endsWith("restore-google-maps-timeline.id.md"))
        assertTrue(MainActivity.restoreGuideUrl("in").endsWith("restore-google-maps-timeline.id.md"))
        assertTrue(MainActivity.restoreGuideUrl("ms").endsWith("restore-google-maps-timeline.ms.md"))
        assertTrue(MainActivity.restoreGuideUrl("fr").endsWith("restore-google-maps-timeline.md"))
    }

    @Test
    fun privacyPolicyHasLocalizedUrlsAndEnglishFallback() {
        assertTrue(MainActivity.privacyPolicyUrl("en").endsWith("docs/privacy.md"))
        assertTrue(MainActivity.privacyPolicyUrl("ko").endsWith("docs/privacy.ko.md"))
        assertTrue(MainActivity.privacyPolicyUrl("ja").endsWith("docs/privacy.ja.md"))
        assertTrue(MainActivity.privacyPolicyUrl("id").endsWith("docs/privacy.id.md"))
        assertTrue(MainActivity.privacyPolicyUrl("in").endsWith("docs/privacy.id.md"))
        assertTrue(MainActivity.privacyPolicyUrl("ms").endsWith("docs/privacy.ms.md"))
        assertTrue(MainActivity.privacyPolicyUrl("fr").endsWith("docs/privacy.md"))
    }

    @Test
    @Config(sdk = [35], qualifiers = "ja-w360dp-h640dp-xxhdpi")
    fun restorationLinkFitsTheSmallestJapaneseLayout() {
        val activity = launchActivity()
        val root = activity.window.decorView
        val width = activity.resources.displayMetrics.widthPixels
        val height = activity.resources.displayMetrics.heightPixels
        root.measure(
            View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY),
            View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY),
        )
        root.layout(0, 0, width, height)
        val link = activity.findViewById<TextView>(R.id.restoreTimelineHelpLink)

        assertEquals(View.VISIBLE, link.visibility)
        assertTrue(link.measuredWidth <= width)
        assertTrue(link.lineCount <= 2)
    }

    @Test
    fun longCreationListStartsCompactAndCanExpand() {
        repeat(4) { index ->
            store.upsert(
                VideoRecord(
                    uri = "content://example/video/$index",
                    title = "Video $index",
                    fileName = "video-$index.mp4",
                    createdAtMillis = index.toLong(),
                    durationSeconds = 30,
                ),
            )
        }

        val activity = launchActivity()
        val list = activity.findViewById<LinearLayout>(R.id.videosList)
        val showAll = activity.findViewById<View>(R.id.showAllVideosButton)

        assertEquals(3, list.childCount)
        assertEquals(View.VISIBLE, showAll.visibility)
        showAll.performClick()
        assertEquals(4, list.childCount)
    }

    @Test
    fun leavingActivityDoesNotCancelRunningVideoCreation() {
        launchActivity()
        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(status = VideoExportStatus.RUNNING, startedAtMillis = 123L),
        )

        controller.pause().stop().destroy()

        assertEquals(VideoExportStatus.RUNNING, VideoExportStateStore(context).load().status)
    }

    @Test
    fun durationMenuOffersPresetsAndCustomChoice() {
        val activity = launchActivity()
        val dropdown = activity.findViewById<AutoCompleteTextView>(R.id.durationDropdown)
        val values = (0 until dropdown.adapter.count).map { dropdown.adapter.getItem(it).toString() }

        assertEquals(
            listOf(10, 15, 20, 30, 45, 60).map {
                activity.resources.getQuantityString(R.plurals.duration_seconds, it, it)
            } + activity.getString(R.string.custom_duration),
            values,
        )
    }

    @Test
    fun customDurationRejectsInvalidInputWithoutClosingAndAcceptsFiveMinutes() {
        val activity = launchActivity()
        openCustomDurationDialog(activity)
        val dialog = ShadowDialog.getLatestDialog() as AlertDialog
        val input = dialog.findViewById<TextView>(R.id.customDurationInput)!!

        input.text = "301"
        dialog.getButton(android.content.DialogInterface.BUTTON_POSITIVE).performClick()
        assertTrue(dialog.isShowing)
        assertEquals(30, activity.selectedDurationSeconds())

        input.text = "300"
        dialog.getButton(android.content.DialogInterface.BUTTON_POSITIVE).performClick()
        assertTrue(!dialog.isShowing)
        assertEquals(300, activity.selectedDurationSeconds())
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.durationWarningText).visibility)
    }

    @Test
    fun cancellingCustomDurationRestoresThePreviousValue() {
        val activity = launchActivity()
        openCustomDurationDialog(activity)
        val dialog = ShadowDialog.getLatestDialog() as AlertDialog

        dialog.getButton(android.content.DialogInterface.BUTTON_NEGATIVE).performClick()

        assertEquals(30, activity.selectedDurationSeconds())
        assertEquals(
            activity.resources.getQuantityString(R.plurals.duration_seconds, 30, 30),
            activity.findViewById<AutoCompleteTextView>(R.id.durationDropdown).text.toString(),
        )
    }

    @Test
    fun settingsShowTheRequestedVideoDefaults() {
        val activity = launchActivity()
        activity.findViewById<View>(R.id.navigationSettings).performClick()
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.settingsScreen).visibility)
        assertEquals(
            activity.getString(R.string.map_view_wide),
            activity.findViewById<AutoCompleteTextView>(R.id.cameraMovementDropdown).text.toString(),
        )
        assertEquals(View.GONE, activity.findViewById<View>(R.id.tripDetectionInputLayout).visibility)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.localFramingInputLayout).visibility)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.longTripInputLayout).visibility)
        assertEquals(
            activity.getString(R.string.preset_resolution_selected, 480, 480, 480),
            activity.findViewById<AutoCompleteTextView>(R.id.videoQualityDropdown).text.toString(),
        )
        assertEquals(
            activity.getString(R.string.frame_rate_value, 30),
            activity.findViewById<AutoCompleteTextView>(R.id.frameRateDropdown).text.toString(),
        )
        assertEquals(
            activity.getString(R.string.aspect_square),
            activity.findViewById<AutoCompleteTextView>(R.id.aspectRatioDropdown).text.toString(),
        )
        assertEquals(
            activity.getString(R.string.distance_unit_kilometers),
            activity.findViewById<AutoCompleteTextView>(R.id.distanceUnitDropdown).text.toString(),
        )
        assertEquals(2, activity.findViewById<AutoCompleteTextView>(R.id.distanceUnitDropdown).adapter.count)
        assertTrue(
            !activity.findViewById<com.google.android.material.materialswitch.MaterialSwitch>(
                R.id.simplifyRouteDetailSwitch,
            ).isChecked,
        )
        val languageNames = listOf(
            R.string.language_name_en, R.string.language_name_ko, R.string.language_name_ja,
            R.string.language_name_zh_cn, R.string.language_name_zh_tw, R.string.language_name_es,
            R.string.language_name_fr, R.string.language_name_de, R.string.language_name_pt_br,
            R.string.language_name_id, R.string.language_name_vi, R.string.language_name_ms,
        )
        val resolvedLanguage = AppLanguage.selectionIndex(
            "",
            android.content.res.Resources.getSystem().configuration.locales.toLanguageTags(),
        )
        assertEquals(activity.getString(languageNames[resolvedLanguage]), activity.findViewById<AutoCompleteTextView>(R.id.languageDropdown).text.toString())
        assertEquals(12, activity.findViewById<AutoCompleteTextView>(R.id.languageDropdown).adapter.count)
        assertEquals(
            activity.getString(R.string.app_version, BuildConfig.VERSION_NAME, BuildConfig.VERSION_CODE),
            activity.findViewById<TextView>(R.id.versionText).text.toString(),
        )
    }

    @Test
    @Config(sdk = [35], qualifiers = "ms-rMY")
    fun freshMalayMalaysiaLaunchShowsBahasaMelayuInSettings() {
        val systemConfig = android.content.res.Resources.getSystem().configuration
        val originalLocales = systemConfig.locales
        try {
            systemConfig.setLocales(android.os.LocaleList(java.util.Locale.forLanguageTag("ms-MY")))
            val activity = launchActivity()
            activity.findViewById<View>(R.id.navigationSettings).performClick()
            assertEquals(
                "Bahasa Melayu",
                activity.findViewById<AutoCompleteTextView>(R.id.languageDropdown).text.toString(),
            )
            assertEquals(12, activity.findViewById<AutoCompleteTextView>(R.id.languageDropdown).adapter.count)
        } finally {
            systemConfig.setLocales(originalLocales)
        }
    }

    @Test
    fun closeUpMapViewUsesBalancedTripDetectionAndCloseLocalFraming() {
        val activity = launchActivity()
        activity.findViewById<View>(R.id.navigationSettings).performClick()

        activity.findViewById<AutoCompleteTextView>(R.id.cameraMovementDropdown)
            .onItemClickListener?.onItemClick(null, null, CameraMovement.CLOSE_UP.ordinal, 3L)

        assertEquals(
            activity.getString(R.string.map_view_close_up),
            activity.findViewById<AutoCompleteTextView>(R.id.cameraMovementDropdown).text.toString(),
        )
        assertEquals(
            activity.getString(R.string.trip_detection_balanced),
            activity.findViewById<AutoCompleteTextView>(R.id.tripDetectionDropdown).text.toString(),
        )
        assertEquals(
            activity.getString(R.string.local_framing_close),
            activity.findViewById<AutoCompleteTextView>(R.id.localFramingDropdown).text.toString(),
        )
    }

    @Test
    fun cameraPreparationFailureIsReportedAsAPreviewProblem() {
        val activity = launchActivity()
        val timelineView = activity.findViewById<TimelineView>(R.id.timelineView)

        timelineView.onCameraPreparationFailed?.invoke(IllegalStateException("test failure"))

        assertEquals(
            activity.getString(R.string.preview_preparation_failed),
            activity.findViewById<TextView>(R.id.statusText).text.toString(),
        )
    }

    @Test
    fun zeroCustomFrameRateShowsErrorAndKeepsDialogOpen() {
        val activity = launchActivity()
        activity.findViewById<View>(R.id.navigationSettings).performClick()
        val frameRate = activity.findViewById<AutoCompleteTextView>(R.id.frameRateDropdown)
        frameRate.onItemClickListener?.onItemClick(null, null, 3, 3)
        val dialog = ShadowDialog.getLatestDialog() as AlertDialog
        val input = dialog.findViewById<TextView>(R.id.customFrameRateInput)!!
        input.text = "0"
        dialog.getButton(android.content.DialogInterface.BUTTON_POSITIVE).performClick()
        assertTrue(dialog.isShowing)
        val layout = input.parent.parent as com.google.android.material.textfield.TextInputLayout
        assertEquals(
            activity.getString(R.string.custom_frame_rate_range, 15, 240),
            layout.error.toString(),
        )
        input.text = "30"
        dialog.getButton(android.content.DialogInterface.BUTTON_POSITIVE).performClick()
        assertTrue(!dialog.isShowing)
    }

    @Test
    fun settingsKeepCommonRatesSimpleAndAcceptFractionalCustomRates() {
        val activity = launchActivity()
        activity.findViewById<View>(R.id.navigationSettings).performClick()
        val resolution = activity.findViewById<AutoCompleteTextView>(R.id.videoQualityDropdown)
        val frameRate = activity.findViewById<AutoCompleteTextView>(R.id.frameRateDropdown)

        resolution.onItemClickListener?.onItemClick(null, null, 4, 4)
        assertEquals(4, frameRate.adapter.count)
        frameRate.onItemClickListener?.onItemClick(null, null, 3, 3)
        val dialog = ShadowDialog.getLatestDialog() as AlertDialog
        dialog.findViewById<TextView>(R.id.customFrameRateInput)!!.text = "119.88"
        dialog.getButton(android.content.DialogInterface.BUTTON_POSITIVE).performClick()

        assertEquals(
            activity.getString(R.string.preset_resolution_selected, 2160, 2160, 2160),
            resolution.text.toString(),
        )
        assertEquals(activity.getString(R.string.custom_frame_rate_selected, "119.88"), frameRate.text.toString())
        assertEquals(2160, CameraSettingsPreferences(context).load().activeVideoFormat.width)
        assertEquals(FrameRate.of(120_000, 1_001), CameraSettingsPreferences(context).load().activeVideoFormat.frameRate)
    }

    @Test
    fun customFrameRateDialogAcceptsCommaTypingAndPasteAndRejectsMalformedCommaInput() {
        val activity = launchActivity()
        activity.findViewById<View>(R.id.navigationSettings).performClick()
        val frameRate = activity.findViewById<AutoCompleteTextView>(R.id.frameRateDropdown)

        // Typed comma input
        frameRate.onItemClickListener?.onItemClick(null, null, 3, 3)
        val typeDialog = ShadowDialog.getLatestDialog() as AlertDialog
        val typeInput = typeDialog.findViewById<com.google.android.material.textfield.TextInputEditText>(R.id.customFrameRateInput)!!
        assertEquals(InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL, typeInput.inputType)
        assertEquals(1, typeInput.maxLines)
        assertTrue(typeInput.keyListener is DigitsKeyListener)
        typeInput.editableText!!.replace(0, typeInput.editableText!!.length, "29,97")
        assertEquals("29,97", typeInput.text.toString())
        typeDialog.getButton(android.content.DialogInterface.BUTTON_POSITIVE).performClick()
        assertTrue(!typeDialog.isShowing)
        assertEquals(FrameRate.of(30_000, 1_001), CameraSettingsPreferences(context).load().activeVideoFormat.frameRate)
        assertEquals(activity.getString(R.string.custom_frame_rate_selected, "29.97"), frameRate.text.toString())

        // Pasted comma input
        val clipboard = activity.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText("fps", "23,976"))
        frameRate.onItemClickListener?.onItemClick(null, null, 3, 3)
        val pasteDialog = ShadowDialog.getLatestDialog() as AlertDialog
        val pasteInput = pasteDialog.findViewById<com.google.android.material.textfield.TextInputEditText>(R.id.customFrameRateInput)!!
        pasteInput.selectAll()
        assertTrue(pasteInput.onTextContextMenuItem(android.R.id.paste))
        assertEquals("23,976", pasteInput.text.toString())
        pasteDialog.getButton(android.content.DialogInterface.BUTTON_POSITIVE).performClick()
        assertTrue(!pasteDialog.isShowing)
        assertEquals(FrameRate.of(24_000, 1_001), CameraSettingsPreferences(context).load().activeVideoFormat.frameRate)
        assertEquals(activity.getString(R.string.custom_frame_rate_selected, "23.976"), frameRate.text.toString())

        // Malformed comma input keeps dialog open with range error
        frameRate.onItemClickListener?.onItemClick(null, null, 3, 3)
        val invalidDialog = ShadowDialog.getLatestDialog() as AlertDialog
        val invalidInput = invalidDialog.findViewById<com.google.android.material.textfield.TextInputEditText>(R.id.customFrameRateInput)!!
        invalidInput.editableText!!.replace(0, invalidInput.editableText!!.length, "29,97,1")
        invalidDialog.getButton(android.content.DialogInterface.BUTTON_POSITIVE).performClick()
        assertTrue(invalidDialog.isShowing)
        val layout = invalidInput.parent.parent as com.google.android.material.textfield.TextInputLayout
        assertEquals(
            activity.getString(R.string.custom_frame_rate_range, 15, 240),
            layout.error.toString(),
        )
        invalidDialog.dismiss()
    }

    @Test
    fun bitrateCappedEncoderExplainsAdaptationKeepsSavedFormatAndConfiguresAdaptedBitrate() {
        val uhd = dev.mahlernim.timelinevisualizer.render.ExportFormatSettings(2160, 30)
            .format(dev.mahlernim.timelinevisualizer.render.VideoAspectRatio.LANDSCAPE)
        val cappedProfile = dev.mahlernim.timelinevisualizer.export.EncoderProfile(
            name = "capped.avc",
            hardwareAccelerated = true,
            widthRange = 240..3840,
            heightRange = 240..3840,
            widthAlignment = 2,
            heightAlignment = 2,
            bitrateRange = 1_000_000..15_000_000,
            maxFrameRateFor = { _, _ -> 60.0 },
            colorFormats = setOf(android.media.MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Planar),
        )
        val supported = dev.mahlernim.timelinevisualizer.export.VideoEncoderSupport
            .select(uhd, listOf(cappedProfile)) as dev.mahlernim.timelinevisualizer.export.EncoderSupport.Supported
        val mediaFormat = dev.mahlernim.timelinevisualizer.export.VideoEncoderSupport.createMediaFormat(uhd, supported)
        assertEquals(15_000_000, mediaFormat.getInteger(android.media.MediaFormat.KEY_BIT_RATE))

        val activity = launchActivity()
        activity.videoEncoderProfilesOverride = listOf(cappedProfile)
        activity.findViewById<View>(R.id.navigationSettings).performClick()
        val resolution = activity.findViewById<AutoCompleteTextView>(R.id.videoQualityDropdown)
        resolution.onItemClickListener?.onItemClick(null, null, 4, 4)

        val warning = activity.findViewById<TextView>(R.id.videoFormatWarningText)
        assertEquals(View.VISIBLE, warning.visibility)
        assertTrue(warning.text.toString().contains("15"))
        assertTrue(warning.text.toString().contains("2160"))
        assertEquals(2160, CameraSettingsPreferences(context).load().effectiveExportFormat.shortEdge)
        assertEquals(FrameRate.of(30), CameraSettingsPreferences(context).load().effectiveExportFormat.frameRate)

        val status = dev.mahlernim.timelinevisualizer.export.resolveVideoFormatStatus(activity, uhd, listOf(cappedProfile))
        assertTrue(status.supported)
        assertTrue(status.message!!.contains("15"))

        val unsupportedProfile = cappedProfile.copy(widthRange = 240..720, heightRange = 240..720)
        val unsupported = dev.mahlernim.timelinevisualizer.export.resolveVideoFormatStatus(
            activity,
            uhd,
            listOf(unsupportedProfile),
        )
        assertEquals(false, unsupported.supported)
        assertEquals(
            activity.getString(R.string.format_not_supported_with_rate, uhd.width, uhd.height, uhd.frameRate),
            unsupported.message,
        )
    }

    @Test
    fun fallbackEncoderBitrateReductionAppearsDuringAndAfterExportEvenWithoutInitialWarning() {
        val uhd = dev.mahlernim.timelinevisualizer.render.ExportFormatSettings(2160, 30)
            .format(dev.mahlernim.timelinevisualizer.render.VideoAspectRatio.LANDSCAPE)
        val fullProfile = dev.mahlernim.timelinevisualizer.export.EncoderProfile(
            name = "hw.full",
            hardwareAccelerated = true,
            widthRange = 240..3840,
            heightRange = 240..3840,
            widthAlignment = 2,
            heightAlignment = 2,
            bitrateRange = 1_000_000..60_000_000,
            maxFrameRateFor = { _, _ -> 60.0 },
            colorFormats = setOf(android.media.MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Planar),
        )
        val cappedProfile = fullProfile.copy(name = "hw.capped", bitrateRange = 1_000_000..12_000_000)

        val initialStatus = dev.mahlernim.timelinevisualizer.export.resolveVideoFormatStatus(
            context,
            uhd,
            listOf(fullProfile, cappedProfile),
        )
        assertTrue(initialStatus.supported)
        assertEquals(null, initialStatus.message)

        val activity = launchActivity()
        val running = VideoExportSnapshot(
            status = VideoExportStatus.RUNNING,
            progress = ExportProgress(0.5f, ExportPhase.CREATING_VIDEO, 5, 10, 12_000_000, uhd.bitrate),
            startedAtMillis = 1L,
            effectiveBitrate = 12_000_000,
            requestedBitrate = uhd.bitrate,
        )
        VideoExportCoordinator.publish(context, running, persist = false)
        shadowOf(Looper.getMainLooper()).idle()
        assertTrue(activity.findViewById<TextView>(R.id.exportTrayStatusText).text.toString().contains("12"))
        assertTrue(activity.findViewById<TextView>(R.id.statusText).text.toString().contains("12"))

        val completed = VideoExportSnapshot(
            status = VideoExportStatus.COMPLETE,
            progress = ExportProgress(1f, ExportPhase.COMPLETE, 1, 1, 12_000_000, uhd.bitrate),
            startedAtMillis = 1L,
            effectiveBitrate = 12_000_000,
            requestedBitrate = uhd.bitrate,
        )
        VideoExportCoordinator.publish(context, completed, persist = false)
        shadowOf(Looper.getMainLooper()).idle()
        assertTrue(activity.findViewById<TextView>(R.id.exportTrayStatusText).text.toString().contains("12"))
        assertTrue(activity.findViewById<TextView>(R.id.statusText).text.toString().contains("12"))
    }

    @Test
    fun milesOverrideUpdatesSettingsSummaryAndPreviewRendering() {
        val activity = launchActivity()
        activity.findViewById<View>(R.id.navigationSettings).performClick()
        val dropdown = activity.findViewById<AutoCompleteTextView>(R.id.distanceUnitDropdown)

        dropdown.onItemClickListener?.onItemClick(null, null, 1, 0L)

        assertEquals(activity.getString(R.string.distance_unit_miles), dropdown.text.toString())
        assertEquals(DistanceUnitPreference.MILES, DistanceUnitPreferences(activity).load())
        assertEquals("mi", activity.findViewById<TimelineView>(R.id.timelineView).renderText.distanceUnit)
        assertEquals(
            DistanceUnit.MILES.kilometersMultiplier,
            activity.findViewById<TimelineView>(R.id.timelineView).renderText.distanceScale,
            0.0,
        )
        val journey = Journey.from(
            listOf(
                GeoPoint(Instant.parse("2026-01-01T00:00:00Z"), 37.5, 127.0),
                GeoPoint(Instant.parse("2026-02-01T00:00:00Z"), 35.1, 129.0),
            ),
            2026,
        )
        assertTrue(activity.selectedPeriodSummary(journey).contains(" mi "))

        activity.findViewById<View>(R.id.resetAdvancedSettingsButton).performClick()

        assertEquals(DistanceUnitPreference.MILES, DistanceUnitPreferences(activity).load())
        assertEquals(activity.getString(R.string.distance_unit_miles), dropdown.text.toString())
    }

    @Test
    fun selectingLanguageUsesTheVisibleIndexAndPersistsTheAppLocale() {
        val activity = launchActivity()
        activity.findViewById<View>(R.id.navigationSettings).performClick()
        val dropdown = activity.findViewById<AutoCompleteTextView>(R.id.languageDropdown)

        dropdown.onItemClickListener?.onItemClick(null, null, 9, 0L)

        assertEquals("id", AppCompatDelegate.getApplicationLocales().toLanguageTags())
    }

    @Test
    fun portraitFormatUpdatesTheStoredSettingAndPreviewShape() {
        val activity = launchActivity()
        activity.findViewById<View>(R.id.navigationSettings).performClick()
        val dropdown = activity.findViewById<AutoCompleteTextView>(R.id.aspectRatioDropdown)

        dropdown.onItemClickListener?.onItemClick(null, null, 1, 0L)

        assertEquals(activity.getString(R.string.aspect_portrait), dropdown.text.toString())
        assertEquals(VideoQuality.PORTRAIT_480, CameraSettingsPreferences(activity).load().videoQuality)
        assertEquals(
            VideoQuality.PORTRAIT_480.aspectRatio,
            activity.findViewById<TimelineView>(R.id.timelineView).previewAspectRatio,
            0.001f,
        )
    }

    @Test
    fun exactDateRangeIsOptionalAndRevealsItsSelector() {
        val activity = launchActivity()
        val button = activity.findViewById<View>(R.id.exactDateRangeButton)

        assertEquals(View.GONE, button.visibility)
        activity.findViewById<View>(R.id.exactDateSwitch).performClick()
        assertEquals(View.VISIBLE, button.visibility)
    }

    @Test
    fun deleteAllLibraryContentRequiresConfirmation() {
        store.upsert(
            VideoRecord(
                uri = "content://example/video",
                title = "Trip",
                fileName = "trip.mp4",
                createdAtMillis = 1L,
                durationSeconds = 30,
            ),
        )
        val activity = launchActivity()
        val deleteAll = activity.findViewById<View>(R.id.deleteAllVideosButton)

        assertEquals(View.VISIBLE, deleteAll.visibility)
        deleteAll.performClick()

        val dialog = ShadowDialog.getLatestDialog()
        assertTrue(dialog.isShowing)
        assertEquals(
            activity.getString(R.string.delete_all_library_title),
            dialog.findViewById<TextView>(com.google.android.material.R.id.alertTitle).text.toString(),
        )
    }

    @Test
    fun missingRememberedDocumentIsClearedAndLoadingStateAlwaysEnds() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        val missing = Uri.fromFile(File(context.cacheDir, "missing-timeline.json"))
        assertTrue(timelineSourceStore.replace(missing))
        acceptPrivacyDisclosure()

        val activity = launchActivity()
        waitUntil { timelineSourceStore.load() == null }

        assertEquals(View.GONE, activity.findViewById<View>(R.id.loadingGroup).visibility)
        assertEquals(true, activity.findViewById<View>(R.id.importButton).isEnabled)
        assertEquals(
            activity.getString(R.string.timeline_file_unavailable),
            activity.findViewById<android.widget.TextView>(R.id.statusText).text.toString(),
        )
    }

    @Test
    fun interruptedRememberedImportStopsAutomaticRetryAndRequestsReselection() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        val interrupted = Uri.parse("content://example/large-timeline.json")
        assertTrue(timelineSourceStore.replace(interrupted))
        assertTrue(timelineSourceStore.beginImport(interrupted))
        acceptPrivacyDisclosure()

        val activity = launchActivity()
        activity.findViewById<View>(R.id.navigationCreate).performClick()

        assertEquals(null, timelineSourceStore.load())
        assertEquals(null, timelineSourceStore.importInProgress())
        assertEquals(View.GONE, activity.findViewById<View>(R.id.loadingGroup).visibility)
        assertEquals(
            activity.getString(R.string.timeline_file_unavailable),
            activity.findViewById<TextView>(R.id.statusText).text.toString(),
        )
    }

    @Test
    @Config(sdk = [35], qualifiers = "en-rUS-w360dp-h640dp-xxhdpi")
    fun compactEnglishButtonsRemainSingleLine() = assertCompactButtons()

    @Test
    @Config(sdk = [35], qualifiers = "ko-rKR-w360dp-h640dp-xxhdpi")
    fun compactKoreanButtonsRemainSingleLine() = assertCompactButtons()

    @Test
    @Config(sdk = [35], qualifiers = "ja-rJP-w360dp-h640dp-xxhdpi")
    fun compactJapaneseButtonsRemainSingleLine() = assertCompactButtons()

    @Test
    @Config(sdk = [35], qualifiers = "zh-rCN-w360dp-h640dp-xxhdpi")
    fun compactSimplifiedChineseButtonsRemainSingleLine() = assertCompactButtons()

    @Test
    @Config(sdk = [35], qualifiers = "zh-rTW-w360dp-h640dp-xxhdpi")
    fun compactTraditionalChineseButtonsRemainSingleLine() = assertCompactButtons()

    @Test
    @Config(sdk = [35], qualifiers = "es-w360dp-h640dp-xxhdpi")
    fun compactSpanishButtonsRemainSingleLine() = assertCompactButtons()

    @Test
    @Config(sdk = [35], qualifiers = "fr-w360dp-h640dp-xxhdpi")
    fun compactFrenchButtonsRemainSingleLine() = assertCompactButtons()

    @Test
    @Config(sdk = [35], qualifiers = "de-w360dp-h640dp-xxhdpi")
    fun compactGermanButtonsRemainSingleLine() = assertCompactButtons()

    @Test
    @Config(sdk = [35], qualifiers = "pt-rBR-w360dp-h640dp-xxhdpi")
    fun compactBrazilianPortugueseButtonsRemainSingleLine() = assertCompactButtons()

    @Test
    @Config(sdk = [35], qualifiers = "id-rID-w360dp-h640dp-xxhdpi")
    fun compactIndonesianButtonsRemainSingleLine() = assertCompactButtons()

    @Test
    @Config(sdk = [35], qualifiers = "vi-rVN-w360dp-h640dp-xxhdpi")
    fun compactVietnameseButtonsRemainSingleLine() = assertCompactButtons()

    @Test
    fun normalLaunchOpensTripsWhenLibraryIsEmpty() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        val activity = launchActivity()

        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.videosScreen).visibility)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.newVideoScreen).visibility)
        assertEquals(R.id.navigationVideos, activity.findViewById<com.google.android.material.bottomnavigation.BottomNavigationView>(R.id.bottomNavigation).selectedItemId)
    }

    @Test
    fun normalLaunchOpensVideosWhenLibraryIsNotEmpty() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        store.upsert(
            VideoRecord(
                uri = "content://example/video",
                title = "Trip",
                fileName = "trip.mp4",
                createdAtMillis = 1L,
                durationSeconds = 30,
            ),
        )

        val activity = launchActivity()

        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.videosScreen).visibility)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.newVideoScreen).visibility)
    }

    @Test
    fun runningExportOpensVideosWhenLibraryIsEmpty() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        VideoExportStateStore(context).save(
            VideoExportSnapshot(status = VideoExportStatus.RUNNING, startedAtMillis = 123L),
        )

        val activity = launchActivity()
        shadowOf(Looper.getMainLooper()).idle()

        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.videosScreen).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.exportStatusTray).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.exportTrayCancelButton).visibility)
    }

    @Test
    fun generationProgressTrayIsIndependentFromPreviewPlaybackControl() {
        val activity = launchActivity()
        val playback = activity.findViewById<SeekBar>(R.id.timelineSeek)
        playback.progress = 375

        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(
                status = VideoExportStatus.RUNNING,
                progress = ExportProgress(0.42f, ExportPhase.CREATING_VIDEO, 42, 100),
                startedAtMillis = System.currentTimeMillis(),
            ),
        )
        shadowOf(Looper.getMainLooper()).idle()

        assertEquals(375, playback.progress)
        assertEquals(420, activity.findViewById<LinearProgressIndicator>(R.id.exportTrayProgress).progress)
    }

    @Test
    fun generationProgressTrayLivesOutsideScrollableScreens() {
        val activity = launchActivity()
        val root = activity.findViewById<ViewGroup>(R.id.exportStatusTray).parent as ViewGroup
        val tray = activity.findViewById<View>(R.id.exportStatusTray)
        val bottomNavigation = activity.findViewById<View>(R.id.bottomNavigation)

        assertTrue(root.indexOfChild(tray) < root.indexOfChild(bottomNavigation))
    }

    @Test
    fun completedExportTrayOffersWatchAndShare() {
        val activity = launchActivity()
        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(
                status = VideoExportStatus.COMPLETE,
                outputUri = "content://example/generated-video",
                title = "Trip",
            ),
        )
        shadowOf(Looper.getMainLooper()).idle()

        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.exportStatusTray).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.exportTrayWatchButton).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.exportTrayShareButton).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.exportTrayDismissButton).visibility)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.exportTrayProgress).visibility)
    }

    @Test
    fun completedExportTrayCanBeDismissedWithoutRemovingSavedVideo() {
        store.upsert(
            VideoRecord(
                uri = "content://example/generated-video",
                title = "Trip",
                fileName = "trip.mp4",
                createdAtMillis = 1L,
                durationSeconds = 30,
            ),
        )
        val activity = launchActivity()
        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(
                status = VideoExportStatus.COMPLETE,
                outputUri = "content://example/generated-video",
                title = "Trip",
            ),
        )
        shadowOf(Looper.getMainLooper()).idle()

        activity.findViewById<View>(R.id.exportTrayDismissButton).performClick()
        shadowOf(Looper.getMainLooper()).idle()

        assertEquals(View.GONE, activity.findViewById<View>(R.id.exportStatusTray).visibility)
        assertEquals(VideoExportStatus.IDLE, VideoExportStateStore(context).load().status)
        assertEquals(listOf("content://example/generated-video"), store.list().map { it.uri })

        activity.recreate()
        shadowOf(Looper.getMainLooper()).idle()

        assertEquals(View.GONE, activity.findViewById<View>(R.id.exportStatusTray).visibility)
        assertEquals(listOf("content://example/generated-video"), store.list().map { it.uri })
    }

    @Test
    fun watchingCompletedExportAcknowledgesTrayWithoutRemovingSavedVideo() {
        val uri = "content://example/generated-video"
        store.upsert(
            VideoRecord(
                uri = uri,
                title = "Trip",
                fileName = "trip.mp4",
                createdAtMillis = 1L,
                durationSeconds = 30,
            ),
        )
        val activity = launchActivity()
        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(status = VideoExportStatus.COMPLETE, outputUri = uri, title = "Trip"),
        )
        shadowOf(Looper.getMainLooper()).idle()

        activity.findViewById<View>(R.id.exportTrayWatchButton).performClick()
        shadowOf(Looper.getMainLooper()).idle()

        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.playerScreen).visibility)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.exportStatusTray).visibility)
        assertEquals(VideoExportStatus.IDLE, VideoExportStateStore(context).load().status)
        assertEquals(listOf(uri), store.list().map { it.uri })
    }

    @Test
    fun sharingCompletedExportAcknowledgesTrayWithoutRemovingSavedVideo() {
        val uri = "content://example/generated-video"
        store.upsert(
            VideoRecord(
                uri = uri,
                title = "Trip",
                fileName = "trip.mp4",
                createdAtMillis = 1L,
                durationSeconds = 30,
            ),
        )
        val activity = launchActivity()
        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(status = VideoExportStatus.COMPLETE, outputUri = uri, title = "Trip"),
        )
        shadowOf(Looper.getMainLooper()).idle()

        activity.findViewById<View>(R.id.exportTrayShareButton).performClick()
        shadowOf(Looper.getMainLooper()).idle()

        assertEquals(Intent.ACTION_CHOOSER, shadowOf(activity).nextStartedActivity.action)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.exportStatusTray).visibility)
        assertEquals(VideoExportStatus.IDLE, VideoExportStateStore(context).load().status)
        assertEquals(listOf(uri), store.list().map { it.uri })
    }

    @Test
    fun userNavigationToVideosAcknowledgesCompletionButSettingsDoesNot() {
        val activity = launchActivity()
        val completed = VideoExportSnapshot(
            status = VideoExportStatus.COMPLETE,
            outputUri = "content://example/generated-video",
            title = "Trip",
        )
        VideoExportCoordinator.publish(context, completed)
        shadowOf(Looper.getMainLooper()).idle()

        activity.findViewById<View>(R.id.navigationSettings).performClick()
        shadowOf(Looper.getMainLooper()).idle()

        assertEquals(VideoExportStatus.COMPLETE, VideoExportStateStore(context).load().status)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.exportStatusTray).visibility)

        activity.findViewById<View>(R.id.navigationVideos).performClick()
        shadowOf(Looper.getMainLooper()).idle()

        assertEquals(VideoExportStatus.IDLE, VideoExportStateStore(context).load().status)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.exportStatusTray).visibility)

        VideoExportCoordinator.publish(context, completed)
        shadowOf(Looper.getMainLooper()).idle()
        activity.findViewById<View>(R.id.navigationVideos).performClick()
        shadowOf(Looper.getMainLooper()).idle()

        assertEquals(VideoExportStatus.IDLE, VideoExportStateStore(context).load().status)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.exportStatusTray).visibility)
    }

    @Test
    fun automaticVideosLaunchDoesNotAcknowledgeRestoredCompletion() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        val uri = "content://example/generated-video"
        store.upsert(
            VideoRecord(
                uri = uri,
                title = "Trip",
                fileName = "trip.mp4",
                createdAtMillis = 1L,
                durationSeconds = 30,
            ),
        )
        VideoExportStateStore(context).save(
            VideoExportSnapshot(status = VideoExportStatus.COMPLETE, outputUri = uri, title = "Trip"),
        )

        val activity = launchActivity()
        shadowOf(Looper.getMainLooper()).idle()

        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.videosScreen).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.exportStatusTray).visibility)
        assertEquals(VideoExportStatus.COMPLETE, VideoExportStateStore(context).load().status)
    }

    @Test
    @Config(sdk = [35], qualifiers = "de-w360dp-h640dp-xxhdpi")
    fun completedExportTrayActionsFitCompactWidth() {
        val activity = launchActivity()
        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(
                status = VideoExportStatus.COMPLETE,
                outputUri = "content://example/generated-video",
                title = "Trip",
            ),
        )
        shadowOf(Looper.getMainLooper()).idle()
        measureActivity(activity)

        val actions = activity.findViewById<ViewGroup>(R.id.exportTrayActions)
        assertSingleLineButtons(actions)
        repeat(actions.childCount) { index ->
            val child = actions.getChildAt(index)
            if (child.visibility == View.VISIBLE) {
                assertTrue("Tray action exceeds compact width", child.right <= actions.width)
            }
        }
    }

    @Test
    fun failedExportTrayOffersRetry() {
        val activity = launchActivity()
        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(status = VideoExportStatus.FAILED, errorMessage = "Could not create video"),
        )
        shadowOf(Looper.getMainLooper()).idle()

        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.exportStatusTray).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.exportTrayRetryButton).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.exportTrayDismissButton).visibility)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.exportTrayProgress).visibility)
    }

    @Test
    fun failedExportTrayHidesRetryForUserActionFailure() {
        val activity = launchActivity()
        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(
                status = VideoExportStatus.FAILED,
                errorMessage = "Free storage",
                failureKind = dev.mahlernim.timelinevisualizer.export.VideoExportFailureKind.STORAGE_FULL,
            ),
        )
        shadowOf(Looper.getMainLooper()).idle()

        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.exportStatusTray).visibility)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.exportTrayRetryButton).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.exportTrayDismissButton).visibility)
    }

    @Test
    fun coldRetryIntentCreatesFreshOutputDestination() {
        acceptPrivacyDisclosure()
        val original = retryRequest()
        VideoExportRequestStore(context).save(original)

        launchActivity(MainActivity.retryVideoIntent(context))
        waitUntil { VideoExportRequestStore(context).load()?.outputUri != original.outputUri }

        val retried = VideoExportRequestStore(context).load()!!
        assertNotEquals(original.outputUri, retried.outputUri)
        assertTrue(retried.outputUri.startsWith("content://media/"))
    }

    @Test
    fun warmRetryIntentCreatesFreshOutputDestination() {
        acceptPrivacyDisclosure()
        launchActivity()
        val original = retryRequest()
        VideoExportRequestStore(context).save(original)

        controller.newIntent(MainActivity.retryVideoIntent(context))
        waitUntil { VideoExportRequestStore(context).load()?.outputUri != original.outputUri }

        assertNotEquals(original.outputUri, VideoExportRequestStore(context).load()!!.outputUri)
    }

    @Test
    fun retryIntentWithoutRetainedRequestReturnsToIdle() {
        val activity = launchActivity()

        controller.newIntent(MainActivity.retryVideoIntent(context))
        shadowOf(Looper.getMainLooper()).idle()

        assertEquals(VideoExportStatus.IDLE, VideoExportStateStore(context).load().status)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.newVideoScreen).visibility)
    }

    @Test
    fun recreatedActivityRestoresVideosInsteadOfReapplyingEmptyLibraryRule() {
        val activity = launchActivity()
        activity.findViewById<View>(R.id.navigationVideos).performClick()

        controller.recreate()
        val recreated = controller.get()

        assertEquals(View.VISIBLE, recreated.findViewById<View>(R.id.videosScreen).visibility)
        assertEquals(View.GONE, recreated.findViewById<View>(R.id.newVideoScreen).visibility)
    }

    @Test
    fun emptyVideosRemainsReachableAndBackFromAutomaticCreateDoesNotLoop() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        val activity = launchActivity()

        activity.onBackPressedDispatcher.onBackPressed()
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.videosScreen).visibility)

        activity.findViewById<View>(R.id.navigationCreate).performClick()
        activity.onBackPressedDispatcher.onBackPressed()
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.videosScreen).visibility)
    }

    @Test
    fun createWithoutTimelineShowsOneTimeSetupGate() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        val activity = launchActivity()

        activity.findViewById<View>(R.id.navigationCreate).performClick()

        assertEquals(View.GONE, activity.findViewById<View>(R.id.createTypeStepGroup).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.timelineSourceGroup).visibility)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.projectStepGroup).visibility)
        assertEquals("What would you like to make?", activity.findViewById<TextView>(R.id.createStepText).text.toString())
    }

    @Test
    fun importedTimelineShowsFourCreationChoicesWithoutFilePicker() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        acceptPrivacyDisclosure()
        val source = Uri.fromFile(repoRoot().resolve("test-fixtures/trips-lab-sample.json"))
        val activity = launchActivity(Intent(Intent.ACTION_VIEW, source))
        waitUntil { activity.findViewById<View>(R.id.createTypeStepGroup).visibility == View.VISIBLE }

        assertEquals(View.GONE, activity.findViewById<View>(R.id.timelineSourceGroup).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.tripVideoChoice).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.recapVideoChoice).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.customRecapChoice).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.rawDataChoice).visibility)
    }

    @Test
    @Config(sdk = [35], qualifiers = "en-rUS")
    fun recapTitlesDescribeSingleAndMultiPeriodRanges() {
        val activity = launchActivity()

        assertEquals(
            "2024–2026 recap",
            activity.suggestedProjectTitle(
                TripKind.YEARLY_RECAP,
                LocalDate.parse("2024-01-01"),
                LocalDate.parse("2026-12-31"),
            ),
        )
        assertEquals(
            "Nov 2025–Feb 2026 recap",
            activity.suggestedProjectTitle(
                TripKind.MONTHLY_RECAP,
                LocalDate.parse("2025-11-01"),
                LocalDate.parse("2026-02-28"),
            ),
        )
    }

    @Test
    @Config(sdk = [35], qualifiers = "ko-rKR")
    fun recapTitlesUseKoreanResources() {
        val activity = launchActivity()

        val title = activity.suggestedProjectTitle(
            TripKind.MONTHLY_RECAP,
            LocalDate.parse("2025-11-01"),
            LocalDate.parse("2026-02-28"),
        )

        assertTrue(title.contains("요약"))
        assertTrue(title.contains("2025"))
        assertTrue(title.contains("2026"))
    }

    @Test
    @Config(sdk = [35], qualifiers = "en-rUS")
    fun exportTitleResolvesOptionalNameBeforeGeneration() {
        val activity = launchActivity()
        activity.findViewById<TextView>(R.id.ownerInput).text = "Mina"
        activity.findViewById<TextView>(R.id.titleInput).text = "{name}'s Feb–Jun 2026 recap"

        assertEquals(
            "Mina's Feb–Jun 2026 recap",
            activity.resolvedTitle(TimelinePeriod.sameYear(2026, 2, 6)),
        )

        activity.findViewById<TextView>(R.id.ownerInput).text = ""
        activity.findViewById<TextView>(R.id.titleInput).text = "Feb–Jun 2026 recap"
        assertEquals(
            "Feb–Jun 2026 recap",
            activity.resolvedTitle(TimelinePeriod.sameYear(2026, 2, 6)),
        )
    }

    @Test
    @Config(sdk = [35], qualifiers = "en-rUS")
    fun rawTitleUsesInclusiveDayCountAndTripTitleUsesDestinationFallback() {
        val activity = launchActivity()

        assertEquals(
            "Recent 30-day recap",
            activity.suggestedProjectTitle(
                TripKind.RAW_DATA,
                LocalDate.parse("2026-07-01"),
                LocalDate.parse("2026-07-30"),
            ),
        )
        assertEquals(
            "Trip to Bohol",
            activity.tripSuggestionTitle(
                TripSuggestion(
                    id = "named",
                    startDate = LocalDate.parse("2026-07-01"),
                    endDate = LocalDate.parse("2026-07-05"),
                    confidence = SuggestionConfidence.STRONG,
                    destinationName = "Bohol",
                    distanceFromHomeKm = 4_000.0,
                ),
            ),
        )
        assertEquals(
            "Suggested trip",
            activity.tripSuggestionTitle(
                TripSuggestion(
                    id = "unnamed",
                    startDate = LocalDate.parse("2026-07-01"),
                    endDate = LocalDate.parse("2026-07-05"),
                    confidence = SuggestionConfidence.POSSIBLE,
                    destinationName = null,
                    distanceFromHomeKm = 350.0,
                ),
            ),
        )
    }

    @Test
    fun rawRangeValidationRejectsDatesOutsideActualBounds() {
        val activity = launchActivity()
        val bounds = LocalDate.parse("2026-07-01") to LocalDate.parse("2026-07-30")

        assertTrue(activity.isDateRangeWithinBounds(LocalDate.parse("2026-07-05"), LocalDate.parse("2026-07-20"), bounds))
        assertTrue(!activity.isDateRangeWithinBounds(LocalDate.parse("2026-06-30"), LocalDate.parse("2026-07-20"), bounds))
        assertTrue(!activity.isDateRangeWithinBounds(LocalDate.parse("2026-07-05"), LocalDate.parse("2026-07-31"), bounds))
    }

    @Test
    @Config(sdk = [35], qualifiers = "en-rUS")
    fun rawProjectUsesActualRawBoundsAndUpdatesItsInclusiveTitle() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        acceptPrivacyDisclosure()
        val source = Uri.fromFile(repoRoot().resolve("test-fixtures/semantic-and-raw-ranges.json"))
        val activity = launchActivity(Intent(Intent.ACTION_VIEW, source))
        waitUntil { activity.findViewById<View>(R.id.rawDataChoice).visibility == View.VISIBLE }

        activity.findViewById<View>(R.id.rawDataChoice).performClick()

        waitUntil { activity.findViewById<View>(R.id.rawDataAvailabilityGroup).visibility == View.VISIBLE }
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.rawDataAvailabilityGroup).visibility)
        assertEquals(
            "Raw data available from Feb 1, 2026 to Feb 5, 2026",
            activity.findViewById<TextView>(R.id.rawDataAvailabilityText).text.toString(),
        )
        assertEquals("Recent 5-day recap", activity.findViewById<TextView>(R.id.projectTitleInput).text.toString())
        assertEquals("Recent 5-day recap", activity.findViewById<TextView>(R.id.titleInput).text.toString())
        activity.findViewById<TextView>(R.id.ownerInput).text = "Mina"
        assertEquals("Mina's Recent 5-day recap", activity.findViewById<TextView>(R.id.titleInput).text.toString())
        assertEquals("Mina's Recent 5-day recap", activity.resolvedTitle(TimelinePeriod.sameYear(2026, 2, 2)))
        assertTrue(activity.applyExactDateRange(LocalDate.parse("2026-02-02"), LocalDate.parse("2026-02-04")))
        assertEquals("Recent 3-day recap", activity.findViewById<TextView>(R.id.projectTitleInput).text.toString())
        assertTrue(!activity.applyExactDateRange(LocalDate.parse("2026-01-30"), LocalDate.parse("2026-02-04")))
        assertEquals("Recent 3-day recap", activity.findViewById<TextView>(R.id.projectTitleInput).text.toString())
    }

    @Test
    @Config(sdk = [35], qualifiers = "en-rUS")
    fun rawDataAvailabilityDistinguishesOnePointAndOneDay() {
        val activity = launchActivity()
        val first = GeoPoint(Instant.parse("2026-02-03T12:00:00Z"), 37.5, 127.0)
        val second = GeoPoint(Instant.parse("2026-02-03T13:00:00Z"), 37.6, 127.1)

        assertEquals("1 raw location available on Feb 3, 2026", activity.rawDataAvailability(listOf(first)))
        assertEquals("Raw data available on Feb 3, 2026", activity.rawDataAvailability(listOf(first, second)))
    }

    @Test
    fun datePickerConstraintsUseInclusiveBounds() {
        val activity = launchActivity()
        val first = LocalDate.parse("2026-02-01")
        val last = LocalDate.parse("2026-02-05")
        val constraints = activity.datePickerConstraints(first to last, LocalDate.parse("2026-01-01"))
        val millis = { date: LocalDate -> date.toEpochDay() * 24L * 60L * 60L * 1_000L }

        assertTrue(!constraints.dateValidator.isValid(millis(first.minusDays(1))))
        assertTrue(constraints.dateValidator.isValid(millis(first)))
        assertTrue(constraints.dateValidator.isValid(millis(last)))
        assertTrue(!constraints.dateValidator.isValid(millis(last.plusDays(1))))
    }

    @Test
    fun tripVideoChoiceOffersSavedDiscoveryAndManualSources() {
        val activity = launchActivity()
        activity.findViewById<View>(R.id.navigationCreate).performClick()

        activity.findViewById<View>(R.id.tripVideoChoice).performClick()

        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.tripSourceStepGroup).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.findTripsButton).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.createTripButton).visibility)
    }

    @Test
    @Config(sdk = [35])
    fun advancedSettingsCancelDiscardsAndApplyKeepsChangesInTheDraft() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        acceptPrivacyDisclosure()
        val source = Uri.fromFile(repoRoot().resolve("test-fixtures/seoul-bohol-sample.json"))
        val activity = launchActivity(Intent(Intent.ACTION_VIEW, source))
        waitUntil { activity.findViewById<View>(R.id.editorGroup).visibility == View.VISIBLE }
        activity.findViewById<View>(R.id.tripVideoChoice).performClick()
        activity.findViewById<View>(R.id.createTripButton).performClick()
        val title = activity.findViewById<TextView>(R.id.projectTitleInput)
        title.text = "Bohol test trip"
        assertTrue(activity.findViewById<TextView>(R.id.projectDateText).text.toString().contains("–"))
        assertTrue(activity.findViewById<TextView>(R.id.projectCoverageText).text.toString().contains("points"))
        activity.findViewById<View>(R.id.wizardContinueButton).performClick()
        val originalMovement = activity.findViewById<AutoCompleteTextView>(R.id.cameraMovementDropdown).text.toString()
        activity.findViewById<View>(R.id.customizeSettingsButton).performClick()

        var dialog = ShadowDialog.getLatestDialog() as BottomSheetDialog
        assertTrue(dialog.isShowing)
        assertFalse(dialog.findViewById<MaterialSwitch>(R.id.hideDatesSwitch)!!.isChecked)
        dialog.findViewById<MaterialSwitch>(R.id.hideDatesSwitch)!!.isChecked = true
        val originalFrameRate = dialog.findViewById<AutoCompleteTextView>(R.id.frameRateDropdown)!!.text.toString()
        dialog.findViewById<AutoCompleteTextView>(R.id.cameraMovementDropdown)!!
            .onItemClickListener?.onItemClick(null, null, 3, 3L)
        dialog.findViewById<AutoCompleteTextView>(R.id.frameRateDropdown)!!
            .onItemClickListener?.onItemClick(null, null, 2, 60L)
        dialog.findViewById<View>(R.id.cancelButton)!!.performClick()

        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.styleStepGroup).visibility)
        assertEquals("Bohol test trip", activity.findViewById<TextView>(R.id.projectTitleInput).text.toString())
        assertEquals(
            originalMovement,
            activity.findViewById<AutoCompleteTextView>(R.id.cameraMovementDropdown).text.toString(),
        )

        activity.findViewById<View>(R.id.customizeSettingsButton).performClick()
        dialog = ShadowDialog.getLatestDialog() as BottomSheetDialog
        assertEquals(
            originalFrameRate,
            dialog.findViewById<AutoCompleteTextView>(R.id.frameRateDropdown)!!.text.toString(),
        )
        assertFalse(dialog.findViewById<MaterialSwitch>(R.id.hideDatesSwitch)!!.isChecked)
        dialog.findViewById<MaterialSwitch>(R.id.hideDatesSwitch)!!.isChecked = true
        dialog.findViewById<AutoCompleteTextView>(R.id.cameraMovementDropdown)!!
            .onItemClickListener?.onItemClick(null, null, 2, 2L)
        dialog.findViewById<AutoCompleteTextView>(R.id.frameRateDropdown)!!
            .onItemClickListener?.onItemClick(null, null, 2, 60L)
        dialog.findViewById<View>(R.id.applyButton)!!.performClick()

        assertEquals(
            activity.getString(R.string.map_view_balanced),
            activity.findViewById<AutoCompleteTextView>(R.id.cameraMovementDropdown).text.toString(),
        )
        activity.findViewById<View>(R.id.customizeSettingsButton).performClick()
        dialog = ShadowDialog.getLatestDialog() as BottomSheetDialog
        assertEquals(
            activity.getString(R.string.frame_rate_value, 60),
            dialog.findViewById<AutoCompleteTextView>(R.id.frameRateDropdown)!!.text.toString(),
        )
        assertTrue(dialog.findViewById<MaterialSwitch>(R.id.hideDatesSwitch)!!.isChecked)
        dialog.dismiss()
        assertTrue(activity.findViewById<dev.mahlernim.timelinevisualizer.ui.TimelineView>(R.id.timelineView).renderText.hideDates)
        assertFalse(dev.mahlernim.timelinevisualizer.ui.TimelineDisplayPreferences(context).hideDates())
        controller.recreate()
        assertTrue(controller.get().findViewById<dev.mahlernim.timelinevisualizer.ui.TimelineView>(R.id.timelineView).renderText.hideDates)
        assertEquals(CameraSettings.DEFAULT, CameraSettingsPreferences(context).load())
    }

    @Test
    fun createAnotherClearsTheDraftAndReturnsToDetails() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        val activity = launchActivity()
        activity.findViewById<TextView>(R.id.ownerInput).text = "Mina"
        activity.findViewById<TextView>(R.id.titleInput).text = "Edited trip"

        activity.prepareAnotherVideo()

        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.timelineSourceGroup).visibility)
        assertTrue(
            activity.findViewById<TextView>(R.id.createStepDetails).contentDescription.toString()
                .contains(activity.getString(R.string.step_status_current)),
        )
        assertTrue(activity.findViewById<TextView>(R.id.titleInput).text.toString() != "Edited trip")
    }

    @Test
    fun backFromNewVideoReturnsToVideosWithoutCancellingExport() {
        val activity = launchActivity()
        activity.findViewById<View>(R.id.navigationCreate).performClick()
        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(status = VideoExportStatus.RUNNING, startedAtMillis = 123L),
        )
        shadowOf(Looper.getMainLooper()).idle()

        activity.onBackPressedDispatcher.onBackPressed()

        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.videosScreen).visibility)
        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.exportStatusTray).visibility)
        assertEquals(VideoExportStatus.RUNNING, VideoExportStateStore(context).load().status)
    }

    @Test
    fun switchingTabsPreservesTheUnfinishedCreateDraft() {
        val activity = launchActivity()
        activity.findViewById<View>(R.id.navigationCreate).performClick()
        activity.findViewById<TextView>(R.id.ownerInput).text = "Mina"
        activity.findViewById<TextView>(R.id.titleInput).text = "{name}'s weekend"

        activity.findViewById<View>(R.id.navigationSettings).performClick()
        activity.findViewById<View>(R.id.navigationCreate).performClick()

        assertEquals("Mina", activity.findViewById<TextView>(R.id.ownerInput).text.toString())
        assertEquals("{name}'s weekend", activity.findViewById<TextView>(R.id.titleInput).text.toString())
    }

    @Test
    fun switchingTabsPreservesCustomDuration() {
        val activity = launchActivity()
        openCustomDurationDialog(activity)
        val dialog = ShadowDialog.getLatestDialog() as AlertDialog
        dialog.findViewById<TextView>(R.id.customDurationInput)!!.text = "125"
        dialog.getButton(android.content.DialogInterface.BUTTON_POSITIVE).performClick()

        activity.findViewById<View>(R.id.navigationSettings).performClick()
        activity.findViewById<View>(R.id.navigationCreate).performClick()

        assertEquals(125, activity.selectedDurationSeconds())
    }

    @Test
    @Config(sdk = [28])
    fun customDurationPropagatesToTheExportRequest() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        acceptPrivacyDisclosure()
        val source = Uri.fromFile(repoRoot().resolve("test-fixtures/seoul-bohol-sample.json"))
        val activity = launchActivity(Intent(Intent.ACTION_VIEW, source))
        waitUntil { activity.findViewById<View>(R.id.editorGroup).visibility == View.VISIBLE }
        openCustomDurationDialog(activity)
        val dialog = ShadowDialog.getLatestDialog() as AlertDialog
        dialog.findViewById<TextView>(R.id.customDurationInput)!!.text = "125"
        dialog.getButton(android.content.DialogInterface.BUTTON_POSITIVE).performClick()

        activity.findViewById<View>(R.id.exportButton).performClick()

        assertEquals(125, activity.pendingExportDurationSeconds())
    }

    @Test
    @Config(sdk = [34, 35], qualifiers = "w320dp-h640dp-port-xxhdpi")
    fun bottomNavigationFitsGestureInsetOnACompactPortraitDisplay() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        val activity = launchActivity()
        val root = activity.findViewById<ViewGroup>(android.R.id.content).getChildAt(0)
        val density = activity.resources.displayMetrics.density
        val bottomInset = (24 * density).toInt()
        val insets = WindowInsetsCompat.Builder()
            .setInsets(WindowInsetsCompat.Type.systemBars(), Insets.of(0, 0, 0, bottomInset))
            .build()

        ViewCompat.dispatchApplyWindowInsets(root, insets)
        measureActivity(activity)

        val navigation = activity.findViewById<ViewGroup>(R.id.bottomNavigation)
        assertEquals(0, root.paddingBottom)
        assertEquals(bottomInset, navigation.paddingBottom)
        assertNavigationItemsInsideBounds(navigation)
    }

    @Test
    @Config(sdk = [35], qualifiers = "w320dp-h640dp-port-xxhdpi")
    fun bottomNavigationFitsLargerLabelsOnACompactDisplay() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        val activity = launchActivity()
        val navigation = activity.findViewById<ViewGroup>(R.id.bottomNavigation)
        for (itemId in listOf(R.id.navigationVideos, R.id.navigationCreate, R.id.navigationSettings)) {
            val item = navigation.findViewById<ViewGroup>(itemId)
            item.findViewById<TextView>(com.google.android.material.R.id.navigation_bar_item_large_label_view)
                .setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
            item.findViewById<TextView>(com.google.android.material.R.id.navigation_bar_item_small_label_view)
                .setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
        }

        measureActivity(activity)

        assertNavigationItemsInsideBounds(navigation)
    }

    @Test
    @Config(sdk = [34, 35], qualifiers = "w640dp-h360dp-land-xxhdpi")
    fun bottomNavigationConsumesAThreeButtonInsetOnlyOnce() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        val activity = launchActivity()
        val content = activity.findViewById<ViewGroup>(android.R.id.content)
        val root = content.getChildAt(0)
        val density = activity.resources.displayMetrics.density
        val bottomInset = (48 * density).toInt()
        val topInset = (24 * density).toInt()
        val insets = WindowInsetsCompat.Builder()
            .setInsets(WindowInsetsCompat.Type.systemBars(), Insets.of(0, topInset, 0, bottomInset))
            .build()

        ViewCompat.dispatchApplyWindowInsets(root, insets)
        measureActivity(activity)

        val navigation = activity.findViewById<ViewGroup>(R.id.bottomNavigation)
        assertEquals(topInset, root.paddingTop)
        assertEquals(0, root.paddingBottom)
        assertEquals(bottomInset, navigation.paddingBottom)
        assertTrue(navigation.measuredHeight >= (80 * density).toInt() + bottomInset)
        assertNavigationItemsInsideBounds(navigation)
    }

    @Test
    @Config(sdk = [34, 35], qualifiers = "notnight")
    fun fullScreenPlayerUsesGestureAndThreeButtonInsetsWithReadableSystemBarIcons() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        val uri = "content://example/generated-video"
        store.upsert(
            VideoRecord(
                uri = uri,
                title = "Trip",
                fileName = "trip.mp4",
                createdAtMillis = 1L,
                durationSeconds = 30,
            ),
        )
        val activity = launchActivity()
        val root = activity.findViewById<ViewGroup>(android.R.id.content).getChildAt(0)
        val density = activity.resources.displayMetrics.density
        val gestureInset = (24 * density).toInt()
        val threeButtonInset = (48 * density).toInt()
        val gestureInsets = WindowInsetsCompat.Builder()
            .setInsets(WindowInsetsCompat.Type.systemBars(), Insets.of(0, 0, 0, gestureInset))
            .build()
        ViewCompat.dispatchApplyWindowInsets(root, gestureInsets)
        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(status = VideoExportStatus.COMPLETE, outputUri = uri, title = "Trip"),
        )
        shadowOf(Looper.getMainLooper()).idle()

        activity.findViewById<View>(R.id.exportTrayWatchButton).performClick()
        shadowOf(Looper.getMainLooper()).idle()

        val controller = WindowInsetsControllerCompat(activity.window, activity.window.decorView)
        assertEquals(gestureInset, activity.findViewById<View>(R.id.playerScreen).paddingBottom)
        assertEquals(0, activity.findViewById<View>(R.id.bottomNavigation).paddingBottom)
        assertEquals(false, controller.isAppearanceLightStatusBars)
        assertEquals(false, controller.isAppearanceLightNavigationBars)

        val threeButtonInsets = WindowInsetsCompat.Builder()
            .setInsets(WindowInsetsCompat.Type.systemBars(), Insets.of(0, 0, 0, threeButtonInset))
            .build()
        ViewCompat.dispatchApplyWindowInsets(root, threeButtonInsets)

        assertEquals(threeButtonInset, activity.findViewById<View>(R.id.playerScreen).paddingBottom)

        activity.findViewById<View>(R.id.playerBackButton).performClick()

        assertEquals(0, activity.findViewById<View>(R.id.playerScreen).paddingBottom)
        assertEquals(threeButtonInset, activity.findViewById<View>(R.id.bottomNavigation).paddingBottom)
        assertEquals(true, controller.isAppearanceLightStatusBars)
        assertEquals(true, controller.isAppearanceLightNavigationBars)
    }

    @Test
    @Config(sdk = [35], qualifiers = "w320dp-h640dp-port-xxhdpi")
    fun exportTrayUsesNavigationInsetOnlyWhileBottomNavigationIsHidden() {
        val activity = launchActivity()
        waitUntil { activity.findViewById<View>(R.id.bottomNavigation).visibility == View.VISIBLE }
        val root = activity.findViewById<ViewGroup>(android.R.id.content).getChildAt(0)
        val tray = activity.findViewById<View>(R.id.exportStatusTray)
        val baseBottomMargin = (tray.layoutParams as ViewGroup.MarginLayoutParams).bottomMargin
        val density = activity.resources.displayMetrics.density
        val bottomInset = (24 * density).toInt()
        val insets = WindowInsetsCompat.Builder()
            .setInsets(WindowInsetsCompat.Type.systemBars(), Insets.of(0, 0, 0, bottomInset))
            .build()

        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(status = VideoExportStatus.RUNNING, startedAtMillis = System.currentTimeMillis()),
        )
        shadowOf(Looper.getMainLooper()).idle()
        ViewCompat.dispatchApplyWindowInsets(root, insets)

        assertEquals(View.VISIBLE, tray.visibility)
        assertEquals(baseBottomMargin, (tray.layoutParams as ViewGroup.MarginLayoutParams).bottomMargin)

        MainActivity::class.java
            .getDeclaredMethod("showVideoPlayer", Uri::class.java, Boolean::class.javaPrimitiveType)
            .apply { isAccessible = true }
            .invoke(activity, Uri.parse("content://example/generated-video"), true)

        assertEquals(View.GONE, activity.findViewById<View>(R.id.bottomNavigation).visibility)
        assertEquals(baseBottomMargin + bottomInset, (tray.layoutParams as ViewGroup.MarginLayoutParams).bottomMargin)

        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(
                status = VideoExportStatus.COMPLETE,
                outputUri = "content://example/generated-video",
                title = "Trip",
            ),
        )
        shadowOf(Looper.getMainLooper()).idle()
        assertEquals(baseBottomMargin + bottomInset, (tray.layoutParams as ViewGroup.MarginLayoutParams).bottomMargin)

        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(status = VideoExportStatus.FAILED, errorMessage = "Export failed"),
        )
        shadowOf(Looper.getMainLooper()).idle()
        assertEquals(baseBottomMargin + bottomInset, (tray.layoutParams as ViewGroup.MarginLayoutParams).bottomMargin)

        activity.findViewById<View>(R.id.playerBackButton).performClick()

        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.bottomNavigation).visibility)
        assertEquals(View.VISIBLE, tray.visibility)
        assertEquals(baseBottomMargin, (tray.layoutParams as ViewGroup.MarginLayoutParams).bottomMargin)

        VideoExportCoordinator.publish(context, VideoExportSnapshot(status = VideoExportStatus.IDLE))
        shadowOf(Looper.getMainLooper()).idle()
        assertEquals(View.GONE, tray.visibility)
        assertEquals(baseBottomMargin, (tray.layoutParams as ViewGroup.MarginLayoutParams).bottomMargin)
    }

    @Test
    @Config(sdk = [35], qualifiers = "notnight")
    fun systemLightModeUsesLightThemeAndSystemBars() {
        val activity = launchActivity()

        assertEquals(activity.getColor(R.color.surface), resolvedColor(activity, com.google.android.material.R.attr.colorSurface))
        assertEquals(activity.getColor(R.color.surface_container), resolvedColor(activity, com.google.android.material.R.attr.colorSurfaceContainer))
        assertEquals(true, resolvedBoolean(activity, android.R.attr.windowLightStatusBar))
        assertEquals(true, WindowInsetsControllerCompat(activity.window, activity.window.decorView).isAppearanceLightNavigationBars)
    }

    @Test
    @Config(sdk = [35], qualifiers = "night")
    fun systemDarkModeUsesDarkThemeAndSystemBars() {
        val activity = launchActivity()

        assertEquals(activity.getColor(R.color.surface), resolvedColor(activity, com.google.android.material.R.attr.colorSurface))
        assertEquals(activity.getColor(R.color.surface_container), resolvedColor(activity, com.google.android.material.R.attr.colorSurfaceContainer))
        assertEquals(false, resolvedBoolean(activity, android.R.attr.windowLightStatusBar))
        assertEquals(false, WindowInsetsControllerCompat(activity.window, activity.window.decorView).isAppearanceLightNavigationBars)
    }

    @Test
    fun selectedPeriodStatesUseTheSameJourneyAvailabilityRule() {
        val activity = launchActivity()
        val period = TimelinePeriod.sameYear(2026)
        val first = GeoPoint(Instant.parse("2026-01-01T00:00:00Z"), 37.5, 127.0)
        val samePlace = GeoPoint(Instant.parse("2026-02-01T00:00:00Z"), 37.5, 127.0)
        val moved = GeoPoint(Instant.parse("2026-03-01T00:00:00Z"), 35.1, 129.0)
        val empty = Journey.from(emptyList(), period)
        val one = Journey.from(listOf(first), period)
        val still = Journey.from(listOf(first, samePlace), period)
        val moving = Journey.from(listOf(first, moved), period)

        assertEquals(activity.getString(R.string.selected_period_empty), activity.selectedPeriodSummary(empty))
        assertEquals(activity.getString(R.string.selected_period_one_point), activity.selectedPeriodSummary(one))
        assertTrue(activity.selectedPeriodSummary(still).contains(activity.getString(R.string.selected_period_no_movement, "2")))
        assertTrue(!activity.canCreateVideo(empty))
        assertTrue(!activity.canCreateVideo(one))
        assertTrue(!activity.canCreateVideo(still))
        assertTrue(activity.canCreateVideo(moving))
    }

    @Test
    fun explicitlyOpenedTimelineTakesPrecedenceOverRememberedDocument() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        val remembered = Uri.fromFile(File(context.cacheDir, "missing-remembered.json"))
        assertTrue(timelineSourceStore.replace(remembered))
        acceptPrivacyDisclosure()
        val explicit = Uri.fromFile(repoRoot().resolve("test-fixtures/seoul-bohol-sample.json"))

        val activity = launchActivity(Intent(Intent.ACTION_VIEW, explicit))
        waitUntil { activity.findViewById<View>(R.id.editorGroup).visibility == View.VISIBLE }
        waitUntil {
            drawActivity(activity)
            timelineSourceStore.importInProgress() == null
        }

        assertEquals(explicit, timelineSourceStore.load())
        assertEquals(View.GONE, activity.findViewById<View>(R.id.loadingGroup).visibility)
    }

    @Test
    fun rawOnlyTimelineRequiresWarningBeforeUsingEstimatedRoute() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        acceptPrivacyDisclosure()
        val source = File.createTempFile("raw-only-timeline", ".json", context.cacheDir)
        source.writeText(
            """
            {
              "rawSignals": [
                {"position":{"LatLng":"geo:37.5000,127.0000","timestamp":"2026-08-01T00:00:00Z","accuracyMeters":10}},
                {"position":{"LatLng":"geo:37.5100,127.0100","timestamp":"2026-08-01T00:10:00Z","accuracyMeters":10}}
              ]
            }
            """.trimIndent(),
        )

        try {
            val activity = launchActivity(Intent(Intent.ACTION_VIEW, Uri.fromFile(source)))
            waitUntil {
                (ShadowDialog.getLatestDialog() as? AlertDialog)?.isShowing == true
            }
            val dialog = ShadowDialog.getLatestDialog() as AlertDialog
            assertEquals(activity.getString(R.string.raw_only_message), dialog.findViewById<TextView>(android.R.id.message)?.text)
            assertEquals(
                activity.getString(R.string.continue_with_raw_data),
                dialog.getButton(android.content.DialogInterface.BUTTON_NEGATIVE).text,
            )

            dialog.getButton(android.content.DialogInterface.BUTTON_NEGATIVE).performClick()
            waitUntil { activity.findViewById<View>(R.id.editorGroup).visibility == View.VISIBLE }

            assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.rawSignalsDescription).visibility)
            assertTrue(activity.findViewById<TextView>(R.id.periodSummaryText).text.contains("2"))
        } finally {
            source.delete()
        }
    }

    @Test
    fun playbackIntentOpensTheInternalPlayerRoute() {
        val uri = Uri.parse("content://example/video/internal")
        val intent = MainActivity.playbackIntent(context, uri)

        assertEquals(MainActivity.ACTION_WATCH_VIDEO, intent.action)
        assertEquals(uri, intent.data)
        assertEquals(MainActivity::class.java.name, intent.component?.className)
        assertTrue(intent.flags and Intent.FLAG_ACTIVITY_SINGLE_TOP != 0)
    }

    @Test
    fun playbackIntentDisplaysTheFullScreenInternalPlayer() {
        val uri = Uri.parse("content://example/video/internal")
        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(
                status = VideoExportStatus.COMPLETE,
                outputUri = uri.toString(),
                title = "Completed video",
            ),
        )
        postCompletionNotification()
        val activity = launchActivity(MainActivity.playbackIntent(context, uri))

        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.playerScreen).visibility)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.bottomNavigation).visibility)
        assertEquals(View.GONE, activity.findViewById<View>(R.id.videosScreen).visibility)
        assertEquals(VideoExportStatus.IDLE, VideoExportStateStore(context).load().status)
        assertCompletionNotificationDismissed()
    }

    @Test
    fun shareIntentRoutesThroughTheAppAndClearsCompletion() {
        val uri = Uri.parse("content://example/video/internal")
        val intent = MainActivity.shareIntent(context, uri)
        assertEquals(MainActivity.ACTION_SHARE_VIDEO, intent.action)
        assertEquals(uri, intent.data)
        assertEquals(MainActivity::class.java.name, intent.component?.className)
        assertTrue(intent.flags and Intent.FLAG_ACTIVITY_SINGLE_TOP != 0)
        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(
                status = VideoExportStatus.COMPLETE,
                outputUri = uri.toString(),
                title = "Completed video",
            ),
        )
        postCompletionNotification()

        val activity = launchActivity(intent)
        val chooser = shadowOf(activity).nextStartedActivity
        val send = chooser.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)

        assertEquals(Intent.ACTION_CHOOSER, chooser.action)
        assertEquals(Intent.ACTION_SEND, send?.action)
        assertEquals(uri, send?.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java))
        assertTrue(send!!.flags and Intent.FLAG_GRANT_READ_URI_PERMISSION != 0)
        assertEquals(VideoExportStatus.IDLE, VideoExportStateStore(context).load().status)
        assertCompletionNotificationDismissed()
    }

    @Test
    fun warmActivityHandlesShareNotificationIntent() {
        val uri = Uri.parse("content://example/video/warm")
        val activity = launchActivity()
        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(
                status = VideoExportStatus.COMPLETE,
                outputUri = uri.toString(),
                title = "Completed video",
            ),
        )

        controller.newIntent(MainActivity.shareIntent(context, uri))
        val chooser = shadowOf(activity).nextStartedActivity

        assertEquals(Intent.ACTION_CHOOSER, chooser.action)
        assertEquals(VideoExportStatus.IDLE, VideoExportStateStore(context).load().status)
    }

    @Test
    fun warmActivityHandlesWatchNotificationIntent() {
        val uri = Uri.parse("content://example/video/warm")
        val activity = launchActivity()
        VideoExportCoordinator.publish(
            context,
            VideoExportSnapshot(
                status = VideoExportStatus.COMPLETE,
                outputUri = uri.toString(),
                title = "Completed video",
            ),
        )
        postCompletionNotification()

        controller.newIntent(MainActivity.playbackIntent(context, uri))

        assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.playerScreen).visibility)
        assertEquals(VideoExportStatus.IDLE, VideoExportStateStore(context).load().status)
        assertCompletionNotificationDismissed()
    }

    private fun acceptPrivacyDisclosure() {
        context.getSharedPreferences("display", Context.MODE_PRIVATE).edit()
            .putBoolean("map_privacy_accepted_v2", true)
            .commit()
    }

    @Test
    fun upgradedUserWithOnlyV1ConsentMustAcceptUpdatedMapNoticeBeforeRememberedLoad() {
        assumeFalse(BuildConfig.IS_JOURNAL_LAB)
        val missing = Uri.fromFile(File(context.cacheDir, "v1-remembered-timeline.json"))
        assertTrue(timelineSourceStore.replace(missing))
        context.getSharedPreferences("display", Context.MODE_PRIVATE).edit()
            .putBoolean("map_privacy_accepted_v1", true)
            .remove("map_privacy_accepted_v2")
            .commit()

        val activity = launchActivity()
        shadowOf(Looper.getMainLooper()).idle()

        val dialog = ShadowDialog.getLatestDialog() as? AlertDialog
        assertNotNull("Expected updated map privacy dialog for v1-only user", dialog)
        assertTrue(dialog!!.isShowing)
        assertEquals(
            activity.getString(R.string.map_privacy_message),
            dialog.findViewById<android.widget.TextView>(android.R.id.message)?.text?.toString(),
        )
        assertFalse(
            context.getSharedPreferences("display", Context.MODE_PRIVATE)
                .getBoolean("map_privacy_accepted_v2", false),
        )
        assertNotNull(timelineSourceStore.load())

        dialog.getButton(android.content.DialogInterface.BUTTON_POSITIVE).performClick()
        shadowOf(Looper.getMainLooper()).idle()

        assertTrue(
            context.getSharedPreferences("display", Context.MODE_PRIVATE)
                .getBoolean("map_privacy_accepted_v2", false),
        )
        waitUntil { timelineSourceStore.load() == null }
    }

    @Test
    fun upgradedUserWithOnlyV1ConsentMustAcceptUpdatedMapNoticeBeforeMapPreview() {
        context.getSharedPreferences("display", Context.MODE_PRIVATE).edit()
            .putBoolean("map_privacy_accepted_v1", true)
            .remove("map_privacy_accepted_v2")
            .commit()

        val activity = launchActivity()
        val selected = dev.mahlernim.timelinevisualizer.model.Journey.from(
            listOf(
                dev.mahlernim.timelinevisualizer.model.GeoPoint(java.time.Instant.EPOCH, 37.55, 126.92),
                dev.mahlernim.timelinevisualizer.model.GeoPoint(java.time.Instant.EPOCH.plusSeconds(3600), 37.58, 127.02),
            ),
            1970,
        )
        val method = MainActivity::class.java.getDeclaredMethod(
            "applySelectedJourney",
            dev.mahlernim.timelinevisualizer.model.Journey::class.java,
            Int::class.javaPrimitiveType,
        ).apply { isAccessible = true }
        method.invoke(activity, selected, 0)
        shadowOf(Looper.getMainLooper()).idle()

        val timelineView = activity.findViewById<dev.mahlernim.timelinevisualizer.ui.TimelineView>(R.id.timelineView)
        assertEquals(null, timelineView.journey)
        val dialog = ShadowDialog.getLatestDialog() as? AlertDialog
        assertNotNull("Expected updated map privacy dialog before preview", dialog)
        assertTrue(dialog!!.isShowing)

        dialog.getButton(android.content.DialogInterface.BUTTON_POSITIVE).performClick()
        shadowOf(Looper.getMainLooper()).idle()

        assertTrue(
            context.getSharedPreferences("display", Context.MODE_PRIVATE)
                .getBoolean("map_privacy_accepted_v2", false),
        )
        assertEquals(selected, timelineView.journey)
    }

    @Test
    fun retryOfV321VectorRequestWithOnlyV1ConsentRequiresV2AndRewritesAttribution() {
        val prefs = context.getSharedPreferences("display", Context.MODE_PRIVATE)
        prefs.edit()
            .putBoolean("map_privacy_accepted_v1", true)
            .remove("map_privacy_accepted_v2")
            .commit()
        val legacyCartoAttribution = "© OpenStreetMap contributors © CARTO"
        val original = retryRequest().copy(
            title = "Seoul v3.2.1 vector",
            durationSeconds = 42,
            useVectorBasemap = true,
            renderText = dev.mahlernim.timelinevisualizer.render.RenderText.ENGLISH.copy(
                attribution = legacyCartoAttribution,
            ),
        )
        VideoExportRequestStore(context).save(original)
        VideoExportStateStore(context).save(
            VideoExportSnapshot(
                status = VideoExportStatus.FAILED,
                outputUri = original.outputUri,
                title = original.title,
                errorMessage = "Network failed",
                failureKind = dev.mahlernim.timelinevisualizer.export.VideoExportFailureKind.MAP_UNAVAILABLE,
            ),
        )
        val shadowApp = shadowOf(context as android.app.Application)
        shadowApp.clearStartedServices()

        val activity = launchActivity(MainActivity.retryVideoIntent(context))
        waitUntil { (ShadowDialog.getLatestDialog() as? AlertDialog)?.isShowing == true }

        val dialog = ShadowDialog.getLatestDialog() as? AlertDialog
        assertNotNull("Expected v2 map privacy dialog on retry", dialog)
        assertTrue(dialog!!.isShowing)
        assertEquals(null, shadowApp.nextStartedService)
        assertEquals(original.outputUri, VideoExportRequestStore(context).load()?.outputUri)

        dialog.getButton(android.content.DialogInterface.BUTTON_NEGATIVE).performClick()
        shadowOf(Looper.getMainLooper()).idle()
        assertFalse(prefs.getBoolean("map_privacy_accepted_v2", false))
        assertEquals(null, shadowApp.nextStartedService)
        assertEquals(original.outputUri, VideoExportRequestStore(context).load()?.outputUri)

        controller.newIntent(MainActivity.retryVideoIntent(context))
        waitUntil { (ShadowDialog.getLatestDialog() as? AlertDialog)?.isShowing == true }
        val retryDialog = ShadowDialog.getLatestDialog() as? AlertDialog
        assertNotNull("Expected v2 map privacy dialog on second retry", retryDialog)
        assertTrue(retryDialog!!.isShowing)
        retryDialog.getButton(android.content.DialogInterface.BUTTON_POSITIVE).performClick()

        waitUntil { VideoExportRequestStore(context).load()?.outputUri != original.outputUri }
        assertTrue(prefs.getBoolean("map_privacy_accepted_v2", false))
        val started = mutableListOf<Intent>()
        while (true) {
            val next = shadowApp.nextStartedService ?: break
            started += next
        }
        assertEquals(
            1,
            started.count { it.component?.className == VideoExportService::class.java.name },
        )
        val saved = VideoExportRequestStore(context).load()!!
        assertEquals(activity.getString(R.string.map_attribution_protomaps), saved.renderText.attribution)
        assertEquals(original.title, saved.title)
        assertEquals(original.durationSeconds, saved.durationSeconds)
        assertEquals(original.cameraSettings, saved.cameraSettings)
        assertTrue(saved.useVectorBasemap)
    }

    @Test
    fun resumeOfV321RunningVectorRequestWithOnlyV1ConsentWaitsForV2Acceptance() {
        val prefs = context.getSharedPreferences("display", Context.MODE_PRIVATE)
        prefs.edit()
            .putBoolean("map_privacy_accepted_v1", true)
            .remove("map_privacy_accepted_v2")
            .commit()
        val original = retryRequest().copy(
            title = "Running v3.2.1 vector",
            useVectorBasemap = true,
            renderText = dev.mahlernim.timelinevisualizer.render.RenderText.ENGLISH.copy(
                attribution = "© OpenStreetMap contributors © CARTO",
            ),
        )
        VideoExportRequestStore(context).save(original)
        VideoExportStateStore(context).save(
            VideoExportSnapshot(
                status = VideoExportStatus.RUNNING,
                outputUri = original.outputUri,
                title = original.title,
            ),
        )
        val shadowApp = shadowOf(context as android.app.Application)
        shadowApp.clearStartedServices()

        launchActivity()
        shadowOf(Looper.getMainLooper()).idle()

        val dialog = ShadowDialog.getLatestDialog() as? AlertDialog
        assertNotNull("Expected v2 map privacy dialog before resuming export", dialog)
        assertTrue(dialog!!.isShowing)
        assertEquals(null, shadowApp.nextStartedService)

        dialog.getButton(android.content.DialogInterface.BUTTON_NEGATIVE).performClick()
        shadowOf(Looper.getMainLooper()).idle()
        assertFalse(prefs.getBoolean("map_privacy_accepted_v2", false))
        assertEquals(null, shadowApp.nextStartedService)

        val resumeMethod = MainActivity::class.java.getDeclaredMethod("resumePendingVideoExportIfNeeded")
            .apply { isAccessible = true }
        resumeMethod.invoke(controller.get())
        shadowOf(Looper.getMainLooper()).idle()
        val resumedDialog = ShadowDialog.getLatestDialog() as? AlertDialog
        assertNotNull(resumedDialog)
        resumedDialog!!.getButton(android.content.DialogInterface.BUTTON_POSITIVE).performClick()
        shadowOf(Looper.getMainLooper()).idle()

        assertTrue(prefs.getBoolean("map_privacy_accepted_v2", false))
        val started = mutableListOf<Intent>()
        while (true) {
            val next = shadowApp.nextStartedService ?: break
            started += next
        }
        assertEquals(
            1,
            started.count { it.component?.className == VideoExportService::class.java.name },
        )
    }

    @Test
    fun retryOfImageMapRequestKeepsCartoAttribution() {
        acceptPrivacyDisclosure()
        val original = retryRequest().copy(
            title = "Image map retry",
            durationSeconds = 27,
            useVectorBasemap = false,
            renderText = dev.mahlernim.timelinevisualizer.render.RenderText.ENGLISH.copy(
                attribution = "© OpenStreetMap contributors © Protomaps",
            ),
        )
        VideoExportRequestStore(context).save(original)

        val activity = launchActivity(MainActivity.retryVideoIntent(context))
        waitUntil { VideoExportRequestStore(context).load()?.outputUri != original.outputUri }

        val saved = VideoExportRequestStore(context).load()!!
        assertEquals(activity.getString(R.string.map_attribution), saved.renderText.attribution)
        assertFalse(saved.useVectorBasemap)
        assertEquals(original.title, saved.title)
        assertEquals(original.durationSeconds, saved.durationSeconds)
        assertEquals(original.cameraSettings, saved.cameraSettings)
    }

    private fun postCompletionNotification() {
        val manager = context.getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(
            NotificationChannel(
                testNotificationChannel,
                "Test completion",
                NotificationManager.IMPORTANCE_DEFAULT,
            ),
        )
        manager.notify(
            VideoExportService.RESULT_NOTIFICATION_ID,
            Notification.Builder(context, testNotificationChannel)
                .setSmallIcon(R.drawable.ic_launcher_foreground)
                .setContentTitle("Completed video")
                .build(),
        )
    }

    private fun assertCompletionNotificationDismissed() {
        val active = context.getSystemService(NotificationManager::class.java).activeNotifications
        assertTrue(active.none { it.id == VideoExportService.RESULT_NOTIFICATION_ID })
    }

    private fun assertCompactButtons() {
        val activity = launchActivity()
        measureActivity(activity)
        assertSingleLineButtons(activity.window.decorView)
        activity.findViewById<View>(R.id.navigationCreate).performClick()
        measureActivity(activity)
        assertSingleLineButtons(activity.findViewById(R.id.newVideoScreen))
        activity.findViewById<View>(R.id.navigationSettings).performClick()
        measureActivity(activity)
        assertSingleLineButtons(activity.findViewById(R.id.settingsScreen))
        controller.newIntent(MainActivity.playbackIntent(context, Uri.parse("content://example/video/layout")))
        measureActivity(activity)
        assertSingleLineButtons(activity.findViewById(R.id.playerScreen))
    }

    private fun measureActivity(activity: MainActivity) {
        val root = activity.window.decorView
        val width = activity.resources.displayMetrics.widthPixels
        val height = activity.resources.displayMetrics.heightPixels
        root.measure(
            View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY),
            View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY),
        )
        root.layout(0, 0, width, height)
    }

    private fun drawActivity(activity: MainActivity) {
        measureActivity(activity)
        val root = activity.window.decorView
        val bitmap = Bitmap.createBitmap(root.width.coerceAtLeast(1), root.height.coerceAtLeast(1), Bitmap.Config.ARGB_8888)
        root.draw(Canvas(bitmap))
        bitmap.recycle()
        shadowOf(Looper.getMainLooper()).idle()
    }

    private fun assertSingleLineButtons(view: View) {
        if (view is MaterialButton && view.visibility == View.VISIBLE) {
            assertTrue("Button wrapped: ${view.text}", view.lineCount <= 1)
        }
        if (view is android.view.ViewGroup) {
            for (index in 0 until view.childCount) assertSingleLineButtons(view.getChildAt(index))
        }
    }

    private fun openCustomDurationDialog(activity: MainActivity) {
        val dropdown = activity.findViewById<AutoCompleteTextView>(R.id.durationDropdown)
        val position = dropdown.adapter.count - 1
        dropdown.onItemClickListener?.onItemClick(null, null, position, position.toLong())
    }

    private fun assertNavigationItemsInsideBounds(navigation: ViewGroup) {
        for (itemId in listOf(R.id.navigationVideos, R.id.navigationCreate, R.id.navigationSettings)) {
            val item = navigation.findViewById<ViewGroup>(itemId)
            val icon = item.findViewById<View>(com.google.android.material.R.id.navigation_bar_item_icon_view)
            val label = item.findViewById<TextView>(com.google.android.material.R.id.navigation_bar_item_large_label_view)
            assertTrue(icon.top >= 0 && icon.bottom <= item.height)
            assertTrue(label.height > 0 && label.top >= 0 && label.bottom <= item.height)
            assertTrue(item.top >= 0 && item.bottom <= navigation.height - navigation.paddingBottom)
        }
    }

    private fun resolvedBoolean(activity: MainActivity, attribute: Int): Boolean {
        val value = TypedValue()
        assertTrue(activity.theme.resolveAttribute(attribute, value, true))
        return value.data != 0
    }

    private fun resolvedColor(activity: MainActivity, attribute: Int): Int {
        val value = TypedValue()
        assertTrue(activity.theme.resolveAttribute(attribute, value, true))
        return value.data
    }

    private fun waitUntil(condition: () -> Boolean) {
        repeat(200) {
            shadowOf(Looper.getMainLooper()).idle()
            if (condition()) return
            Thread.sleep(10)
        }
        error("The asynchronous activity operation did not finish")
    }

    private fun retryRequest(): VideoExportRequest = VideoExportRequest(
        outputUri = "content://example/discarded-output",
        journey = Journey.from(
            listOf(
                GeoPoint(Instant.parse("2026-01-01T00:00:00Z"), 37.5, 127.0),
                GeoPoint(Instant.parse("2026-01-01T01:00:00Z"), 37.6, 127.1),
            ),
            TimelinePeriod.sameYear(2026),
        ),
        title = "Retry test",
        durationSeconds = 30,
    )

    private fun pendingDestinationRequest(title: String, latitude: Double): VideoExportRequest = VideoExportRequest(
        outputUri = "",
        journey = Journey.from(
            listOf(
                GeoPoint(Instant.parse("2026-01-01T00:00:00Z"), latitude, 127.0),
                GeoPoint(Instant.parse("2026-01-01T01:00:00Z"), latitude + 0.01, 127.01),
            ),
            2026,
        ),
        title = title,
        durationSeconds = 45,
    )

    private fun repoRoot(): File {
        var current = File(System.getProperty("user.dir") ?: error("Working directory unavailable")).absoluteFile
        while (!File(current, "settings.gradle.kts").isFile) {
            current = current.parentFile ?: error("Repository root unavailable")
        }
        return current
    }

    @Test
    fun currentPeriodAndProjectDatesClampInvertedMonthRange() {
        val activity = launchActivity()
        setPrivateField(activity, "activeProjectKind", TripKind.TRIP)
        setPrivateField(activity, "exactDateRangeEnabled", false)
        setPrivateField(activity, "selectedStartYear", 2026)
        setPrivateField(activity, "selectedEndYear", 2026)
        setPrivateField(activity, "selectedStartMonth", 12)
        setPrivateField(activity, "selectedEndMonth", 1)

        val currentPeriodMethod = MainActivity::class.java.getDeclaredMethod("currentPeriod").apply { isAccessible = true }
        val currentProjectDatesMethod = MainActivity::class.java.getDeclaredMethod("currentProjectDates").apply { isAccessible = true }

        val period = currentPeriodMethod.invoke(activity) as TimelinePeriod
        assertEquals(TimelinePeriod(YearMonth.of(2026, 12), YearMonth.of(2026, 12)), period)
        assertEquals(
            LocalDate.of(2026, 12, 1) to LocalDate.of(2026, 12, 31),
            currentProjectDatesMethod.invoke(activity),
        )

        setPrivateField(activity, "activeProjectKind", TripKind.MONTHLY_RECAP)
        setPrivateField(activity, "endPeriodEnabled", false)
        setPrivateField(activity, "selectedStartMonth", 8)
        setPrivateField(activity, "selectedEndMonth", 3)
        assertEquals(
            TimelinePeriod(YearMonth.of(2026, 8), YearMonth.of(2026, 8)),
            currentPeriodMethod.invoke(activity),
        )
    }

    @Test
    fun configureYearsResetsStaleCrossYearMonths() {
        val activity = launchActivity()
        val points = listOf(
            GeoPoint(Instant.parse("2026-01-01T00:00:00Z"), 37.5, 127.0),
            GeoPoint(Instant.parse("2026-06-01T00:00:00Z"), 37.6, 127.1),
        )
        val timeline = Timeline(points)
        val journey = Journey.from(points, TimelinePeriod.sameYear(2026))
        setPrivateField(activity, "selectedStartYear", 2025)
        setPrivateField(activity, "selectedEndYear", 2026)
        setPrivateField(activity, "selectedStartMonth", 12)
        setPrivateField(activity, "selectedEndMonth", 1)

        val configureYearsMethod = MainActivity::class.java.getDeclaredMethod(
            "configureYears",
            Timeline::class.java,
            Journey::class.java,
            Int::class.javaPrimitiveType,
            Boolean::class.javaPrimitiveType,
            List::class.java,
        ).apply { isAccessible = true }
        configureYearsMethod.invoke(activity, timeline, journey, 0, false, listOf(2026))

        assertEquals(1, getPrivateField(activity, "selectedStartMonth"))
        assertEquals(12, getPrivateField(activity, "selectedEndMonth"))
        val currentPeriodMethod = MainActivity::class.java.getDeclaredMethod("currentPeriod").apply { isAccessible = true }
        assertEquals(TimelinePeriod.sameYear(2026), currentPeriodMethod.invoke(activity))
    }

    private fun getPrivateField(activity: MainActivity, name: String): Any? =
        MainActivity::class.java.getDeclaredField(name).apply { isAccessible = true }.get(activity)

    private fun setPrivateField(activity: MainActivity, name: String, value: Any?) {
        MainActivity::class.java.getDeclaredField(name).apply { isAccessible = true }.set(activity, value)
    }

    private fun launchActivity(intent: Intent? = null): MainActivity {
        controller = if (intent == null) {
            Robolectric.buildActivity(MainActivity::class.java)
        } else {
            Robolectric.buildActivity(MainActivity::class.java, intent)
        }.setup()
        return controller.get()
    }
}
