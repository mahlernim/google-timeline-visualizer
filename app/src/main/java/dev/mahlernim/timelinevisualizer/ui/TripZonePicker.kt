package dev.mahlernim.timelinevisualizer.ui

import android.app.Activity
import android.view.WindowManager
import android.widget.ArrayAdapter
import android.widget.SearchView
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import dev.mahlernim.timelinevisualizer.R
import dev.mahlernim.timelinevisualizer.databinding.DialogTripZoneBinding
import java.time.ZoneId
import java.util.Locale

private val TRIP_ZONE_ALIASES: Map<String, Set<String>> = mapOf(
    "wib" to setOf("Asia/Jakarta", "Asia/Pontianak"),
    "wita" to setOf("Asia/Makassar"),
    "wit" to setOf("Asia/Jayapura"),
    "myt" to setOf("Asia/Kuala_Lumpur", "Asia/Kuching"),
    "bali" to setOf("Asia/Makassar"),
    "indonesia" to setOf("Asia/Jakarta", "Asia/Pontianak", "Asia/Makassar", "Asia/Jayapura"),
    "malaysia" to setOf("Asia/Kuala_Lumpur", "Asia/Kuching"),
    "ist" to setOf("Asia/Kolkata"),
    "india" to setOf("Asia/Kolkata"),
    "bengaluru" to setOf("Asia/Kolkata"),
    "bangalore" to setOf("Asia/Kolkata"),
    "mumbai" to setOf("Asia/Kolkata"),
    "delhi" to setOf("Asia/Kolkata"),
    "new delhi" to setOf("Asia/Kolkata"),
    "chennai" to setOf("Asia/Kolkata"),
    "hyderabad" to setOf("Asia/Kolkata"),
    "kochi" to setOf("Asia/Kolkata"),
    "pune" to setOf("Asia/Kolkata"),
    "calcutta" to setOf("Asia/Kolkata"),
    "gst" to setOf("Asia/Dubai"),
    "uae" to setOf("Asia/Dubai"),
    "united arab emirates" to setOf("Asia/Dubai"),
    "abu dhabi" to setOf("Asia/Dubai"),
    "sharjah" to setOf("Asia/Dubai"),
    "ajman" to setOf("Asia/Dubai"),
    "al ain" to setOf("Asia/Dubai"),
    // AST is both Arabia Standard Time and Atlantic Standard Time.
    "ast" to setOf("Asia/Riyadh", "America/Halifax", "America/Puerto_Rico", "Atlantic/Bermuda"),
    "saudi" to setOf("Asia/Riyadh"),
    "saudi arabia" to setOf("Asia/Riyadh"),
    "ksa" to setOf("Asia/Riyadh"),
    "jeddah" to setOf("Asia/Riyadh"),
    "mecca" to setOf("Asia/Riyadh"),
    "makkah" to setOf("Asia/Riyadh"),
    "medina" to setOf("Asia/Riyadh"),
    "madinah" to setOf("Asia/Riyadh"),
    "dammam" to setOf("Asia/Riyadh"),
    "khobar" to setOf("Asia/Riyadh"),
    "al khobar" to setOf("Asia/Riyadh"),
    "slst" to setOf("Asia/Colombo"),
    "sri lanka" to setOf("Asia/Colombo"),
    "kandy" to setOf("Asia/Colombo"),
    "galle" to setOf("Asia/Colombo"),
    "negombo" to setOf("Asia/Colombo"),
    "pkt" to setOf("Asia/Karachi"),
    "pakistan" to setOf("Asia/Karachi"),
    "lahore" to setOf("Asia/Karachi"),
    "islamabad" to setOf("Asia/Karachi"),
    "rawalpindi" to setOf("Asia/Karachi"),
    "faisalabad" to setOf("Asia/Karachi"),
)

internal fun filterTripZones(zones: List<String>, query: String): List<String> {
    val trimmed = query.trim()
    if (trimmed.isEmpty()) return zones
    val ianaTerm = trimmed.replace(' ', '_')
    val lower = trimmed.lowercase(Locale.ROOT)
    val exactAliasMatches = TRIP_ZONE_ALIASES[lower].orEmpty()
    val aliasMatches = exactAliasMatches.ifEmpty {
        if (lower.length >= 2) {
            TRIP_ZONE_ALIASES.entries
                .filter { (alias, _) -> alias.startsWith(lower) }
                .flatMapTo(mutableSetOf()) { (_, zoneIds) -> zoneIds }
        } else {
            emptySet()
        }
    }
    val matches = zones.filter { it.contains(ianaTerm, ignoreCase = true) || it in aliasMatches }
    if (exactAliasMatches.isEmpty()) return matches
    val (prioritized, rest) = matches.partition { it in exactAliasMatches }
    return prioritized + rest
}

internal fun Activity.showTripZonePicker(current: ZoneId, onSelected: (ZoneId) -> Unit) {
    val picker = DialogTripZoneBinding.inflate(layoutInflater)
    val zones = (ZoneId.getAvailableZoneIds() + current.id).sorted()
    val dialog = MaterialAlertDialogBuilder(this)
        .setTitle(R.string.trip_time_zone)
        .setView(picker.root)
        .setNegativeButton(R.string.cancel, null)
        .create()

    fun showMatches(query: String) {
        val trimmed = query.trim()
        val matches = filterTripZones(zones, query)
        picker.zones.adapter = ArrayAdapter(this, android.R.layout.simple_list_item_single_choice, matches)
        val selected = matches.indexOf(current.id)
        if (selected >= 0) {
            picker.zones.setItemChecked(selected, true)
            if (trimmed.isEmpty()) picker.zones.setSelection(selected)
        }
    }

    picker.zoneSearch.setOnQueryTextListener(object : SearchView.OnQueryTextListener {
        override fun onQueryTextSubmit(query: String) = false
        override fun onQueryTextChange(newText: String): Boolean {
            showMatches(newText)
            return true
        }
    })
    picker.zones.setOnItemClickListener { parent, _, index, _ ->
        val selected = ZoneId.of(parent.getItemAtPosition(index) as String)
        dialog.dismiss()
        onSelected(selected)
    }
    showMatches("")
    dialog.window?.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN)
    dialog.show()
}
