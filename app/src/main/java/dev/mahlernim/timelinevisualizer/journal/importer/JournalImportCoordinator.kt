package dev.mahlernim.timelinevisualizer.journal.importer

import android.app.Activity
import android.net.Uri
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import dev.mahlernim.timelinevisualizer.R
import dev.mahlernim.timelinevisualizer.journal.JournalEntity
import dev.mahlernim.timelinevisualizer.journal.JournalImportResult
import dev.mahlernim.timelinevisualizer.journal.JournalMatchClassification
import dev.mahlernim.timelinevisualizer.journal.JournalRepository
import java.util.UUID
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

internal data class SavedImport(
    val journalId: String,
    val result: JournalImportResult,
    val previousJournal: JournalEntity?,
)

/** The transaction is final before any UI or reminder updates begin. */
internal suspend fun deliverJournalImport(
    save: suspend () -> SavedImport?,
    refresh: suspend (SavedImport) -> Unit,
    onFailure: (Int, Exception) -> Unit,
) {
    var committed = false
    try {
        val saved = save() ?: return
        committed = saved.result is JournalImportResult.Committed
        refresh(saved)
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (error: Exception) {
        val message = if (committed) R.string.journal_import_saved_refresh_failed
            else R.string.journal_import_failed_preserved
        onFailure(message, error)
    }
}

/** One foreground import. A dismissed decision never reaches the repository write. */
internal class JournalImportCoordinator(
    private val activity: Activity,
    private val journalRepository: JournalRepository,
    private val onInitial: (Boolean) -> Unit,
    private val onStage: (Int, Long?, Long?) -> Unit,
    private val onProgress: (Int, Int) -> Unit,
) {
    suspend fun save(uri: Uri, remindersAllowed: Boolean): SavedImport? {
        val sourceSize = withContext(Dispatchers.IO) { activity.timelineFileSize(uri) }
        onStage(R.string.reading_timeline, 0L, sourceSize)
        val existing = withContext(Dispatchers.IO) { journalRepository.primaryJournal() }
        onInitial(existing == null)
        val adapted = withContext(Dispatchers.IO) {
            activity.contentResolver.openInputStream(uri)?.buffered()?.use { input ->
                TimelineJournalImportAdapter().adapt(
                    input = input,
                    sourceName = activity.timelineDisplayName(uri),
                    importedAtEpochMillis = System.currentTimeMillis(),
                    matchClassification = if (existing == null) {
                        JournalMatchClassification.NEW_JOURNAL
                    } else {
                        JournalMatchClassification.UNCERTAIN
                    },
                    onBytesRead = { bytesRead ->
                        activity.runOnUiThread {
                            onStage(
                                R.string.reading_timeline,
                                bytesRead,
                                sourceSize,
                            )
                        }
                    },
                )
            } ?: error("Timeline document is unavailable")
        }
        var choice = JournalImportChoice.MERGE
        var previousBatchCount = 0
        var classification = JournalMatchClassification.NEW_JOURNAL
        if (existing != null) {
            onStage(R.string.journal_import_checking, null, null)
            val duplicate = withContext(Dispatchers.IO) {
                journalRepository.committedImport(existing.id, adapted.sourceHash)
            }
            if (duplicate != null) {
                return SavedImport(existing.id, JournalImportResult.AlreadyImported(duplicate.id), existing)
            }
            val likelySame = withContext(Dispatchers.IO) {
                journalRepository.hasLikelySameDetailedIdentity(existing.id, adapted.detailedObservations)
            }
            classification = JournalMatchClassification.LIKELY_SAME
            if (!likelySame) {
                val (saved, count) = withContext(Dispatchers.IO) {
                    journalRepository.status(existing.id) to journalRepository.committedImportCount(existing.id)
                }
                previousBatchCount = count
                val bounds = withContext(Dispatchers.Default) {
                    adapted.detailedObservations.minOfOrNull { it.instantEpochMillis } to
                        adapted.detailedObservations.maxOfOrNull { it.instantEpochMillis }
                }
                val message = activity.getString(
                    R.string.journal_import_mismatch_message,
                    activity.formatJournalRange(saved?.detailedStartEpochMillis, saved?.detailedEndEpochMillis),
                    activity.formatJournalRange(bounds.first, bounds.second),
                )
                choice = chooseJournalImport(message)
                if (choice == JournalImportChoice.CANCEL) return null
                classification = if (choice == JournalImportChoice.REPLACE) {
                    JournalMatchClassification.NEW_JOURNAL
                } else {
                    JournalMatchClassification.EXPLICITLY_APPROVED
                }
            }
        }
        val journal = existing?.takeUnless { choice == JournalImportChoice.REPLACE } ?: JournalEntity(
            id = UUID.randomUUID().toString(),
            name = existing?.name ?: activity.getString(R.string.timeline_data),
            isPrimary = true,
            createdAtEpochMillis = System.currentTimeMillis(),
            reminderEnabled = existing?.reminderEnabled ?: remindersAllowed,
        )
        onStage(R.string.journal_import_saving, null, null)
        val classified = adapted.copy(matchClassification = classification)
        val result = withContext(Dispatchers.IO) {
            val progress: (Int, Int) -> Unit = { processed, total ->
                activity.runOnUiThread { onProgress(processed, total) }
            }
            when {
                existing == null -> journalRepository.createJournalAndImport(journal, classified, progress)
                choice == JournalImportChoice.REPLACE -> journalRepository.replaceJournalAndImport(
                    existing.id, previousBatchCount, journal, classified, progress,
                )
                else -> journalRepository.import(journal.id, classified, progress)
            }
        }
        return SavedImport(journal.id, result, existing?.takeIf { it.id == journal.id })
    }

    private enum class JournalImportChoice { MERGE, REPLACE, CANCEL }

    private suspend fun chooseJournalImport(message: String): JournalImportChoice {
        val selected = CompletableDeferred<JournalImportChoice>()
        val dialog = MaterialAlertDialogBuilder(activity)
            .setTitle(R.string.journal_import_mismatch_title)
            .setMessage(message)
            .setPositiveButton(R.string.journal_merge) { _, _ -> selected.complete(JournalImportChoice.MERGE) }
            .setNeutralButton(R.string.journal_replace) { _, _ -> selected.complete(JournalImportChoice.REPLACE) }
            .setNegativeButton(R.string.cancel, null)
            .setOnDismissListener { selected.complete(JournalImportChoice.CANCEL) }
            .show()
        val choice = try { selected.await() } finally { dialog.dismiss() }
        if (choice != JournalImportChoice.REPLACE) return choice

        val confirmed = CompletableDeferred<Boolean>()
        val confirmation = MaterialAlertDialogBuilder(activity)
            .setTitle(R.string.journal_replace)
            .setMessage(R.string.journal_replace_warning)
            .setPositiveButton(R.string.journal_replace) { _, _ -> confirmed.complete(true) }
            .setNegativeButton(R.string.cancel, null)
            .setOnDismissListener { confirmed.complete(false) }
            .show()
        return try {
            if (confirmed.await()) JournalImportChoice.REPLACE else JournalImportChoice.CANCEL
        } finally {
            confirmation.dismiss()
        }
    }
}
