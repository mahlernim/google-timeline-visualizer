package dev.mahlernim.timelinevisualizer.journal.importer

import dev.mahlernim.timelinevisualizer.R
import dev.mahlernim.timelinevisualizer.journal.JournalImportResult
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Test

class JournalImportDeliveryTest {
    @Test
    fun reportsWhetherTheTransactionSucceeded() = runBlocking {
        val messages = mutableListOf<Int>()
        val report = { id: Int, _: Exception -> messages.add(id); Unit }
        val result = JournalImportResult.Committed(
            "batch", 1, 0, 0, JournalImportResult.ChangeKind.INITIAL, 1L, 1L, false, true,
        )
        deliverJournalImport({ error("write") }, { error("unexpected refresh") }, report)
        deliverJournalImport({ SavedImport("id", result, null) }, { error("refresh") }, report)
        deliverJournalImport({ null }, { error("unexpected refresh") }, report)
        assertEquals(
            listOf(R.string.journal_import_failed_preserved, R.string.journal_import_saved_refresh_failed),
            messages,
        )
    }

    @Test(expected = CancellationException::class)
    fun propagatesLifecycleCancellation() = runBlocking {
        deliverJournalImport({ throw CancellationException() }, {}, { _, _ -> error("unexpected message") })
    }
}
