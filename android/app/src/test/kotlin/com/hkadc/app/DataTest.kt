package com.hkadc.app

import com.hkadc.app.data.*
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class DataTest {
    private val fake = Fake(); private lateinit var app: App
    @Before fun open() { app = fake.start() }
    @After fun close() = fake.stop()

    @Test fun `content stays on the phone when the internet is gone`() = wait {
        app.repo.refresh(); assertEquals(7, app.repo.notices.size); assertEquals(6, app.repo.current.size); assertFalse(app.repo.news.failed)
        val before = fake.asked.size; app.repo.refresh(); assertEquals("asks again only when stale", before, fake.asked.size)
        fake.down = true; app.repo.refresh(true); assertTrue(app.repo.news.failed); assertEquals(7, app.repo.notices.size)
        val again = Repo(app.filesDir, okhttp3.OkHttpClient(), "http://127.0.0.1:1").apply { openSaved() }
        assertEquals(7, again.notices.size); assertEquals(1, again.events.size)
    }
    @Test fun `a broken answer does not replace the saved copy`() = wait {
        app.repo.refresh(); fake.answer("part=notices", "<html>"); app.repo.refresh(true)
        assertTrue(app.repo.news.failed); assertEquals(7, Repo(app.filesDir, okhttp3.OkHttpClient(), "").apply { openSaved() }.notices.size)
    }
    @Test fun `words, digits and dates`() {
        assertEquals("২২ ডিসেম্বর ২০২৬", fmtDate("2026-12-22")); assertEquals("ডিসেম্বর ২০২৬", fmtDate("2026-12")); assertEquals("01712", en("০১৭১২ "))
        Prefs.chooseLang("en"); assertEquals("22 December 2026", fmtDate("2026-12-22")); assertEquals("Sunday", tr("রবিবার")); Prefs.chooseLang("bn")
        assertEquals("https://wa.me/8801712345678", whatsapp("০১৭১২-৩৪৫৬৭৮")); assertEquals("", whatsapp("01XXXXXXXXX"))
        assertEquals("রবিবার", Clock.weekday); assertEquals("10:20", Clock.time)
    }
    @Test fun `formatted text`() {
        assertEquals(listOf(Piece("আগে "), Piece("মোটা", true), Piece(" "), Piece("লিংক", href = "https://a.b/c")), pieces("আগে **মোটা** [লিংক](https://a.b/c)"))
        assertEquals(listOf(false, true, false), blocks("এক\nদুই\n- ক\n- খ\nশেষ").map { it.list }); assertEquals("ক খ", plain("- ক\n\n**খ**"))
    }
    @Test fun `the class now running`() {
        fun at(vararg t: String) = t.map { Doc(org.json.JSONObject().put("time", it)) }
        assertEquals("10:00", com.hkadc.app.ui.running(at("10:00", "10:45"), "10:44")); assertEquals("10:45", com.hkadc.app.ui.running(at("10:00", "10:45"), "10:45")); assertEquals("", com.hkadc.app.ui.running(at("10:00"), "11:00")); assertEquals("", com.hkadc.app.ui.running(at("10:00"), "09:00"))
    }
    @Test fun `admission form limits`() {
        val one = mutableMapOf("name" to "ক", "birthDate" to "2010-01-01", "father" to "খ", "mother" to "গ", "phone" to "০১৭১২৩৪৫৬৭৮", "address" to "ঘ")
        assertEquals("", com.hkadc.app.ui.wrong(0, one)); one["phone"] = "0171"; assertNotEquals("", com.hkadc.app.ui.wrong(0, one)); one["phone"] = " "; assertNotEquals("", com.hkadc.app.ui.wrong(0, one))
        val two = mutableMapOf("program" to "এইচএসসি", "sscBoard" to "ঢাকা", "sscRoll" to "1", "sscYear" to "২০২৬", "sscGpa" to "৫.০০"); assertEquals("", com.hkadc.app.ui.wrong(1, two))
        for (bad in listOf("5.01", "0.9", "4.555", "a")) { two["sscGpa"] = bad; assertNotEquals(bad, "", com.hkadc.app.ui.wrong(1, two)) }
        assertTrue(Regex("[A-HJKMNP-Z2-9]{10}").matches(Cloud.code()))
    }
    @Test fun `letterhead and attached files`() = wait {
        app.repo.refresh(); val n = app.repo.notices.first { it.id == "n1" }
        val logo = androidx.core.content.res.ResourcesCompat.getDrawable(app.resources, R.drawable.logo, null)!!
        // Robolectric cannot write PDFs, so the pages are drawn on pictures instead.
        fun drawn(name: String, n: Doc, vararg extra: Pair<String, Any>): Int {
            val s = org.json.JSONObject(app.repo.settings.json.toString()).apply { extra.forEach { put(it.first, it.second) } }
            val pad = Pad(app, n, Doc(s), "https://degreecollege.vercel.app", logo, if ("own" == s.optString("padStyle")) logo else null); File("build/shots").mkdirs()
            repeat(pad.pages) { i -> val b = android.graphics.Bitmap.createBitmap(1190, 1684, android.graphics.Bitmap.Config.ARGB_8888); pad.draw(android.graphics.Canvas(b).apply { scale(2f, 2f) }, i); File("build/shots/pad-$name$i.png").outputStream().use { b.compress(android.graphics.Bitmap.CompressFormat.PNG, 90, it) } }
            return pad.pages
        }
        val long = Doc(org.json.JSONObject(n.json.toString()).put("body", List(14) { n.s("body") }.joinToString("\n\n")))
        assertEquals(1, drawn("formal", n, "padStyle" to "formal")); assertEquals(1, drawn("arch", n, "padStyle" to "arch")); assertTrue(drawn("long", long, "padStyle" to "arch") > 1)
        val data = "data:application/pdf;base64," + java.util.Base64.getEncoder().encodeToString("%PDF-1.4 hello".toByteArray())
        fun piece(id: String, v: String) = fake.answer("/photos/$id", """{"name":"x/photos/$id","fields":{"image":{"stringValue":"$v"}}}""")
        piece("piece1", data.take(35)); piece("piece2", data.drop(35))
        val file = app.papers.attached(filesOf(n).first(), "x"); assertEquals("%PDF-1.4 hello", file.readText()); assertEquals("পরীক্ষার সময়সূচী.pdf", file.name)
    }
    @Test fun `a changed password signs out, being offline does not`() = wait {
        fake.answer("signInWithPassword", """{"localId":"s1","refreshToken":"r","idToken":"i","expiresIn":"30"}"""); app.cloud.login("১০০১", "x"); assertEquals("s1", app.cloud.uid); assertTrue(fake.sent.last().contains("1001@student.hkadc.invalid"))
        fake.down = true; runCatching { app.cloud.mine() }; assertEquals("s1", app.cloud.uid)
        fake.down = false; fake.answer("/token/v1", "!400{\"error\":{\"message\":\"TOKEN_EXPIRED\"}}"); runCatching { app.cloud.mine() }; assertEquals("", app.cloud.uid)
    }
    /** Against the real rules when the Firebase emulators run (EMULATOR=1). */
    @Test fun `real rules accept what the app sends`() = wait {
        org.junit.Assume.assumeTrue(System.getenv("EMULATOR") == "1")
        val json = "application/json".toMediaType(); val http = okhttp3.OkHttpClient(); val db = "http://127.0.0.1:8080"; val id = "http://127.0.0.1:9099/identitytoolkit.googleapis.com"
        fun put(path: String, fields: String) = http.newCall(okhttp3.Request.Builder().url("$db/v1/projects/demo-college/databases/(default)/documents/$path").header("Authorization", "Bearer owner").patch("{\"fields\":{$fields}}".toRequestBody(json)).build()).execute().use { assertEquals(it.body.string(), 200, it.code) }
        val uid = http.newCall(okhttp3.Request.Builder().url("$id/v1/accounts:signUp?key=k").post("""{"email":"7001@student.hkadc.invalid","password":"pass1234","returnSecureToken":true}""".toRequestBody(json)).build()).execute().use { org.json.JSONObject(it.body.string()).getString("localId") }
        put("students/$uid", """"name":{"stringValue":"শিক্ষার্থী"},"roll":{"stringValue":"7001"}"""); put("results/r1", """"studentUid":{"stringValue":"$uid"},"gpa":{"stringValue":"4.50"},"subjects":{"arrayValue":{"values":[{"mapValue":{"fields":{"name":{"stringValue":"বাংলা"},"marks":{"integerValue":"74"}}}}]}}"""); put("results/r2", """"studentUid":{"stringValue":"other"}"""); put("notices/v", """"title":{"stringValue":"x"}""")
        val cloud = Cloud(app.getSharedPreferences("emu", 0), app.filesDir, http, "k", "demo-college", id, "http://127.0.0.1:9099/securetoken.googleapis.com", db)
        assertTrue(runCatching { cloud.login("7001", "wrong123") }.exceptionOrNull() is CloudError); assertEquals("", cloud.uid)
        cloud.login("৭০০১", "pass1234"); val me = cloud.mine()!!; assertEquals("শিক্ষার্থী", me.s("name")); assertEquals(1, me.docs("results").size); assertEquals("74", me.docs("results")[0].docs("subjects")[0].s("marks")); assertNotNull(cloud.mineSaved())
        assertTrue(runCatching { cloud.get("students", "someone-else", true) }.isFailure)
        // As after opening the app the next day: only the kept refresh token is there.
        val next = Cloud(app.getSharedPreferences("emu", 0), app.filesDir, http, "k", "demo-college", id, "http://127.0.0.1:9099/securetoken.googleapis.com", db); assertEquals("শিক্ষার্থী", next.mine()!!.s("name"))
        val code = cloud.apply(mapOf("name" to "ক", "father" to "খ", "mother" to "গ", "birthDate" to "2010-01-01", "phone" to "01712345678", "address" to "ঘ", "program" to "এইচএসসি", "group" to "", "sscRoll" to "1", "sscBoard" to "ঢাকা", "sscYear" to "2026", "sscGpa" to "5.00", "photo" to ""))
        assertEquals("pending", cloud.get("admissionStatus", code)!!.s("status")); assertNull(cloud.get("admissionStatus", "ZZZZZZZZZZ")); assertTrue("applications are private", runCatching { cloud.get("admissions", code) }.isFailure)
        cloud.countView("notices", "v"); cloud.countView("notices", "v"); assertEquals("2", cloud.get("notices", "v")!!.s("views"))
        cloud.logout(); assertNull(cloud.mineSaved())
    }
}
