package com.hkadc.app

import androidx.test.core.app.ApplicationProvider
import com.hkadc.app.data.*
import kotlinx.coroutines.runBlocking
import mockwebserver3.Dispatcher
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import okhttp3.OkHttpClient
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDateTime

/** The login, the database and the site's Facebook address, standing in for the real ones. Documents are kept as Firestore sends them. */
class Fake : Dispatcher() {
    val server = MockWebServer()
    val docs = java.util.Collections.synchronizedMap(sortedMapOf<String, JSONObject>())
    /** What was asked of api/facebook.js. */
    val asked = java.util.Collections.synchronizedList(mutableListOf<JSONObject>())
    @Volatile var down = false; @Volatile var refuse = ""; @Volatile var connected = true; @Volatile var token = true; @Volatile var fbFails = false
    var posts = "[]"; var release = ""
    private fun wire(v: Any?): JSONObject = when (v) { is Boolean -> JSONObject().put("booleanValue", v); is Int, is Long -> JSONObject().put("integerValue", "$v"); is List<*> -> JSONObject().put("arrayValue", JSONObject().put("values", JSONArray(v.map(::wire)))); is Map<*, *> -> JSONObject().put("mapValue", JSONObject().put("fields", JSONObject(v.entries.associate { (it.key as String) to wire(it.value) }))); else -> JSONObject().put("stringValue", "$v") }
    fun put(path: String, vararg fields: Pair<String, Any>) { docs[path] = JSONObject(fields.associate { it.first to wire(it.second) }) }
    fun has(path: String) = docs.containsKey(path)
    fun all(col: String) = synchronized(docs) { docs.keys.filter { it.startsWith("$col/") } }
    /** One field in the plainest words. */
    fun value(path: String, key: String): String? = docs[path]?.optJSONObject(key)?.let { it.get(it.keys().next()).toString() }
    private fun out(path: String) = JSONObject().put("name", "x/$path").put("fields", docs[path]).put("updateTime", "2026-01-01T00:00:00Z")

    override fun dispatch(request: RecordedRequest): MockResponse {
        val path = request.url.encodedPath; val body = request.body?.utf8().orEmpty()
        fun ok(v: Any) = MockResponse(body = v.toString())
        fun no(code: Int, why: String) = MockResponse(code, body = """{"error":{"message":"$why","status":"$why"}}""")
        if (down) return MockResponse(503)
        if ("signInWithPassword" in path) return if ("right" in body) ok("""{"localId":"boss","refreshToken":"r","idToken":"i","expiresIn":"3600"}""") else no(400, "INVALID_LOGIN_CREDENTIALS")
        if (path.startsWith("/token")) return if (token) ok("""{"refresh_token":"r","id_token":"i","expires_in":"3600"}""") else no(400, "TOKEN_EXPIRED")
        if (path == "/app.json" && release.isNotEmpty()) return ok(release)
        if (path == "/api/ping") return MockResponse(204)
        if (path == "/api/facebook") {
            if (!connected) return MockResponse(409, body = """{"error":"not-connected"}""")
            if (request.url.queryParameter("part") == "posts") return ok("""{"posts":$posts}""")
            if (body.isEmpty()) return ok("""{"name":"HKADC"}""")
            val j = JSONObject(body); asked += j; if (fbFails) return MockResponse(502, body = """{"error":"token"}""")
            val at = "${j.getString("col")}/${j.optString("id")}"; docs[at]?.put("fbDue", wire(false))?.put("fb", wire(mapOf("id" to "7_1"))); return ok("""{"state":"posted"}""")
        }
        if ("/documents" !in path) return MockResponse(404, body = "{}")
        if (refuse.isNotEmpty() && refuse in "$path$body".replace("\\/", "/")) return no(403, "PERMISSION_DENIED")
        if (path.endsWith(":runQuery")) {
            val q = JSONObject(body).getJSONObject("structuredQuery"); val col = q.getJSONArray("from").getJSONObject(0).getString("collectionId"); val f = q.optJSONObject("where")?.getJSONObject("fieldFilter")
            val key = f?.getJSONObject("field")?.getString("fieldPath") ?: q.getJSONArray("orderBy").getJSONObject(0).getJSONObject("field").getString("fieldPath")
            return ok(JSONArray(all(col).filter { p -> docs[p]!!.optJSONObject(key).let { it != null && (f == null || it.toString() == f.getJSONObject("value").toString()) } }.map { JSONObject().put("document", out(it)) }))
        }
        if (path.endsWith(":runAggregationQuery")) return ok("""[{"result":{"aggregateFields":{"n":{"integerValue":"${all(JSONObject(body).getJSONObject("structuredAggregationQuery").getJSONObject("structuredQuery").getJSONArray("from").getJSONObject(0).getString("collectionId")).size}"}}}}]""")
        if (path.endsWith(":commit")) {
            val w = JSONObject(body).getJSONArray("writes")
            for (i in 0 until w.length()) { val one = w.getJSONObject(i); one.optString("delete").ifEmpty { null }?.let { docs.remove(it.substringAfter("/documents/")) }
                one.optJSONObject("update")?.let { u -> val at = u.getString("name").substringAfter("/documents/"); val now = docs.getOrPut(at) { JSONObject() }; val v = u.getJSONObject("fields"); one.getJSONObject("updateMask").getJSONArray("fieldPaths").let { m -> for (k in 0 until m.length()) now.put(m.getString(k), v.get(m.getString(k))) } } }
            return ok("{}")
        }
        val at = path.substringAfter("/documents/")
        if ("/" in at) return if (has(at)) ok(out(at)) else no(404, "NOT_FOUND")
        return ok(JSONObject().put("documents", JSONArray(all(at).map(::out))))
    }
    fun start(): App {
        Clock.fixed = LocalDateTime.of(2026, 12, 27, 10, 20); server.dispatcher = this; server.start()
        val app = ApplicationProvider.getApplicationContext<App>(); val base = server.url("/").toString().removeSuffix("/")
        app.filesDir.listFiles()?.filter { it.name.startsWith("draft-") }?.forEach { it.delete() }
        // The provider remembers folders of the test before.
        (androidx.core.content.FileProvider::class.java.getDeclaredField("sCache").apply { isAccessible = true }.get(null) as MutableMap<*, *>).clear()
        app.getSharedPreferences("login", 0).edit().clear().commit()
        app.cloud = Cloud(app.getSharedPreferences("login", 0), OkHttpClient(), "k", "p", "$base/id", "$base/token", "$base/db"); app.desk = Desk(app.cloud, base)
        Prefs.chooseLang("bn"); Prefs.chooseTheme("light"); Prefs.chooseScale(1f); Prefs.chooseDesign("1"); Prefs.guard(false); app.unlocked = false; app.opened = true; app.leftAt = 0; sample(); return app
    }
    private fun sample() {
        put("admins/boss", "name" to "মোঃ করিম", "email" to "a@b.c"); put("settings/site", "name" to "হাজী কেরামত আলী ডিগ্রী কলেজ", "address" to "গলাচিপা, পটুয়াখালী", "established" to "1998", "padStyle" to "arch"); put("counters/2026", "last" to 41)
        put("activity/x1", "uid" to "boss", "name" to "মোঃ করিম", "action" to "add", "text" to "নোটিশ: শীতকালীন ছুটির নোটিশ", "at" to "2026-12-26T20:00:00Z")
        put("notices/n1", "title" to "অর্ধ-বার্ষিক পরীক্ষার সময়সূচী", "body" to "পরীক্ষা **১০ জানুয়ারি** থেকে শুরু হবে।\n- প্রবেশপত্র আনতে হবে", "date" to "2026-12-22", "category" to "এইচএসসি", "urgent" to true, "pad" to true, "memo" to "নোটিশ/২০২৬/০৪১", "views" to 56, "files" to listOf(mapOf("name" to "রুটিন", "url" to "", "kind" to "pdf", "size" to 14, "ids" to listOf("piece1"))), "signed" to listOf("page1"))
        put("notices/n2", "title" to "শীতকালীন ছুটির নোটিশ", "body" to "কলেজ বন্ধ থাকবে।", "date" to "2026-12-30", "category" to "সাধারণ"); put("photos/piece1", "image" to "data:application/pdf;base64,JVBERi0xLjQ="); put("letters/page1", "image" to JPG)
        put("courses/c1", "name" to "এইচএসসি", "order" to 1); put("slides/s1", "title" to "ভর্তি চলছে", "image" to JPG, "photoId" to "f1", "on" to true, "order" to 1); put("photos/f1", "image" to JPG); put("slides/s2", "title" to "আমাদের ক্যাম্পাস", "image" to BLUE, "photoId" to "f2", "on" to false, "order" to 2); put("photos/f2", "image" to BLUE)
        put("albums/a1", "title" to "বিজয় দিবস ২০২৬", "date" to "2026-12-16", "count" to 2, "cover" to JPG, "share" to true, "fbDue" to true); listOf("g1" to JPG, "g2" to BLUE).forEachIndexed { i, (g, d) -> put("gallery/$g", "title" to "", "image" to d, "photoId" to "full$g", "albumId" to "a1", "order" to i + 1); put("photos/full$g", "image" to d) }
        put("videos/v1", "title" to "নবীন বরণ", "url" to "https://www.youtube.com/watch?v=abcdefghijk", "date" to "2026-11-02", "featured" to true, "image" to JPG); put("news/w1", "title" to "মহান বিজয় দিবস উদযাপন", "body" to "কলেজ মাঠে অনুষ্ঠান হয়।", "date" to "2026-12-17", "category" to "সংস্কৃতি", "image" to BLUE, "featured" to true, "photoIds" to listOf("f1"))
    }
    fun stop() { server.close(); Clock.fixed = null }
    companion object {
        fun jpeg(color: Int, w: Int = 640, h: Int = 400): ByteArray = java.io.ByteArrayOutputStream().also { o -> android.graphics.Bitmap.createBitmap(w, h, android.graphics.Bitmap.Config.ARGB_8888).apply { eraseColor(color); android.graphics.Canvas(this).drawCircle(w * .7f, h * .4f, h * .25f, android.graphics.Paint().apply { this.color = 0x66FFFFFF }) }.compress(android.graphics.Bitmap.CompressFormat.JPEG, 80, o) }.toByteArray()
        private fun url(b: ByteArray) = "data:image/jpeg;base64," + java.util.Base64.getEncoder().encodeToString(b)
        val JPG by lazy { url(jpeg(-0xCC8855)) }; val BLUE by lazy { url(jpeg(-0xDD9966 + 0x40)) }
    }
}
fun wait(work: suspend () -> Unit) = runBlocking { work() }
