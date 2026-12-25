package dev.mahlernim.timelinevisualizer.review

import android.content.Context
import androidx.test.core.app.ApplicationProvider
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
}
