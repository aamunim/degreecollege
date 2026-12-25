package com.hkadc.app.data

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CancellationException
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException

/** One collection as it was last fetched. */
class Shelf { var rows by mutableStateOf<List<Doc>?>(null); var loading by mutableStateOf(false); var failed by mutableStateOf(false); var at = 0L }
/** Whether posts can go to the page: "" not asked yet, "on", or why not. */
class PageState(val state: String, val name: String = "")

private const val PIECE = 900_000
private val WORDING = listOf("title", "body", "date", "urgent", "memo")

/** Everything the panel does, in the same steps as the website's own panel (src/admin). */
class Desk(val cloud: Cloud, val site: String) {
    private val shelves = mutableStateMapOf<String, Shelf>()
    var page by mutableStateOf(PageState("")); private set
    /** What is being done now, for the person waiting. */
    var step by mutableStateOf("")

    fun shelf(col: String) = shelves.getOrPut(col) { Shelf() }
    fun rows(col: String) = shelf(col).rows.orEmpty()
    fun forget() { shelves.clear(); counts = emptyMap(); recent = emptyList(); due = emptyList(); page = PageState(""); details = null }
    suspend fun load(col: String, force: Boolean = false) {
        val s = shelf(col); val now = System.currentTimeMillis()
        if (s.loading || (!force && s.rows != null && now - s.at < 120_000)) return
        s.loading = true
        try { s.rows = if (col == "gallery") cloud.having("gallery", "date") else cloud.list(col); s.at = now; s.failed = false } catch (e: CancellationException) { throw e } catch (_: IOException) { s.failed = true } finally { s.loading = false }
    }
    private fun change(col: String, id: String, part: JSONObject?) {
        val s = shelf(col); val list = s.rows ?: return
        s.rows = if (part == null) list.filter { it.id != id } else {
            val was = list.find { it.id == id }; val now = JSONObject(was?.json?.toString() ?: "{}").put("id", id); part.keys().forEach { now.put(it, part.get(it)) }
            if (was == null) list + Doc(now) else list.map { if (it.id == id) Doc(now) else it }
        }
    }
    private var details: Doc? = null; private var asked = 0L
    /** The college's name, address and letterhead, looked at afresh every few minutes. */
    suspend fun settings(): Doc = details?.takeIf { System.currentTimeMillis() - asked < 300_000 } ?: (cloud.get("settings", "site") ?: Doc(JSONObject())).also { details = it; asked = System.currentTimeMillis() }

    private suspend fun note(action: String, text: String) {
        val me = cloud.me ?: return
        runCatching { cloud.commit(listOf(cloud.put("activity", Cloud.newId(), JSONObject().put("uid", me.id).put("name", me.s("name").ifEmpty { "এডমিন" }.take(100)).put("action", action).put("text", text.take(280)).put("at", Cloud.stamp())))) }
    }
    private suspend fun keepPhoto(data: String): String { val id = Cloud.newId(); cloud.commit(listOf(cloud.put("photos", id, JSONObject().put("image", data)))); return id }
    suspend fun newMemo(date: String): String { val year = date.take(4); val prefix = settings().s("memoPrefix").ifEmpty { "নোটিশ" }; return "$prefix/${bnNum(year)}/${bnNum("%03d".format(java.util.Locale.US, cloud.nextNumber(year)))}" }

    /** Saves the form and returns what was saved. [saving] is told of progress so a retry can go on from there. */
    suspend fun save(form: Form, saving: () -> Unit = {}): Saved {
        val kind = form.kind; val old = form.old; val data = JSONObject(); val stale = mutableListOf<String>(); var noMemo = false; var unsigned = false
        val total = form.photos.count { it.has("full") } + form.files.count { it.has("data") }; var done = 0
        fun tell() { step = if (total > 1) t("ছবি ও ফাইল পাঠানো হচ্ছে… ${num(done)}/${num(total)}", "Sending pictures and files… $done/$total") else t("সংরক্ষণ হচ্ছে…", "Saving…") }
        tell()
        if (shelf(kind.col).rows == null) load(kind.col) // the order and the main item depend on the others
        for (f in kind.fields) when (f.type) {
            Type.CHECK -> data.put(f.key, form.checks[f.key] == true)
            Type.IMAGE -> {
                data.put(f.key, form.images[f.key].orEmpty())
                if (f.idKey.isNotEmpty()) {
                    val was = old?.s(f.idKey).orEmpty(); val full = form.images[f.key + "+"]
                    val id = when { full == null -> was; full.isEmpty() -> ""; else -> form.stored[f.key] ?: keepPhoto(full).also { form.stored[f.key] = it; saving() } }
                    data.put(f.idKey, id); if (was.isNotEmpty() && was != id) stale += was
                }
            }
            Type.PHOTOS -> {
                for ((i, p) in form.photos.toList().withIndex()) if (p.has("full")) { form.photos[i] = JSONObject().put("id", keepPhoto(p.getString("full"))); done++; tell(); saving() }
                val ids = form.photos.map { it.getString("id") }; data.put(f.key, JSONArray(ids)); stale += old?.strings(f.key).orEmpty().filter { it !in ids }
            }
            Type.FILES -> {
                for ((i, a) in form.files.toList().withIndex()) if (a.has("data")) {
                    val ids = a.getString("data").chunked(PIECE).map { keepPhoto(it) }
                    form.files[i] = JSONObject(a.toString()).apply { remove("data") }.put("ids", JSONArray(ids)); done++; tell(); saving()
                }
                val list = form.files.map { a -> JSONObject(a.toString()).put("name", a.optString("name").trim()).put("url", a.optString("url").trim()) }; data.put(f.key, JSONArray(list))
                val kept = list.flatMap { Doc(it).strings("ids") }; stale += old?.docs(f.key).orEmpty().flatMap { it.strings("ids") }.filter { it !in kept }
                if (old != null && old.s("url").isNotEmpty() && kind.col == "notices") data.put("url", "")
            }
            else -> { data.put(f.key, form.text(f.key).trim()); if (f.bi) data.put(f.key + "En", form.text(f.key + "En").trim()) }
        }
        if (kind.col == "slides" && old == null) data.put("order", (rows("slides").maxOfOrNull { it.n("order") } ?: 0.0).toLong() + 1)
        if (kind.col == "albums" && old == null) data.put("count", 0).put("cover", "")
        if (kind.col == "videos" && old == null && Regex("/shorts/|/reel").containsMatchIn(data.getString("url"))) data.put("tall", true)
        if (kind.col == "notices") {
            if (old != null && old.strings("signed").isNotEmpty() && WORDING.any { data.has(it) && (Doc(data).s(it).let { v -> if (v == "false") "" else v }) != old.s(it).let { v -> if (v == "false") "" else v } }) { unsigned = true; data.put("signed", JSONArray()) }
            if (old == null && data.getBoolean("pad")) {
                // A missing number must not keep a notice off the site.
                if (form.memo.isEmpty()) try { form.memo = newMemo(data.getString("date")); saving() } catch (e: CancellationException) { throw e } catch (_: IOException) { noMemo = true }
                if (form.memo.isNotEmpty()) data.put("memo", form.memo)
            }
        }
        // `fbDue` stays until the page has caught up, so an unsent post is never forgotten.
        if (form.from.isNotEmpty()) { if (old == null) data.put("share", false).put("fb", JSONObject().put("id", form.from).put("from", true)) }
        else { data.put("share", form.share); if (form.share || old?.json?.optJSONObject("fb")?.has("id") == true || old?.strings("fbPosts").orEmpty().isNotEmpty()) data.put("fbDue", true) }
        val writes = mutableListOf(cloud.put(kind.col, form.id, data))
        if (kind.fields.any { it.key == "featured" } && data.optBoolean("featured")) rows(kind.col).filter { it.b("featured") && it.id != form.id }.forEach { writes += cloud.put(kind.col, it.id, JSONObject().put("featured", false)) }
        cloud.commit(writes)
        change(kind.col, form.id, data)
        if (data.optBoolean("featured")) rows(kind.col).filter { it.b("featured") && it.id != form.id }.forEach { change(kind.col, it.id, JSONObject().put("featured", false)) }
        // From here on it is saved; what follows is tidying.
        runCatching { cloud.commit(stale.map { cloud.drop("photos", it) } + (if (unsigned) old!!.strings("signed").map { cloud.drop("letters", it) } else emptyList())) }
        note(if (old == null) "add" else "edit", "${kind.logged}: ${data.optString("title").ifEmpty { kind.logged }}")
        announce(kind.col, form.id, data.optString("date"))
        return Saved(shelf(kind.col).rows?.find { it.id == form.id } ?: Doc(data.put("id", form.id)), noMemo, unsigned)
    }
    /** Tells Bing about it, as the website's panel does. Failing is harmless. */
    private suspend fun announce(col: String, id: String, date: String) { if (col in listOf("notices", "news") && date <= Clock.today) runCatching { cloud.call("$site/api/ping?col=$col&id=$id", JSONObject()) } }

    /** False when the page's own post could not be removed. */
    suspend fun remove(kind: Kind, d: Doc): Boolean {
        step = t("মোছা হচ্ছে…", "Deleting…")
        val clean = unpost(kind.col, listOf(d))
        val photos = mutableListOf<String>(); val drops = mutableListOf<JSONObject>()
        if (kind.col == "albums") cloud.where("gallery", "albumId", d.id).forEach { drops += cloud.drop("gallery", it.id); photos += it.s("photoId") }
        for (f in kind.fields) { if (f.idKey.isNotEmpty()) photos += d.s(f.idKey); if (f.type == Type.PHOTOS) photos += d.strings(f.key); if (f.type == Type.FILES) photos += d.docs(f.key).flatMap { it.strings("ids") } }
        cloud.commit(drops + cloud.drop(kind.col, d.id)); change(kind.col, d.id, null)
        runCatching { cloud.commit(photos.filter { it.isNotEmpty() }.map { cloud.drop("photos", it) } + d.strings("signed").map { cloud.drop("letters", it) }) }
        note("remove", "${kind.logged}: ${d.s("title").ifEmpty { kind.logged }}")
        return clean
    }
    suspend fun turn(kind: Kind, d: Doc, on: Boolean) { val part = JSONObject().put("on", on).apply { if (d.b("share")) put("fbDue", true) }; cloud.commit(listOf(cloud.put(kind.col, d.id, part))); change(kind.col, d.id, part); note("edit", "${kind.logged}: ${d.s("title").ifEmpty { kind.logged }} ${if (on) "চালু" else "বন্ধ"}") }
    /** Moves a slide one place and numbers them all afresh. */
    suspend fun move(d: Doc, by: Int) {
        val list = rows("slides").sortedBy { it.n("order") }.toMutableList(); val at = list.indexOfFirst { it.id == d.id }; val to = at + by
        if (at < 0 || to !in list.indices) return
        list.add(to, list.removeAt(at)); val changed = list.withIndex().filter { (i, x) -> x.n("order").toInt() != i + 1 }
        cloud.commit(changed.map { (i, x) -> cloud.put("slides", x.id, JSONObject().put("order", i + 1)) }); changed.forEach { (i, x) -> change("slides", x.id, JSONObject().put("order", i + 1)) }
        note("edit", "হোম স্লাইডার: ক্রম বদল")
    }

    /** For the first screen: how many of each, and what was done last. */
    var counts by mutableStateOf<Map<String, Int>>(emptyMap()); private set
    var recent by mutableStateOf<List<Doc>>(emptyList()); private set
    suspend fun glance() { try { counts = KINDS.keys.associateWith { cloud.count(it) }; recent = cloud.latest("activity", "at", 3) } catch (e: CancellationException) { throw e } catch (_: Exception) { /* the screen works without them */ } }
    /** A newer app, when the site offers one: `name`, `notes`, `notesEn` and where to get it. */
    var update by mutableStateOf<Doc?>(null); private set
    suspend fun lookForUpdate(now: Int) { try { val d = Doc(JSONObject(cloud.call("$site/app.json"))); update = d.takeIf { it.n("version").toInt() > now && it.s("url").startsWith("$site/") } } catch (e: CancellationException) { throw e } catch (_: Exception) {} }

    // ---------- Photos of an album ----------
    suspend fun photosOf(album: String) = if (album == "other") cloud.having("gallery", "date") else cloud.where("gallery", "albumId", album).sortedBy { it.n("order") }
    suspend fun addPhoto(album: String, small: String, full: String, order: Int): Doc {
        val id = Cloud.newId(); val photo = keepPhoto(full); val d = JSONObject().put("title", "").put("image", small).put("photoId", photo).put("albumId", album).put("order", order)
        try { cloud.commit(listOf(cloud.put("gallery", id, d))) } catch (e: IOException) { runCatching { cloud.commit(listOf(cloud.drop("photos", photo))) }; throw e }
        return Doc(d.put("id", id))
    }
    /** Lists of albums read only the album documents, so the cover and the count are kept there. */
    suspend fun count(album: String, list: List<Doc>, due: Boolean = false) { val part = JSONObject().put("count", list.size).put("cover", list.firstOrNull()?.s("image").orEmpty()).apply { if (due) put("fbDue", true) }; cloud.commit(listOf(cloud.put("albums", album, part))); change("albums", album, part) }
    suspend fun added(album: Doc?, n: Int) = note("add", "গ্যালারি, ${album?.s("title") ?: "অন্যান্য ছবি"}: ${bnNum(n)}টি ছবি")
    suspend fun dropPhotos(album: Doc?, all: List<Doc>, gone: List<Doc>): Pair<List<Doc>, Boolean> {
        val clean = unpost("gallery", gone.filter { it.s("fb").isNotEmpty() }); val left = all - gone.toSet()
        cloud.commit(gone.map { cloud.drop("gallery", it.id) }); runCatching { cloud.commit(gone.map { it.s("photoId") }.filter { it.isNotEmpty() }.map { cloud.drop("photos", it) }) }
        if (album != null) count(album.id, left) else shelf("gallery").rows = left
        note("remove", "গ্যালারি, ${album?.s("title") ?: "অন্যান্য ছবি"}: ${bnNum(gone.size)}টি ছবি"); return left to clean
    }
    suspend fun caption(p: Doc, bn: String, eng: String): Doc { val part = JSONObject().put("title", bn.trim()).put("titleEn", eng.trim()); cloud.commit(listOf(cloud.put("gallery", p.id, part))); return Doc(JSONObject(p.json.toString()).put("title", bn.trim()).put("titleEn", eng.trim())) }
    suspend fun cover(album: Doc, all: List<Doc>, p: Doc): List<Doc> {
        val list = (listOf(p) + (all - p)).mapIndexed { i, x -> Doc(JSONObject(x.json.toString()).put("order", i + 1)) }
        cloud.commit(list.map { cloud.put("gallery", it.id, JSONObject().put("order", it.n("order").toInt())) }); count(album.id, list); return list
    }

    // ---------- The Facebook page (api/facebook.js) ----------
    private suspend fun page(body: JSONObject? = null, query: String = "") = JSONObject(cloud.call("$site/api/facebook$query", body, cloud.auth()))
    suspend fun askPage() { page = try { PageState("on", page().optString("name")) } catch (e: CancellationException) { throw e } catch (e: IOException) { val code = (e as? CloudError)?.code.orEmpty(); PageState(if (code.endsWith("/404")) "not-connected" else code.substringBefore('/').ifEmpty { "offline" }) } }
    /** Makes the page match the item. [pages] are pictures of the letterhead. */
    suspend fun post(col: String, id: String, pages: List<String> = emptyList()): String {
        var state: String
        do { step = t("ফেসবুক পেজে যাচ্ছে…", "Sending to the Facebook page…"); val r = page(JSONObject().put("action", "sync").put("col", col).put("id", id).put("pages", JSONArray(pages))); state = r.optString("state") } while (r.optBoolean("more"))
        cloud.get(col, id)?.let { change(col, id, it.json) }; told(id)
        return state
    }
    private suspend fun unpost(col: String, list: List<Doc>): Boolean {
        val there = list.filter { d -> if (col == "albums") d.strings("fbPosts").isNotEmpty() else if (col == "gallery") d.s("fb").isNotEmpty() else d.json.optJSONObject("fb")?.let { it.has("id") && !it.optBoolean("from") } == true }
        return there.chunked(100).all { part -> try { page(JSONObject().put("action", "remove").put("col", col).put("ids", JSONArray(part.map { it.id }))); true } catch (e: CancellationException) { throw e } catch (_: IOException) { false } }
    }
    suspend fun posts() = page(query = "?part=posts").getJSONArray("posts").docs()
    /** Posts that are already on the site, in either direction. */
    suspend fun known() = KINDS.keys.flatMap { cloud.having(it, "fb", true) + if (it == "albums") cloud.having(it, "fbPosts", true) else emptyList() }.flatMap { d -> listOf(d.json.optJSONObject("fb")?.optString("id").orEmpty()) + d.strings("fbPosts") }.filter { it.isNotEmpty() }.toSet()
    /** What the page has not been told yet. */
    var due by mutableStateOf<List<Pair<Kind, Doc>>>(emptyList()); private set
    suspend fun lookForDue() { due = KINDS.values.flatMap { k -> cloud.where(k.col, "fbDue", true).map { k to it } } }
    fun told(id: String) { due = due.filter { it.second.id != id } }
}
class Saved(val doc: Doc, val noMemo: Boolean, val unsigned: Boolean)
/** On the page, waiting to go, or neither. */
fun onPage(d: Doc) = d.json.optJSONObject("fb")?.optString("id").orEmpty().isNotEmpty() || d.strings("fbPosts").isNotEmpty()

fun explain(e: Throwable): String { val c = (e as? CloudError)?.code.orEmpty(); return when {
    listOf("INVALID_LOGIN", "INVALID_PASSWORD", "EMAIL_NOT_FOUND", "INVALID_EMAIL").any(c::startsWith) -> t("ইমেইল বা পাসওয়ার্ড মেলেনি।", "The email or password is wrong.")
    c.startsWith("NOT_ADMIN") -> t("এই একাউন্ট দিয়ে অ্যাপে ঢোকার অনুমতি নেই। প্রধান এডমিনকে জানান।", "This account may not use the app. Tell the main admin.")
    c.startsWith("TOO_MANY") -> t("অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার করুন।", "Too many tries. Wait a while and try again.")
    c.startsWith("USER_DISABLED") -> t("এই একাউন্ট বন্ধ আছে।", "This account is closed.")
    c.startsWith("not-connected") -> t("ফেসবুক পেজ এখনো যুক্ত হয়নি।", "The Facebook page is not connected yet.")
    c.startsWith("token") -> t("ফেসবুকের টোকেন আর কাজ করছে না। নতুন টোকেন বসাতে হবে।", "The Facebook token no longer works. A new one is needed.")
    c.startsWith("permission/") -> t("ফেসবুক টোকেনে পোস্ট দেওয়ার অনুমতি নেই।", "The Facebook token may not post.")
    c.startsWith("slow-down") -> t("ফেসবুক এখন আর পোস্ট নিচ্ছে না। কিছুক্ষণ পরে আবার দিন।", "Facebook is not taking more posts now. Try again later.")
    c.startsWith("too-far") -> t("২৮ দিনের বেশি পরের পোস্ট ফেসবুকে আগে থেকে দেওয়া যায় না। তারিখ কাছে এলে আবার পাঠান।", "Facebook cannot plan more than 28 days ahead. Send it again nearer the date.")
    c.startsWith("facebook/") || c.startsWith("gone/") -> t("ফেসবুক পোস্টটি নেয়নি। আবার চেষ্টা করুন।", "Facebook did not take the post. Try again.")
    e is CloudError && e.denied -> t("অনুমতি নেই। প্রধান এডমিনকে জানান।", "Not allowed. Tell the main admin.")
    else -> t("হয়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।", "Did not work. Check your internet connection and try again.")
} }
