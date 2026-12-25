package dev.mahlernim.timelinevisualizer.review

import android.content.SharedPreferences
import androidx.core.content.edit

/**
 * Ultra-low-intrusion eligibility state machine for Play In-App Review.
 * Requests review at most once per install, only after at least two distinct completed
 * exports, only during a session that just completed a video with zero export failures
 * or cancellations, and never while an update prompt is pending.
 */
class InAppReviewEligibility(
    private val preferences: SharedPreferences,
) {
    private var completedInSession = false
    private var sessionHadIssue = false

    fun recordCompletedExport(outputUri: String?) {
        if (recordOutputUri(outputUri)) {
            completedInSession = true
        }
    }

    /**
     * Records a completed export restored from persisted state on cold launch without
     * marking it as completed during the current session.
     */
    fun recordRestoredCompletedExport(outputUri: String?) {
        recordOutputUri(outputUri)
    }

    private fun recordOutputUri(outputUri: String?): Boolean {
        val uri = outputUri?.takeIf { it.isNotBlank() } ?: return false
        val lastUri = preferences.getString(KEY_LAST_OUTPUT_URI, null)
        if (uri == lastUri) return false
        val nextCount = preferences.getInt(KEY_COMPLETED_COUNT, 0) + 1
        preferences.edit {
            putInt(KEY_COMPLETED_COUNT, nextCount)
            putString(KEY_LAST_OUTPUT_URI, uri)
        }
        return true
    }

    fun recordSessionIssue() {
        sessionHadIssue = true
    }

    fun shouldRequestReview(hasPendingUpdate: Boolean): Boolean {
        if (preferences.getBoolean(KEY_REVIEW_REQUESTED, false)) return false
        if (preferences.getInt(KEY_COMPLETED_COUNT, 0) < MIN_COMPLETED_EXPORTS) return false
        if (!completedInSession) return false
        if (sessionHadIssue) return false
        if (hasPendingUpdate) return false
        return true
    }

    fun markRequested() {
        preferences.edit { putBoolean(KEY_REVIEW_REQUESTED, true) }
        completedInSession = false
    }

    companion object {
        const val MIN_COMPLETED_EXPORTS = 2
        internal const val KEY_COMPLETED_COUNT = "in_app_review_completed_count"
        internal const val KEY_LAST_OUTPUT_URI = "in_app_review_last_output_uri"
        internal const val KEY_REVIEW_REQUESTED = "in_app_review_requested"
    }
}
