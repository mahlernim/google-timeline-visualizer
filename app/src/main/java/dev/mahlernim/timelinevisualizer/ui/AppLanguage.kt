package dev.mahlernim.timelinevisualizer.ui

import androidx.core.os.LocaleListCompat
import java.util.Locale

object AppLanguage {
    val supportedTags = listOf("en", "ko", "ja", "zh-CN", "zh-TW", "es", "fr", "de", "pt-BR", "id", "vi", "ms")

    fun selectionIndex(
        languageTags: String,
        fallbackTag: String = "en",
        resolvedChineseTag: String? = null,
    ): Int {
        val candidates = languageTags.ifBlank { fallbackTag }
            .split(',')
            .map { it.trim() }
            .filter { it.isNotEmpty() }
        return candidates.firstNotNullOfOrNull { normalizedTag(it, resolvedChineseTag) }
            ?.let(supportedTags::indexOf)
            ?: 0
    }

    private fun normalizedTag(selected: String, resolvedChineseTag: String?): String? {
        val locale = Locale.forLanguageTag(selected)
        return when {
            supportedTags.contains(selected) -> selected
            locale.language in listOf("en", "ko", "ja", "es", "fr", "de", "vi", "ms") -> locale.language
            locale.language in listOf("id", "in") -> "id"
            locale.language == "pt" && locale.country.equals("BR", ignoreCase = true) -> "pt-BR"
            locale.language == "zh" -> normalizedChineseTag(locale, resolvedChineseTag)
            else -> null
        }
    }

    private fun normalizedChineseTag(locale: Locale, resolvedChineseTag: String?): String? {
        val resolvedFallback = resolvedChineseTag?.takeIf { it == "zh-CN" || it == "zh-TW" }
        return when {
            locale.script.equals("Hans", ignoreCase = true) -> "zh-CN"
            locale.script.equals("Hant", ignoreCase = true) -> "zh-TW"
            locale.country.uppercase(Locale.ROOT) in listOf("CN", "SG") -> "zh-CN"
            locale.country.uppercase(Locale.ROOT) in listOf("TW", "HK", "MO") -> "zh-TW"
            locale.country.equals("MY", ignoreCase = true) -> resolvedFallback ?: "zh-CN"
            else -> resolvedFallback
        }
    }

    fun localesForSelection(position: Int): LocaleListCompat {
        require(position in supportedTags.indices)
        return LocaleListCompat.forLanguageTags(supportedTags[position])
    }
}
