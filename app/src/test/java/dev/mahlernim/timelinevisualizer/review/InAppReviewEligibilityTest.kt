package dev.mahlernim.timelinevisualizer.review

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import dev.mahlernim.timelinevisualizer.export.VideoExportSnapshot
import dev.mahlernim.timelinevisualizer.export.VideoExportStatus
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class InAppReviewEligibilityTest {
    private lateinit var preferences: android.content.SharedPreferences

    @Before
    fun setUp() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        preferences = context.getSharedPreferences("review_test", Context.MODE_PRIVATE)
        preferences.edit().clear().commit()
    }

    @Test
    fun firstVideoNeverRequestsReview() {
        val eligibility = InAppReviewEligibility(preferences)
        eligibility.recordCompletedExport("content://media/video/1")
        assertFalse(eligibility.shouldRequestReview(hasPendingUpdate = false))
    }

    @Test
    fun duplicateOutputUriDoesNotDoubleCount() {
        val eligibility = InAppReviewEligibility(preferences)
        eligibility.recordCompletedExport("content://media/video/1")
        eligibility.recordCompletedExport("content://media/video/1")
        assertFalse(eligibility.shouldRequestReview(hasPendingUpdate = false))
    }

    @Test
    fun secondDistinctVideoInCleanSessionRequestsReview() {
        val eligibility = InAppReviewEligibility(preferences)
        eligibility.recordCompletedExport("content://media/video/1")
        eligibility.recordCompletedExport("content://media/video/2")
        assertTrue(eligibility.shouldRequestReview(hasPendingUpdate = false))
    }

    @Test
    fun coldLaunchWithoutCompletionInSessionDoesNotRequestReview() {
        val firstSession = InAppReviewEligibility(preferences)
        firstSession.recordCompletedExport("content://media/video/1")
        firstSession.recordCompletedExport("content://media/video/2")

        val nextSession = InAppReviewEligibility(preferences)
        assertFalse(nextSession.shouldRequestReview(hasPendingUpdate = false))
    }

    @Test
    fun sessionIssueBlocksReviewForThatSession() {
        val eligibility = InAppReviewEligibility(preferences)
        eligibility.recordCompletedExport("content://media/video/1")
        eligibility.recordSessionIssue()
        eligibility.recordCompletedExport("content://media/video/2")
        assertFalse(eligibility.shouldRequestReview(hasPendingUpdate = false))
    }

    @Test
    fun pendingUpdateDefersReviewRequest() {
        val eligibility = InAppReviewEligibility(preferences)
        eligibility.recordCompletedExport("content://media/video/1")
        eligibility.recordCompletedExport("content://media/video/2")
        assertFalse(eligibility.shouldRequestReview(hasPendingUpdate = true))
    }

    @Test
    fun markRequestedPermanentlyPreventsFuturePrompts() {
        val eligibility = InAppReviewEligibility(preferences)
        eligibility.recordCompletedExport("content://media/video/1")
        eligibility.recordCompletedExport("content://media/video/2")
        assertTrue(eligibility.shouldRequestReview(hasPendingUpdate = false))

        eligibility.markRequested()
        assertFalse(eligibility.shouldRequestReview(hasPendingUpdate = false))

        val laterSession = InAppReviewEligibility(preferences)
        laterSession.recordCompletedExport("content://media/video/3")
        assertFalse(laterSession.shouldRequestReview(hasPendingUpdate = false))
    }

    @Test
    fun restoredFailedAndCancelledSnapshotsDoNotBlockCleanSession() {
        val failedVm = InAppReviewViewModel(
            preferences = preferences,
            initialExportSnapshot = VideoExportSnapshot(status = VideoExportStatus.FAILED),
        )
        failedVm.onExportSnapshot(VideoExportSnapshot(status = VideoExportStatus.FAILED))
        failedVm.onExportSnapshot(
            VideoExportSnapshot(status = VideoExportStatus.COMPLETE, outputUri = "content://media/video/1"),
        )
        failedVm.onExportSnapshot(
            VideoExportSnapshot(status = VideoExportStatus.COMPLETE, outputUri = "content://media/video/2"),
        )
        assertTrue(failedVm.eligibility.shouldRequestReview(hasPendingUpdate = false))

        preferences.edit().clear().commit()
        val cancelledVm = InAppReviewViewModel(
            preferences = preferences,
            initialExportSnapshot = VideoExportSnapshot(status = VideoExportStatus.CANCELLED),
        )
        cancelledVm.onExportSnapshot(VideoExportSnapshot(status = VideoExportStatus.CANCELLED))
        cancelledVm.onExportSnapshot(
            VideoExportSnapshot(status = VideoExportStatus.COMPLETE, outputUri = "content://media/video/1"),
        )
        cancelledVm.onExportSnapshot(
            VideoExportSnapshot(status = VideoExportStatus.COMPLETE, outputUri = "content://media/video/2"),
        )
        assertTrue(cancelledVm.eligibility.shouldRequestReview(hasPendingUpdate = false))
    }

    @Test
    fun restoredCompleteSnapshotCountsWithoutEnablingCurrentSessionPrompt() {
        val restored = VideoExportSnapshot(
            status = VideoExportStatus.COMPLETE,
            outputUri = "content://media/video/1",
        )
        val viewModel = InAppReviewViewModel(
            preferences = preferences,
            initialExportSnapshot = restored,
        )
        assertEquals(1, preferences.getInt(InAppReviewEligibility.KEY_COMPLETED_COUNT, 0))
        assertFalse(viewModel.eligibility.shouldRequestReview(hasPendingUpdate = false))

        // Re-emitting the restored snapshot must not mark completedInSession.
        viewModel.onExportSnapshot(restored)
        assertEquals(1, preferences.getInt(InAppReviewEligibility.KEY_COMPLETED_COUNT, 0))
        assertFalse(viewModel.eligibility.shouldRequestReview(hasPendingUpdate = false))

        // A distinct completion in this session reaches 2 and enables review.
        viewModel.onExportSnapshot(
            VideoExportSnapshot(status = VideoExportStatus.COMPLETE, outputUri = "content://media/video/2"),
        )
        assertEquals(2, preferences.getInt(InAppReviewEligibility.KEY_COMPLETED_COUNT, 0))
        assertTrue(viewModel.eligibility.shouldRequestReview(hasPendingUpdate = false))
    }

    @Test
    fun reemittingSameCompleteSnapshotPreservesSessionStateWithoutDoubleCount() {
        val viewModel = InAppReviewViewModel(preferences = preferences)
        val first = VideoExportSnapshot(
            status = VideoExportStatus.COMPLETE,
            outputUri = "content://media/video/1",
        )
        val second = VideoExportSnapshot(
            status = VideoExportStatus.COMPLETE,
            outputUri = "content://media/video/2",
        )
        viewModel.onExportSnapshot(first)
        viewModel.onExportSnapshot(second)
        viewModel.onExportSnapshot(second)
        assertEquals(2, preferences.getInt(InAppReviewEligibility.KEY_COMPLETED_COUNT, 0))
        assertTrue(viewModel.eligibility.shouldRequestReview(hasPendingUpdate = false))
    }

    @Test
    fun sessionIssueSurvivesSubsequentRunningAndCompleteSnapshots() {
        val viewModel = InAppReviewViewModel(preferences = preferences)
        viewModel.onExportSnapshot(
            VideoExportSnapshot(status = VideoExportStatus.COMPLETE, outputUri = "content://media/video/1"),
        )
        viewModel.onExportSnapshot(VideoExportSnapshot(status = VideoExportStatus.CANCELLED))
        viewModel.onExportSnapshot(VideoExportSnapshot(status = VideoExportStatus.RUNNING))
        viewModel.onExportSnapshot(
            VideoExportSnapshot(status = VideoExportStatus.COMPLETE, outputUri = "content://media/video/2"),
        )
        assertFalse(viewModel.eligibility.shouldRequestReview(hasPendingUpdate = false))
    }

    @Test
    fun restoredRunningSnapshotCompletingInSessionEnablesReview() {
        preferences.edit()
            .putInt(InAppReviewEligibility.KEY_COMPLETED_COUNT, 1)
            .putString(InAppReviewEligibility.KEY_LAST_OUTPUT_URI, "content://media/video/1")
            .commit()

        val viewModel = InAppReviewViewModel(
            preferences = preferences,
            initialExportSnapshot = VideoExportSnapshot(status = VideoExportStatus.RUNNING),
        )
        assertFalse(viewModel.eligibility.shouldRequestReview(hasPendingUpdate = false))

        viewModel.onExportSnapshot(
            VideoExportSnapshot(status = VideoExportStatus.COMPLETE, outputUri = "content://media/video/2"),
        )
        assertTrue(viewModel.eligibility.shouldRequestReview(hasPendingUpdate = false))
    }
}
