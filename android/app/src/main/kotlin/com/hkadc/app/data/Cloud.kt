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
import java.io.File
import java.io.IOException
import java.security.SecureRandom
import java.time.Instant

class CloudError(val code: String) : IOException(code)

/** What only one person may see or send, straight to the database. firestore.rules decide what is allowed. */
class Cloud(
    private val store: SharedPreferences, private val dir: File, private val http: OkHttpClient, private val key: String, private val project: String,
    private val identity: String = "https://identitytoolkit.googleapis.com", private val tokens: String = "https://securetoken.googleapis.com", private val database: String = "https://firestore.googleapis.com",
) {
    /** The signed-in student's id, empty when nobody is. */
    var uid by mutableStateOf(store.getString("uid", "")!!); private set
    private var token = ""
    private var until = 0L
    private val one = Mutex()
    private val root = "projects/$project/databases/(default)/documents"

    private suspend fun call(url: String, body: JSONObject? = null, auth: String = ""): String = withContext(Dispatchers.IO) {
        val request = Request.Builder().url(url).apply { if (auth.isNotEmpty()) header("Authorization", "Bearer $auth"); if (body != null) post(body.toString().toRequestBody("application/json".toMediaType())) }
        http.newCall(request.build()).execute().use { r ->
            val text = r.body.string()
            if (!r.isSuccessful) throw CloudError(runCatching { (if (text.startsWith("[")) JSONArray(text).getJSONObject(0) else JSONObject(text)).getJSONObject("error").let { it.optString("message").substringBefore(" ").ifEmpty { it.optString("status") } } }.getOrDefault("").ifEmpty { "${r.code}" } + "/${r.code}")
            text
        }
    }
    private fun keep(id: String, refresh: String, now: String, seconds: Long) {
        token = now; until = System.currentTimeMillis() + (seconds - 60) * 1000
        store.edit().putString("uid", id).putString("refresh", refresh).apply()
    }
    /** Students sign in with a roll number; an email is made from it, as on the website. */
    suspend fun login(who: String, password: String) {
        val name = en(who)
        val email = if ("@" in name) name else "${name.lowercase()}@student.hkadc.invalid"
        val r = JSONObject(call("$identity/v1/accounts:signInWithPassword?key=$key", JSONObject().put("email", email).put("password", password).put("returnSecureToken", true)))
        one.withLock { keep(r.getString("localId"), r.getString("refreshToken"), r.getString("idToken"), r.getString("expiresIn").toLong()) }
        uid = r.getString("localId")
    }
    fun logout() { store.edit().clear().apply(); token = ""; until = 0; mineFile.delete(); uid = "" }
    private suspend fun auth(): String = one.withLock {
        if (System.currentTimeMillis() < until) return@withLock token
        val refresh = store.getString("refresh", "")!!
        try {
            val r = JSONObject(call("$tokens/v1/token?key=$key", JSONObject().put("grant_type", "refresh_token").put("refresh_token", refresh)))
            keep(r.getString("user_id"), r.getString("refresh_token"), r.getString("id_token"), r.getString("expires_in").toLong())
            token
        } catch (e: CloudError) {
            // The password was changed or the account removed: ask to sign in again. Being offline is not that.
            if (e.code.endsWith("/400") || e.code.endsWith("/403")) logout()
            throw e
        }
    }

    suspend fun get(col: String, id: String, signed: Boolean = false): Doc? = try {
        Doc(plain(JSONObject(call("$database/v1/$root/$col/$id", auth = if (signed) auth() else ""))))
    } catch (e: CloudError) { if (e.code.endsWith("/404")) null else throw e }

    private val mineFile get() = File(dir, "mine.json")
    /** What this student saw last time, for when there is no internet. */
    fun mineSaved(): Doc? = runCatching { Doc(JSONObject(mineFile.readText())) }.getOrNull()?.takeIf { it.id == uid }
    /** The student with `results`, `attendance` and `fees`; null when the login belongs to no student. */
    suspend fun mine(): Doc? {
        val who = uid
        val me = get("students", who, true) ?: return null
        for (col in listOf("results", "attendance", "fees")) {
            val found = JSONArray(call("$database/v1/$root:runQuery", JSONObject("""{"structuredQuery":{"from":[{"collectionId":"$col"}],"where":{"fieldFilter":{"field":{"fieldPath":"studentUid"},"op":"EQUAL","value":{"stringValue":"$who"}}}}}"""), auth()))
            me.json.put(col, JSONArray((0 until found.length()).mapNotNull { found.getJSONObject(it).optJSONObject("document")?.let(::plain) }))
        }
        if (uid == who) withContext(Dispatchers.IO) { mineFile.writeText(me.json.toString()) }
        return me
    }

    /** Sends an application and returns the code that tells its state later. */
    suspend fun apply(form: Map<String, String>): String {
        val id = code()
        val data = form + mapOf("status" to "pending", "createdAt" to Instant.ofEpochMilli(System.currentTimeMillis()).toString())
        fun write(col: String, fields: Map<String, String>) = JSONObject().put("update", JSONObject().put("name", "$root/$col/$id").put("fields", JSONObject().apply { fields.forEach { (k, v) -> put(k, JSONObject().put("stringValue", v)) } }))
            .put("currentDocument", JSONObject().put("exists", false))
        call("$database/v1/$root:commit", JSONObject().put("writes", JSONArray(listOf(write("admissions", data), write("admissionStatus", mapOf("status" to "pending"))))))
        return id
    }
    suspend fun countView(col: String, id: String) {
        call("$database/v1/$root:commit", JSONObject().put("writes", JSONArray(listOf(JSONObject().put("update", JSONObject().put("name", "$root/$col/$id").put("fields", JSONObject())).put("updateMask", JSONObject().put("fieldPaths", JSONArray()))
            .put("updateTransforms", JSONArray(listOf(JSONObject().put("fieldPath", "views").put("increment", JSONObject().put("integerValue", "1"))))).put("currentDocument", JSONObject().put("exists", true))))))
    }

    companion object {
        private const val LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
        fun code(): String { val r = SecureRandom(); return List(10) { LETTERS[r.nextInt(LETTERS.length)] }.joinToString("") }
        private fun value(v: JSONObject): Any? = when (val k = v.keys().next()) {
            "integerValue" -> v.getString(k).toLong()
            "mapValue" -> fields(v.getJSONObject(k).optJSONObject("fields"))
            "arrayValue" -> JSONArray(v.getJSONObject(k).optJSONArray("values")?.let { a -> List(a.length()) { value(a.getJSONObject(it)) } }.orEmpty())
            "nullValue" -> JSONObject.NULL
            else -> v.get(k)
        }
        private fun fields(f: JSONObject?) = JSONObject().apply { f?.keys()?.forEach { put(it, value(f.getJSONObject(it))) } }
        private fun plain(d: JSONObject) = fields(d.optJSONObject("fields")).put("id", d.getString("name").substringAfterLast('/'))
    }
}
