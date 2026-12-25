package com.hkadc.app

import androidx.test.core.app.ApplicationProvider
import com.hkadc.app.data.Clock
import com.hkadc.app.data.Cloud
import com.hkadc.app.data.Prefs
import com.hkadc.app.data.Repo
import kotlinx.coroutines.runBlocking
import mockwebserver3.Dispatcher
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import okhttp3.OkHttpClient
import okio.Buffer
import org.json.JSONObject
import java.time.LocalDateTime

/** A website and database standing in for the real ones. */
class Fake : Dispatcher() {
    val server = MockWebServer()
    val asked = java.util.Collections.synchronizedList(mutableListOf<String>())
    val sent = java.util.Collections.synchronizedList(mutableListOf<String>())
    @Volatile var down = false
    private fun file(name: String) = javaClass.getResource("/$name")!!.readText()
    private val pictures = JSONObject(file("pictures.json"))
    private val answers = HashMap<String, String>()
    fun answer(path: String, body: String) { answers[path] = body }

    override fun dispatch(request: RecordedRequest): MockResponse {
        val path = request.url.encodedPath + (request.url.encodedQuery?.let { "?$it" } ?: ""); asked += path
        val body = request.body?.utf8().orEmpty(); if (body.isNotEmpty()) sent += body
        if (down) return MockResponse(503)
        answers.entries.find { it.key in path && (it.key.isNotEmpty()) }?.let { return if (it.value.startsWith("!")) MockResponse(it.value.drop(1).take(3).toInt(), body = it.value.drop(4)) else MockResponse(body = it.value) }
        if (pictures.has(path)) return pictures.getJSONArray(path).let { MockResponse.Builder().addHeader("content-type", it.getString(0)).body(Buffer().write(java.util.Base64.getDecoder().decode(it.getString(1)))).build() }
        java.io.File("../../public$path").let { if (path.endsWith(".svg") && it.isFile) return MockResponse.Builder().addHeader("content-type", "image/svg+xml").body(it.readText()).build() }
        return when { "part=notices" in path -> MockResponse(body = file("notices.json")); "part=rest" in path -> MockResponse(body = file("rest.json")); "part=album" in path -> MockResponse(body = file("album.json")); else -> MockResponse(404, body = "{}") }
    }
    fun start(): App {
        Clock.fixed = LocalDateTime.of(2026, 12, 27, 10, 20) // a Sunday, in the middle of a class
        server.dispatcher = this; server.start()
        val app = ApplicationProvider.getApplicationContext<App>(); val base = server.url("/").toString().removeSuffix("/"); val http = OkHttpClient()
        app.repo = Repo(app.filesDir, http, base)
        app.cloud = Cloud(app.getSharedPreferences("login", 0), app.filesDir, http, "k", "p", "$base/id", "$base/token", "$base/db")
        Prefs.chooseLang("bn"); Prefs.chooseTheme("light"); Prefs.chooseCourse("এইচএসসি")
        return app
    }
    fun stop() { server.close(); Clock.fixed = null }
}
fun wait(work: suspend () -> Unit) = runBlocking { work() }
