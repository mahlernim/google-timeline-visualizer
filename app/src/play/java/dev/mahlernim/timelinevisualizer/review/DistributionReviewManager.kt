package dev.mahlernim.timelinevisualizer.review

import androidx.appcompat.app.AppCompatActivity
import com.google.android.play.core.review.ReviewManagerFactory

class DistributionReviewManager(
    private val activity: AppCompatActivity,
) {
    private val reviewManager = ReviewManagerFactory.create(activity)
    private var inFlight = false

    fun requestReviewIfPossible(
        canLaunch: () -> Boolean,
        onLaunched: () -> Unit,
    ) {
        if (inFlight || activity.isFinishing || activity.isDestroyed) return
        inFlight = true
        reviewManager.requestReviewFlow()
            .addOnSuccessListener(activity) { reviewInfo ->
                if (activity.isFinishing || activity.isDestroyed || !canLaunch()) {
                    inFlight = false
                    return@addOnSuccessListener
                }
                onLaunched()
                reviewManager.launchReviewFlow(activity, reviewInfo)
                    .addOnCompleteListener { inFlight = false }
            }
            .addOnFailureListener(activity) {
                inFlight = false
            }
    }
}
