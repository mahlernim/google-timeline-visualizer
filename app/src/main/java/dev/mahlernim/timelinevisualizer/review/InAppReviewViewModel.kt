package dev.mahlernim.timelinevisualizer.review

import android.content.SharedPreferences
import androidx.lifecycle.ViewModel
import dev.mahlernim.timelinevisualizer.export.VideoExportSnapshot
import dev.mahlernim.timelinevisualizer.export.VideoExportStatus

/**
 * Holds session-scoped In-App Review eligibility across Activity recreations while
 * ignoring terminal export snapshots restored from an earlier session on cold launch.
 */
class InAppReviewViewModel(
    preferences: SharedPreferences,
    initialExportSnapshot: VideoExportSnapshot = VideoExportSnapshot(),
) : ViewModel() {
    val eligibility = InAppReviewEligibility(preferences)
    private var lastObservedSnapshot: VideoExportSnapshot = initialExportSnapshot

    init {
        if (initialExportSnapshot.status == VideoExportStatus.COMPLETE) {
            eligibility.recordRestoredCompletedExport(initialExportSnapshot.outputUri)
        }
    }

    fun onExportSnapshot(snapshot: VideoExportSnapshot) {
        if (snapshot == lastObservedSnapshot) return
        lastObservedSnapshot = snapshot
        when (snapshot.status) {
            VideoExportStatus.COMPLETE -> eligibility.recordCompletedExport(snapshot.outputUri)
            VideoExportStatus.CANCELLED,
            VideoExportStatus.FAILED,
            -> eligibility.recordSessionIssue()
            VideoExportStatus.IDLE,
            VideoExportStatus.RUNNING,
            -> Unit
        }
    }
}
