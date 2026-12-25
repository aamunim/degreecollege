package com.hkadc.app.data

import org.json.JSONArray
import org.json.JSONObject

/** One item of the college's content, as the website stores it. Anything missing reads as empty. */
class Doc(val json: JSONObject) {
    val id: String get() = s("id")
    fun s(key: String): String = if (json.isNull(key)) "" else json.optString(key)
    fun b(key: String, default: Boolean = false) = json.optBoolean(key, default)
    fun n(key: String) = json.optDouble(key, 0.0).let { if (it.isNaN()) 0.0 else it }
    fun docs(key: String) = json.optJSONArray(key).docs()
    fun strings(key: String) = json.optJSONArray(key)?.let { a -> List(a.length()) { a.optString(it) } }.orEmpty()
    /** In the chosen language: `titleEn` when it is filled in, otherwise `title`. */
    fun local(key: String) = (if (english) s(key + "En") else "").ifBlank { tr(s(key)) }
    /** The end of its address on the website. */
    val key get() = s("slug").ifEmpty { id }

    /** Past its last day; it then moves to the older notices. */
    val ended get() = s("until").let { it.isNotEmpty() && it < Clock.today }
    val isNew get() = Clock.daysUntil(s("date")) in -6..0
    override fun equals(other: Any?) = other is Doc && other.json.toString() == json.toString()
    override fun hashCode() = id.hashCode()
}
fun JSONArray?.docs(): List<Doc> = if (this == null) emptyList() else (0 until length()).mapNotNull { optJSONObject(it)?.let(::Doc) }

/** A link, or a file kept with the site in pieces. */
class Attached(d: Doc) {
    val name = d.s("name"); val url = d.s("url"); val ids = d.strings("ids"); val image = d.s("kind") == "image"; val size = d.n("size").toLong()
    val usable get() = ids.isNotEmpty() || isWeb(url)
}
fun isWeb(url: String) = url.startsWith("https://") || url.startsWith("http://")
fun filesOf(n: Doc) = n.docs("files").map(::Attached).ifEmpty { listOf(Attached(Doc(JSONObject().put("url", n.s("url"))))) }.filter { it.usable }
fun sizeText(bytes: Long) = if (bytes < 1_000_000) "${num(maxOf(1, bytes / 1024))} KB" else "${num("%.1f".format(java.util.Locale.US, bytes / 1048576.0))} MB"

/** Sample details from the first day, which must not appear as facts. */
fun real(v: String) = if (Regex("X{3,}|নমুনা|@example\\.").containsMatchIn(v)) "" else v.trim()
fun dialable(raw: String) = en(raw).replace(Regex("[\\s()-]"), "").takeIf { Regex("^\\+?\\d{6,15}$").matches(it) }.orEmpty()
/** WhatsApp needs the country code without a plus. */
fun whatsapp(raw: String) = dialable(raw).removePrefix("+").removePrefix("00").let { if (it.isEmpty()) "" else "https://wa.me/${if (it.startsWith("0")) "88$it" else it}" }
