package com.hkadc.app.data

import android.content.SharedPreferences
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.security.SecureRandom
import java.time.Instant

/** `code` is the service's own word for the problem, then a slash and the HTTP status. */
class CloudError(val code: String) : IOException(code) { val denied get() = code.endsWith("/403") }

/** The login and the database. firestore.rules decide what the signed-in admin may do. */
class Cloud(
    private val store: SharedPreferences, private val http: OkHttpClient, private val key: String, project: String,
    private val identity: String = "https://identitytoolkit.googleapis.com", private val tokens: String = "https://securetoken.googleapis.com", private val database: String = "https://firestore.googleapis.com",
) {
    /** The signed-in admin; null when nobody is. */
    var me by mutableStateOf(store.getString("me", null)?.let { Doc(JSONObject(it)) }); private set
    val owner get() = me?.let { it.s("role").ifEmpty { "owner" } == "owner" } == true
    private var token = ""
    private var until = 0L
    private val one = Mutex()
    private val root = "projects/$project/databases/(default)/documents"

    suspend fun call(url: String, body: JSONObject? = null, auth: String = ""): String = withContext(Dispatchers.IO) {
        val request = Request.Builder().url(url).apply { if (auth.isNotEmpty()) header("Authorization", "Bearer $auth"); if (body != null) post(body.toString().toRequestBody("application/json".toMediaType())) }
        http.newCall(request.build()).execute().use { r ->
            val text = r.body.string()
            if (!r.isSuccessful) throw CloudError(runCatching { (if (text.startsWith("[")) JSONArray(text).getJSONObject(0) else JSONObject(text)).get("error").let { e -> if (e is JSONObject) e.optString("message").substringBefore(" ").ifEmpty { e.optString("status") } else e.toString() } }.getOrDefault("") + "/${r.code}")
            text
        }
    }
    private fun keep(refresh: String, now: String, seconds: Long) { token = now; until = System.currentTimeMillis() + (seconds - 60) * 1000; store.edit().putString("refresh", refresh).apply() }
    private fun remember(d: Doc) { store.edit().putString("me", d.json.toString()).apply(); me = d }
    private fun mayEnter(d: Doc?) = d != null && d.b("active", true) && (d.s("role").ifEmpty { "owner" } == "owner" || "website" in d.strings("areas"))

    suspend fun login(email: String, password: String) {
        val r = JSONObject(call("$identity/v1/accounts:signInWithPassword?key=$key", JSONObject().put("email", email.trim()).put("password", password).put("returnSecureToken", true)))
        one.withLock { keep(r.getString("refreshToken"), r.getString("idToken"), r.getString("expiresIn").toLong()) }
        val admin = try { get("admins", r.getString("localId")) } catch (e: IOException) { logout(); throw e }
        if (!mayEnter(admin)) { logout(); throw CloudError("NOT_ADMIN/403") }
        remember(admin!!)
        runCatching { commit(listOf(put("admins", admin.id, JSONObject().put("lastLogin", stamp()).put("email", email.trim().lowercase())))) }
    }
    /** Looks again who this is: an admin may have been removed or given a new name since. */
    suspend fun check() { val who = me ?: return; val now = get("admins", who.id); if (mayEnter(now)) remember(now!!) else logout() }
    suspend fun forgot(email: String) { call("$identity/v1/accounts:sendOobCode?key=$key", JSONObject().put("requestType", "PASSWORD_RESET").put("email", email.trim())) }
    fun logout() { store.edit().clear().apply(); token = ""; until = 0; me = null }
    suspend fun auth(): String = one.withLock {
        if (System.currentTimeMillis() < until) return@withLock token
        val refresh = store.getString("refresh", "")!!
        try {
            val r = JSONObject(call("$tokens/v1/token?key=$key", JSONObject().put("grant_type", "refresh_token").put("refresh_token", refresh)))
            keep(r.getString("refresh_token"), r.getString("id_token"), r.getString("expires_in").toLong()); token
        } catch (e: CloudError) {
            // The password was changed or the account removed: ask to sign in again. Being offline is not that.
            if (e.code.endsWith("/400") || e.code.endsWith("/403")) logout()
            throw e
        }
    }

    suspend fun get(col: String, id: String): Doc? = try { Doc(plain(JSONObject(call("$database/v1/$root/$col/$id", auth = auth())))) } catch (e: CloudError) { if (e.code.endsWith("/404")) null else throw e }
    suspend fun list(col: String): List<Doc> {
        val out = mutableListOf<Doc>(); var next = ""
        do {
            val page = JSONObject(call("$database/v1/$root/$col?pageSize=300${if (next.isEmpty()) "" else "&pageToken=${android.net.Uri.encode(next)}"}", auth = auth()))
            page.optJSONArray("documents")?.let { a -> for (i in 0 until a.length()) out += Doc(plain(a.getJSONObject(i))) }
            next = page.optString("nextPageToken")
        } while (next.isNotEmpty())
        return out
    }
    private suspend fun query(q: String): List<Doc> = JSONArray(call("$database/v1/$root:runQuery", JSONObject("""{"structuredQuery":$q}"""), auth())).let { a -> (0 until a.length()).mapNotNull { a.getJSONObject(it).optJSONObject("document")?.let { d -> Doc(plain(d)) } } }
    suspend fun where(col: String, field: String, value: Any) = query("""{"from":[{"collectionId":"$col"}],"where":{"fieldFilter":{"field":{"fieldPath":"$field"},"op":"EQUAL","value":${wire(value)}}}}""")
    /** Only the documents that have this field, the largest first; [alone] leaves the other fields behind. */
    suspend fun having(col: String, field: String, alone: Boolean = false) = query("""{"from":[{"collectionId":"$col"}],"orderBy":[{"field":{"fieldPath":"$field"},"direction":"DESCENDING"}]${if (alone) ""","select":{"fields":[{"fieldPath":"$field"}]}""" else ""}}""")

    /** The newest few by this field. */
    suspend fun latest(col: String, field: String, many: Int) = query("""{"from":[{"collectionId":"$col"}],"orderBy":[{"field":{"fieldPath":"$field"},"direction":"DESCENDING"}],"limit":$many}""")
    /** How many there are, without fetching them. */
    suspend fun count(col: String): Int = JSONArray(call("$database/v1/$root:runAggregationQuery", JSONObject("""{"structuredAggregationQuery":{"structuredQuery":{"from":[{"collectionId":"$col"}]},"aggregations":[{"alias":"n","count":{}}]}}"""), auth())).getJSONObject(0).getJSONObject("result").getJSONObject("aggregateFields").getJSONObject("n").getInt("integerValue")

    /** Sets these fields and keeps the others. */
    fun put(col: String, id: String, data: JSONObject): JSONObject = JSONObject().put("update", JSONObject().put("name", "$root/$col/$id").put("fields", wireFields(data))).put("updateMask", JSONObject().put("fieldPaths", JSONArray(data.keys().asSequence().toList())))
    fun drop(col: String, id: String): JSONObject = JSONObject().put("delete", "$root/$col/$id")
    /** All of them together, or none; at most 400 at a time. */
    suspend fun commit(writes: List<JSONObject>) = writes.chunked(400).forEach { call("$database/v1/$root:commit", JSONObject().put("writes", JSONArray(it)), auth()) }
    /** The next reference number of a year. Two admins publishing together never get the same one. */
    suspend fun nextNumber(year: String): Long {
        repeat(5) { turn ->
            val raw = try { JSONObject(call("$database/v1/$root/counters/$year", auth = auth())) } catch (e: CloudError) { if (e.code.endsWith("/404")) null else throw e }
            val next = (raw?.let { plain(it).optLong("last") } ?: 0) + 1
            val write = put("counters", year, JSONObject().put("last", next)).put("currentDocument", if (raw == null) JSONObject().put("exists", false) else JSONObject().put("updateTime", raw.getString("updateTime")))
            try { commit(listOf(write)); return next } catch (e: CloudError) { if (e.denied || turn == 4) throw e }
        }
        throw IOException()
    }

    companion object {
        private const val LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
        private val random = SecureRandom()
        fun newId() = String(CharArray(20) { LETTERS[random.nextInt(LETTERS.length)] })
        fun stamp(): String = Instant.ofEpochMilli(System.currentTimeMillis()).toString()
        private fun value(v: JSONObject): Any? = when (val k = v.keys().next()) {
            "integerValue" -> v.getString(k).toLong()
            "mapValue" -> fields(v.getJSONObject(k).optJSONObject("fields"))
            "arrayValue" -> JSONArray(v.getJSONObject(k).optJSONArray("values")?.let { a -> List(a.length()) { value(a.getJSONObject(it)) } }.orEmpty())
            "nullValue" -> JSONObject.NULL
            else -> v.get(k)
        }
        private fun fields(f: JSONObject?) = JSONObject().apply { f?.keys()?.forEach { put(it, value(f.getJSONObject(it))) } }
        private fun plain(d: JSONObject) = fields(d.optJSONObject("fields")).put("id", d.getString("name").substringAfterLast('/'))
        private fun wire(v: Any?): JSONObject = when (v) {
            is Boolean -> JSONObject().put("booleanValue", v)
            is Int, is Long -> JSONObject().put("integerValue", v.toString())
            is Double, is Float -> JSONObject().put("doubleValue", v)
            is JSONObject -> JSONObject().put("mapValue", JSONObject().put("fields", wireFields(v)))
            is JSONArray -> JSONObject().put("arrayValue", JSONObject().put("values", JSONArray(List(v.length()) { wire(v.get(it)) })))
            null, JSONObject.NULL -> JSONObject().put("nullValue", JSONObject.NULL)
            else -> JSONObject().put("stringValue", v.toString())
        }
        private fun wireFields(o: JSONObject) = JSONObject().apply { o.keys().forEach { put(it, wire(o.get(it))) } }
    }
}
