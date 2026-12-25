package com.hkadc.app.data

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.io.File
import java.io.IOException

/** The public content. The last copy stays on the phone, so everything seen once opens without internet. */
class Repo(private val dir: File, private val http: OkHttpClient, val site: String) {
    /** One answer of the website: kept as a file and read into lists when first wanted. */
    inner class Part(private val name: String, private val query: String, private val minutes: Int) {
        private val file = File(dir, "$name.json")
        private val lists = HashMap<String, List<Doc>>()
        var json by mutableStateOf<JSONObject?>(null); private set
        var loading by mutableStateOf(false); private set
        var failed by mutableStateOf(false); private set

        fun docs(key: String): List<Doc> { val now = json ?: return emptyList(); return synchronized(lists) { lists.getOrPut(key) { now.optJSONArray(key).docs() } } }
        fun openSaved() { if (json == null && file.exists()) runCatching { use(JSONObject(file.readText())) } }
        private fun use(new: JSONObject) { synchronized(lists) { lists.clear() }; json = new }
        suspend fun refresh(force: Boolean = false) {
            if (loading || (!force && json != null && System.currentTimeMillis() - file.lastModified() < minutes * 60_000L)) return
            loading = true
            try {
                val text = withContext(Dispatchers.IO) { get("$site/api/app?$query") }
                val new = withContext(Dispatchers.Default) { JSONObject(text) }
                use(new); failed = false
                // Written aside first, so a phone that dies halfway keeps the older copy.
                withContext(Dispatchers.IO) { val aside = File(dir, "$name.new"); aside.writeText(text); aside.renameTo(file) }
            } catch (e: CancellationException) { throw e } catch (e: Exception) { failed = true } finally { loading = false }
        }
    }
    private fun get(url: String) = http.newCall(Request.Builder().url(url).build()).execute().use { r -> if (!r.isSuccessful) throw IOException("http ${r.code}"); r.body.string() }

    val news = Part("notices", "part=notices", 4)
    val rest = Part("rest", "part=rest", 30)
    private val albums = HashMap<String, Part>()
    fun album(id: String) = albums.getOrPut(id) { Part("album-${id.filter { it.isLetterOrDigit() || it in "-_" }}", "part=album&id=$id", 30).also { it.openSaved() } }

    fun openSaved() { news.openSaved(); rest.openSaved() }
    suspend fun refresh(force: Boolean = false) { news.refresh(force); rest.refresh(force) }

    val settings get() = Doc(rest.json?.optJSONObject("settings") ?: JSONObject())
    val name get() = settings.local("name").ifEmpty { t("হাজী কেরামত আলী ডিগ্রী কলেজ", "Hazi Keramat Ali Degree College") }
    val notices get() = news.docs("notices")
    val current get() = notices.filter { !it.ended }
    val alert get() = news.json?.optJSONObject("alert")?.let { Doc(it).local("text") }.orEmpty()
    fun list(name: String) = rest.docs(name)
    val courses get() = list("courses").sortedBy { it.n("order") }
    val programs get() = list("routines").map { it.s("program") }.distinct()
    val events get() = list("events").filter { Clock.daysUntil(it.s("date")) >= 0 }.sortedBy { it.s("date") }
    fun find(col: String, id: String) = (if (col == "notices") notices else list(col)).find { it.id == id || it.s("slug") == id }

    /** Where a picture is; the site gives short addresses of its own. Empty when there is none. */
    fun picture(address: String) = if (address.startsWith("/")) site + address else address
    fun photo(id: String) = "$site/api/app?photo=$id"
    fun link(col: String, d: Doc) = "$site/$col/${d.key}"
}
