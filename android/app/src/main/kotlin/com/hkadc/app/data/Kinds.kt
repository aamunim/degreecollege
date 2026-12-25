package com.hkadc.app.data

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

enum class Type { TEXT, RICH, DATE, CHECK, IMAGE, PHOTOS, FILES, CHOICE, URL, CATEGORY, VIDEO_ALBUM }
/** One box of a form. Names, sizes and rules follow src/admin/schema.ts, so both panels write the same documents. */
class Field(
    val key: String, val bn: String, val eng: String, val type: Type = Type.TEXT, val must: Boolean = false, val bi: Boolean = false, val more: Boolean = false, val def: Boolean = false,
    /** Longest side and largest encoded size of the small copy. */
    val side: Int = 0, val max: Int = 0,
    /** Where the id of the full-size copy goes. */
    val idKey: String = "", val options: List<Triple<String, String, String>> = emptyList(), val hintBn: String = "", val hintEn: String = "",
) { val label get() = t(bn, eng); val hint get() = t(hintBn, hintEn) }
class Kind(val col: String, private val bn: String, private val eng: String, private val oneBn: String, private val oneEn: String, val image: String, val fields: List<Field>) {
    val title get() = t(bn, eng); val one get() = t(oneBn, oneEn)
    /** For the activity log, which is always in Bangla. */
    val logged get() = oneBn
}
private const val LATER_BN = "সামনের তারিখ দিলে সেদিন নিজে থেকে প্রকাশ হবে"
private const val LATER_EN = "With a later date it is published by itself that day"

val NOTICES = Kind("notices", "নোটিশ", "Notices", "নোটিশ", "notice", "poster", listOf(
    Field("title", "শিরোনাম", "Title", must = true, bi = true), Field("body", "বিস্তারিত", "Details", Type.RICH, must = true, bi = true),
    Field("files", "সংযুক্ত ফাইল", "Attachments", Type.FILES), Field("poster", "পোস্টার বা ছবি", "Poster or picture", Type.IMAGE, side = 440, max = 35_000, idKey = "photoId"),
    Field("pad", "লেখা থেকে কলেজের প্যাডে PDF", "Make a letterhead PDF of the text", Type.CHECK, def = true),
    Field("category", "বিভাগ", "Category", Type.CATEGORY, must = true), Field("date", "প্রকাশের তারিখ", "Date", Type.DATE, must = true, hintBn = LATER_BN, hintEn = LATER_EN),
    Field("until", "মেয়াদ শেষ", "Last day", Type.DATE, more = true, hintBn = "এরপর নোটিশটি আর্কাইভে চলে যাবে", hintEn = "Afterwards it moves to the archive"),
    Field("urgent", "জরুরি নোটিশ", "Urgent", Type.CHECK, more = true), Field("pinned", "হোমে সবার উপরে", "Keep on top", Type.CHECK, more = true),
))
val SLIDES = Kind("slides", "হোম স্লাইডার", "Home slider", "স্লাইড", "slide", "image", listOf(
    Field("image", "ছবি", "Picture", Type.IMAGE, must = true, side = 240, max = 14_000, idKey = "photoId", hintBn = "আড়াআড়ি ছবি সবচেয়ে ভালো দেখায়", hintEn = "Landscape pictures look best"),
    Field("title", "শিরোনাম", "Title", bi = true), Field("text", "ছোট বিবরণ", "Short text", bi = true), Field("on", "স্লাইড চালু", "Show this slide", Type.CHECK, def = true),
    Field("from", "কবে থেকে দেখাবে", "Show from", Type.DATE, more = true), Field("until", "কবে পর্যন্ত", "Show until", Type.DATE, more = true),
    Field("button", "বাটনের লেখা", "Button text", bi = true, more = true), Field("link", "বাটনের লিংক", "Button link", more = true, hintBn = "সাইটের পাতা (/admission) বা পুরো লিংক (https://…)", hintEn = "A page (/admission) or a full link (https://…)"),
    Field("focus", "ছবির কোন অংশ থাকবে", "Part of the picture to keep", Type.CHOICE, more = true, options = listOf(Triple("top", "উপরের অংশ", "Top"), Triple("center", "মাঝের অংশ", "Middle"), Triple("bottom", "নিচের অংশ", "Bottom"))),
    Field("mobile", "মোবাইলের জন্য আলাদা ছবি", "Another picture for phones", Type.IMAGE, more = true, side = 240, max = 14_000, idKey = "mobileId"),
))
val VIDEOS = Kind("videos", "ভিডিও", "Videos", "ভিডিও", "video", "image", listOf(
    Field("url", "YouTube বা Facebook লিংক", "YouTube or Facebook link", Type.URL, must = true), Field("title", "শিরোনাম", "Title", must = true, bi = true), Field("date", "তারিখ", "Date", Type.DATE, must = true),
    Field("image", "প্রচ্ছদ ছবি", "Cover picture", Type.IMAGE, side = 640, max = 60_000, hintBn = "YouTube-এর প্রচ্ছদ নিজেই আসে। Facebook ভিডিওর জন্য একটি ছবি দিন।", hintEn = "YouTube covers come by themselves. Add one for Facebook videos."),
    Field("albumId", "ভিডিও অ্যালবাম", "Video album", Type.VIDEO_ALBUM, more = true), Field("featured", "হোমে প্রধান ভিডিও", "Main video on the home page", Type.CHECK, more = true), Field("tall", "লম্বা ভিডিও (Shorts)", "Tall video (Shorts)", Type.CHECK, more = true),
))
val NEWS = Kind("news", "সংবাদ", "News", "সংবাদ", "news item", "image", listOf(
    Field("title", "শিরোনাম", "Title", must = true, bi = true), Field("body", "বিস্তারিত", "Details", Type.RICH, must = true, bi = true),
    Field("image", "প্রধান ছবি", "Main picture", Type.IMAGE, side = 800, max = 100_000), Field("photoIds", "আরও ছবি", "More pictures", Type.PHOTOS), Field("date", "প্রকাশের তারিখ", "Date", Type.DATE, must = true, hintBn = LATER_BN, hintEn = LATER_EN),
    Field("category", "বিভাগ", "Category", more = true, hintBn = "যেমন: একাডেমিক, ক্রীড়া, সংস্কৃতি, অর্জন", hintEn = "Such as academic, sports, culture"), Field("author", "লেখক", "Written by", more = true),
    Field("video", "ভিডিওর লিংক", "Video link", Type.URL, more = true, hintBn = "YouTube বা Facebook", hintEn = "YouTube or Facebook"), Field("featured", "প্রধান সংবাদ", "Main story", Type.CHECK, more = true),
))
val ALBUMS = Kind("albums", "গ্যালারি", "Gallery", "অ্যালবাম", "album", "cover", listOf(
    Field("title", "অ্যালবামের নাম", "Album name", must = true, bi = true), Field("date", "তারিখ", "Date", Type.DATE, must = true),
    Field("link", "Google Photos অ্যালবামের লিংক", "Google Photos album link", Type.URL, more = true),
))
val KINDS = listOf(NOTICES, SLIDES, ALBUMS, VIDEOS, NEWS).associateBy { it.col }

/** Where a YouTube address leads, or nothing. */
private val YOUTUBE = Regex("""^https?://(?:(?:www\.|m\.)?youtube(?:-nocookie)?\.com/(?:watch\?(?:[^#]*&)?v=|shorts/|embed/|live/)|youtu\.be/)([\w-]{11})(?![\w-])""")
private val FACEBOOK = Regex("""^https?://(?:(?:www|m|web)\.)?(?:facebook\.com|fb\.watch)/\S+""")
fun youtube(url: String) = YOUTUBE.find(url.trim())?.groupValues?.get(1).orEmpty()
fun onFacebook(url: String) = FACEBOOK.containsMatchIn(url.trim())
fun coverOf(d: Doc, kind: Kind) = d.s(kind.image).ifEmpty { if (kind.col == "videos") youtube(d.s("url")).let { if (it.isEmpty()) "" else "https://i.ytimg.com/vi/$it/hqdefault.jpg" } else "" }

/**
 * What is being written. Kept in a file as it changes, because phones often close an app while its camera is open.
 * Pictures wait here as data until saving; each gets its id as soon as it is stored, so trying again sends nothing twice.
 */
class Form(val kind: Kind, val old: Doc?, initial: JSONObject? = null) {
    val texts = mutableStateMapOf<String, String>()
    val checks = mutableStateMapOf<String, Boolean>()
    /** `image` the small copy; `image+` a new full-size copy, "" when the picture was taken away. */
    val images = mutableStateMapOf<String, String>()
    /** {id} of a stored picture or {full} of a new one. */
    val photos = mutableStateListOf<JSONObject>()
    /** Attachments as the website keeps them, new ones with `data`. */
    val files = mutableStateListOf<JSONObject>()
    var share by mutableStateOf(old?.b("share") ?: true)
    var id = old?.id ?: Cloud.newId()
    var memo = old?.s("memo") ?: initial?.optString("memo").orEmpty()
    /** The page's post this was made from. */
    var from = old?.json?.optJSONObject("fb")?.takeIf { it.optBoolean("from") }?.optString("id").orEmpty()
    val stored = HashMap<String, String>()

    init { fill(old?.json ?: JSONObject().put("date", if (kind.col == "slides") "" else Clock.today).apply { initial?.keys()?.forEach { put(it, initial.get(it)) } }); initial?.optString("fbFrom")?.let { if (it.isNotEmpty()) { from = it; share = false } } }
    private fun fill(j: JSONObject) {
        val d = Doc(j)
        for (f in kind.fields) when (f.type) {
            Type.CHECK -> checks[f.key] = d.b(f.key, f.def)
            Type.IMAGE -> { images[f.key] = d.s(f.key); if (j.has(f.key + "+")) images[f.key + "+"] = d.s(f.key + "+") }
            Type.PHOTOS -> { photos.clear(); j.optJSONArray(f.key)?.let { a -> for (i in 0 until a.length()) photos += (a.get(i) as? JSONObject ?: JSONObject().put("id", a.getString(i))) } }
            Type.FILES -> { files.clear(); files += d.docs(f.key).map { it.json }; if (files.isEmpty() && d.s("url").isNotEmpty()) files += JSONObject().put("name", "").put("url", d.s("url")) }
            else -> { texts[f.key] = d.s(f.key).ifEmpty { if (f.key == "focus") "center" else "" }; if (f.bi) texts[f.key + "En"] = d.s(f.key + "En") }
        }
    }
    fun text(key: String) = texts[key].orEmpty()
    /** Differs whenever anything in the form does. Empty and missing are the same; the category fills itself in. */
    fun print() = listOf(texts.filter { it.value.isNotEmpty() && it.key != "category" }.toSortedMap(), texts["category"].takeIf { old != null }, checks.toSortedMap(), images.filter { it.value.isNotEmpty() || it.key.endsWith("+") }.mapValues { it.value.hashCode() }.toSortedMap(), photos.map { it.optString("id") + it.optString("full").hashCode() }, files.map { it.toString().hashCode() }, share).toString()
    private var closed = false
    /** Saved or given up: the kept copy goes, and a late write must not bring it back. */
    fun close(kept: File) = synchronized(this) { closed = true; kept.delete() }
    fun write(to: File) { synchronized(this) {
        if (closed) return
        val j = JSONObject().put("_id", id).put("_share", share).put("_memo", memo).put("_from", from).put("_stored", JSONObject(stored as Map<*, *>))
        texts.forEach { (k, v) -> j.put(k, v) }; checks.forEach { (k, v) -> j.put(k, v) }; images.forEach { (k, v) -> j.put(k, v) }
        for (f in kind.fields) { if (f.type == Type.PHOTOS) j.put(f.key, JSONArray(photos.toList())); if (f.type == Type.FILES) j.put(f.key, JSONArray(files.toList())) }
        val aside = File(to.path + ".new"); aside.writeText(j.toString()); aside.renameTo(to)
    } }
    fun read(from: File): Boolean = runCatching {
        val j = JSONObject(from.readText()); fill(j); id = j.getString("_id"); share = j.getBoolean("_share"); memo = j.getString("_memo"); this.from = j.getString("_from")
        j.getJSONObject("_stored").let { s -> s.keys().forEach { stored[it] = s.getString(it) } }
    }.isSuccess

    /** Why it cannot be saved yet, or nothing. */
    fun wrong(): String {
        for (f in kind.fields) {
            if (f.must && (if (f.type == Type.IMAGE) images[f.key] else if (f.type == Type.CHECK) "x" else texts[f.key]).isNullOrBlank()) return if (f.type == Type.IMAGE) t("একটি ছবি দিন।", "Add a picture.") else t("${f.bn} দিন।", "${f.eng} is missing.")
        }
        if (files.any { it.optString("kind").isEmpty() && !isWeb(it.optString("url").trim()) }) return t("ফাইলের লিংক https:// দিয়ে শুরু হবে।", "A file link starts with https://.")
        val until = text("until"); if (until.isNotEmpty() && until < text("date").ifEmpty { text("from") }) return t("শেষ তারিখ শুরুর তারিখের আগে হতে পারে না।", "The last day is before the first.")
        val video = text(if (kind.col == "videos") "url" else "video"); if (video.isNotBlank() && youtube(video).isEmpty() && !onFacebook(video)) return t("YouTube বা Facebook-এর ভিডিও লিংক দিন।", "Enter a YouTube or Facebook video link.")
        val link = text("link").trim()
        if (link.isNotEmpty() && kind.col == "slides" && !Regex("^(/(?!/)|https?://)").containsMatchIn(link)) return t("বাটনের লিংক / অথবা https:// দিয়ে শুরু হবে।", "The button link starts with / or https://.")
        if (link.isNotEmpty() && kind.col == "albums" && !Regex("^https://(photos\\.app\\.goo\\.gl|photos\\.google\\.com)/").containsMatchIn(link)) return t("Google Photos-এর শেয়ার লিংক দিন।", "Enter a Google Photos share link.")
        return ""
    }
}
