package dev.mahlernim.timelinevisualizer.journal.importer

import android.content.Context
import dev.mahlernim.timelinevisualizer.R
import dev.mahlernim.timelinevisualizer.journal.JournalStatusSnapshot
import dev.mahlernim.timelinevisualizer.journal.inclusiveCalendarDayCount
import java.text.DateFormat
import java.text.NumberFormat
import java.util.Date

private fun Context.formatJournalDate(epochMillis: Long): String =
    DateFormat.getDateInstance(DateFormat.MEDIUM).format(Date(epochMillis))

internal fun Context.formatJournalRange(startEpochMillis: Long?, endEpochMillis: Long?): String =
    if (startEpochMillis == null || endEpochMillis == null) {
        getString(R.string.timeline_range_unavailable)
    } else {
        getString(
            R.string.timeline_raw_points_available,
            formatJournalDate(startEpochMillis),
            formatJournalDate(endEpochMillis),
        )
    }

private fun Context.formatJournalCoverageDays(startEpochMillis: Long?, endEpochMillis: Long?): String {
    val dayCount = inclusiveCalendarDayCount(startEpochMillis, endEpochMillis)
    return resources.getQuantityString(R.plurals.journal_coverage_days, dayCount, dayCount)
}

internal fun Context.journalStatusDetail(status: JournalStatusSnapshot): String = getString(
    R.string.journal_status_detail,
    formatJournalRange(status.detailedStartEpochMillis, status.detailedEndEpochMillis),
    formatJournalCoverageDays(status.detailedStartEpochMillis, status.detailedEndEpochMillis),
    NumberFormat.getIntegerInstance().format(status.preservedObservationCount),
    formatJournalRange(status.journal.semanticStartEpochMillis, status.journal.semanticEndEpochMillis),
    formatJournalCoverageDays(status.journal.semanticStartEpochMillis, status.journal.semanticEndEpochMillis),
    NumberFormat.getIntegerInstance().format(status.semanticEntryCount),
    DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT).format(
        Date(status.lastSuccessfulImportAtEpochMillis ?: status.journal.createdAtEpochMillis),
    ),
)
