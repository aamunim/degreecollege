package com.hkadc.app

import android.net.Uri
import com.hkadc.app.data.*
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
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
    private val desk get() = app.desk
    @Before fun open() { app = fake.start() }
    @After fun close() = fake.stop()
    private fun uri(name: String, data: ByteArray): Uri = Uri.fromFile(File(app.cacheDir, name).apply { writeBytes(data) })
    private suspend fun enter() { app.cloud.login("a@b.c", "right"); KINDS.keys.forEach { desk.load(it) } }
    private fun form(kind: Kind, vararg v: Pair<String, String>, old: Doc? = null) = Form(kind, old).apply { v.forEach { texts[it.first] = it.second } }

    @Test fun `only working admins of the website get in`() = wait {
        assertTrue((runCatching { app.cloud.login("a@b.c", "wrong") }.exceptionOrNull() as CloudError).code.startsWith("INVALID_LOGIN")); assertNull(app.cloud.me)
        for (bad in listOf(arrayOf("role" to "editor", "areas" to listOf("students")), arrayOf<Pair<String, Any>>("active" to false))) { fake.put("admins/boss", *bad); assertTrue((runCatching { app.cloud.login("a@b.c", "right") }.exceptionOrNull() as CloudError).code.startsWith("NOT_ADMIN")); assertNull(app.cloud.me) }
        fake.docs.remove("admins/boss"); assertTrue(runCatching { app.cloud.login("a@b.c", "right") }.isFailure); assertNull(app.cloud.me)
        fake.put("admins/boss", "role" to "editor", "areas" to listOf("website")); app.cloud.login("a@b.c", "right"); assertEquals("boss", app.cloud.me!!.id); assertFalse(app.cloud.owner)
        fake.put("admins/boss", "active" to false); app.cloud.check(); assertNull("suspended meanwhile", app.cloud.me)
    }
    @Test fun `a changed password signs out, being offline does not`() = wait {
        enter(); val next = Cloud(app.getSharedPreferences("login", 0), OkHttpClient(), "k", "p", "${desk.site}/id", "${desk.site}/token", "${desk.site}/db"); assertEquals("মোঃ করিম", next.me!!.s("name"))
        fake.down = true; runCatching { next.list("notices") }; assertNotNull(next.me); fake.down = false; fake.token = false; runCatching { next.list("notices") }; assertNull(next.me)
    }
    @Test fun `a new notice gets a number once, even when saving is tried again`() = wait {
        enter(); val f = form(NOTICES, "title" to " ভর্তি ", "body" to "লেখা", "category" to "সাধারণ"); f.files += app.media.file(uri("photo-1.jpg", Fake.jpeg(-1))); f.files += app.media.file(uri("ফরম.pdf", "%PDF-1.4 hello".toByteArray()))
        fake.refuse = "/notices/"; assertTrue(runCatching { desk.save(f) }.isFailure); assertEquals("42", fake.value("counters/2026", "last")); val kept = fake.all("photos").size
        fake.refuse = ""; val d = desk.save(f).doc; assertEquals("42", fake.value("counters/2026", "last")); assertEquals("nothing sent twice", kept, fake.all("photos").size)
        assertEquals("নোটিশ/২০২৬/০৪২", d.s("memo")); assertEquals("ভর্তি", fake.value("notices/${d.id}", "title")); assertEquals("true", fake.value("notices/${d.id}", "fbDue")); assertEquals("2026-12-27", d.s("date"))
        val files = d.docs("files"); assertEquals(listOf("image", "pdf"), files.map { it.s("kind") }); assertEquals(listOf("", "ফরম"), files.map { it.s("name") }); assertEquals("%PDF-1.4 hello", String(java.util.Base64.getDecoder().decode(fake.value("photos/${files[1].strings("ids")[0]}", "image")!!.substringAfter(','))))
        assertFalse("only what the website knows", files.any { it.json.has("data") }); assertEquals(3, desk.rows("notices").size); assertTrue(fake.all("activity").any { fake.value(it, "text") == "নোটিশ: ভর্তি" })
    }
    @Test fun `no number does not keep a notice off the site`() = wait { enter(); fake.refuse = "/counters/"; val s = desk.save(form(NOTICES, "title" to "ক", "body" to "খ", "category" to "গ")); assertTrue(s.noMemo); assertNull(fake.value("notices/${s.doc.id}", "memo")) }
    @Test fun `editing keeps what the form does not show and withdraws an approval when reworded`() = wait {
        enter(); val old = desk.rows("notices").first { it.id == "n1" }
        var s = desk.save(form(NOTICES, "until" to "2027-01-20", old = old)); assertFalse(s.unsigned); assertTrue(fake.has("letters/page1")); assertEquals("56", fake.value("notices/n1", "views")); assertEquals("নোটিশ/২০২৬/০৪১", s.doc.s("memo")); assertEquals("41", fake.value("counters/2026", "last")); assertNull("was never shared", fake.value("notices/n1", "fbDue"))
        val f = form(NOTICES, "body" to "নতুন লেখা", old = s.doc); f.files.clear(); s = desk.save(f); assertTrue(s.unsigned); assertFalse(fake.has("letters/page1")); assertFalse("dropped file is gone", fake.has("photos/piece1")); assertEquals(emptyList<String>(), s.doc.strings("signed"))
    }
    @Test fun `slides, order and the main item`() = wait {
        enter(); val f = form(SLIDES, "title" to "নতুন"); assertNotEquals("a picture is needed", "", f.wrong()); val (small, full) = app.media.picture(uri("b.jpg", Fake.jpeg(-0x336699, 3000, 2000)), 240, 14_000, true); f.images["image"] = small; f.images["image+"] = full; assertEquals("", f.wrong())
        val d = desk.save(f).doc; assertTrue(small.length <= 14_000 && full.length in small.length..300_000); assertEquals("3", fake.value("slides/${d.id}", "order")); assertEquals(full, fake.value("photos/${d.s("photoId")}", "image")); assertEquals("", d.s("from"))
        desk.move(d, -1); assertEquals(listOf("s1", d.id, "s2"), com.hkadc.app.ui.sorted(SLIDES, desk.rows("slides")).map { it.id }); desk.turn(SLIDES, desk.rows("slides").first { it.id == "s1" }, false); assertEquals("false", fake.value("slides/s1", "on"))
        desk.remove(SLIDES, d); assertFalse(fake.has("slides/${d.id}")); assertFalse(fake.has("photos/${d.s("photoId")}"))
        val w = form(NEWS, "title" to "খবর", "body" to "লেখা"); w.checks["featured"] = true; w.photos += JSONObject().put("full", full); val n = desk.save(w).doc; assertEquals("false", fake.value("news/w1", "featured")); assertEquals(1, n.strings("photoIds").size); assertTrue(fake.has("photos/${n.strings("photoIds")[0]}"))
    }
    @Test fun `albums keep their count and cover`() = wait {
        enter(); var list = desk.photosOf("a1"); assertEquals(listOf("g1", "g2"), list.map { it.id }); list = list + desk.addPhoto("a1", Fake.BLUE, Fake.BLUE, 3); desk.count("a1", list, true); assertEquals("3", fake.value("albums/a1", "count"))
        list = desk.cover(desk.rows("albums")[0], list, list[1]); assertEquals("g2", list[0].id); assertEquals("1", fake.value("gallery/g2", "order")); assertEquals(Fake.BLUE, fake.value("albums/a1", "cover"))
        list = desk.dropPhotos(desk.rows("albums")[0], list, listOf(list[0])).first; assertEquals(2, list.size); assertFalse(fake.has("photos/fullg2")); assertEquals(Fake.JPG, fake.value("albums/a1", "cover"))
        desk.remove(ALBUMS, desk.rows("albums")[0]); assertEquals(0, fake.all("gallery").size); assertFalse(fake.has("photos/fullg1"))
    }
    @Test fun `the Facebook page is told, and what fails stays due`() = wait {
        enter(); desk.askPage(); assertEquals("on", desk.page.state); desk.lookForDue(); assertEquals(listOf("a1"), desk.due.map { it.second.id })
        val d = desk.save(form(NOTICES, "title" to "ক", "body" to "খ", "category" to "গ")).doc; assertEquals("posted", desk.post("notices", d.id, app.papers.sheets(d))); val sent = fake.asked.last(); assertEquals(1, sent.getJSONArray("pages").length()); assertTrue(sent.getJSONArray("pages").getString(0).startsWith("data:image/jpeg;base64,")); assertTrue(onPage(desk.rows("notices").first { it.id == d.id }))
        assertTrue(desk.remove(NOTICES, desk.rows("notices").first { it.id == d.id })); assertEquals("remove", fake.asked.last().getString("action"))
        fake.fbFails = true; val e = desk.save(form(NEWS, "title" to "ক", "body" to "খ")).doc; assertTrue(runCatching { desk.post("news", e.id) }.isFailure); assertEquals("true", fake.value("news/${e.id}", "fbDue"))
        fake.connected = false; desk.askPage(); assertEquals("not-connected", desk.page.state)
        val p = Doc(JSONObject().put("id", "7_9").put("text", "#নোটিশ\nছুটির খবর\nকাল কলেজ বন্ধ").put("at", "2026-12-24T19:30:00+0000")); assertEquals(NOTICES, com.hkadc.app.ui.guess(p)); val f = Form(NOTICES, null, com.hkadc.app.ui.fromPost(p)); assertEquals(listOf("ছুটির খবর", "কাল কলেজ বন্ধ", "2026-12-25"), listOf("title", "body", "date").map(f::text)); val b = desk.save(f).doc
        assertFalse(b.b("share")); assertTrue("7_9" in desk.known()); val asked = fake.asked.size; desk.remove(NOTICES, b); assertEquals("the page's own post is left alone", asked, fake.asked.size)
    }
    @Test fun `an unfinished form comes back`() {
        val f = form(NEWS, "title" to "আধা", "titleEn" to "Half"); f.images["image"] = "data:x"; f.images["image+"] = "data:y"; f.photos += JSONObject().put("full", "data:z"); f.share = false; f.memo = "৭"; f.stored["image"] = "q"; val file = File(app.filesDir, "draft-t.json"); f.write(file)
        val g = Form(NEWS, null); assertTrue(g.read(file)); assertEquals(f.print(), g.print()); assertEquals(f.id, g.id); assertEquals("data:y", g.images["image+"]); assertEquals("q", g.stored["image"]); assertEquals("৭", g.memo); assertFalse(g.share); file.writeText("{"); assertFalse(Form(NEWS, null).read(file))
    }
    @Test fun `what may not be saved`() {
        fun n(vararg v: Pair<String, String>) = form(NOTICES, "title" to "ক", "body" to "খ", "category" to "গ", *v)
        assertEquals("", n().wrong()); assertNotEquals("", n("body" to " ").wrong()); assertNotEquals("", n("until" to "2026-12-01").wrong()); assertNotEquals("", n().apply { files += JSONObject().put("url", "drive") }.wrong())
        for ((u, ok) in listOf("https://youtu.be/abcdefghijk" to true, "https://www.youtube.com/watch?app=x&v=abcdefghijk&t=3" to true, "https://m.youtube.com/shorts/abcdefghijk?x" to true, "https://www.facebook.com/x/videos/1" to true, "https://fb.watch/abc/" to true, "https://evil.com/youtu.be/abcdefghijk" to false, "https://youtube.com/" to false)) assertEquals(u, ok, form(VIDEOS, "title" to "ক", "url" to u).wrong().isEmpty())
        for ((u, ok) in listOf("" to true, "/admission" to true, "//evil.com" to false, "javascript:x" to false, "https://a.b" to true)) assertEquals(u, ok, form(SLIDES, "link" to u).apply { images["image"] = "x" }.wrong().isEmpty())
    }
    @Test fun `files that will not do`() = wait { for ((name, data) in listOf("big.pdf" to ("%PDF-".toByteArray() + ByteArray(3 * 1024 * 1024)), "a.docx" to "PK".toByteArray())) assertTrue(name, runCatching { app.media.file(uri(name, data)) }.exceptionOrNull() is Refused) }
    @Test fun `words, digits and dates`() {
        assertEquals("২২ ডিসেম্বর ২০২৬", fmtDate("2026-12-22")); assertEquals("01712", en("০১৭১২ ")); Prefs.chooseLang("en"); assertEquals("22 December 2026", fmtDate("2026-12-22")); Prefs.chooseLang("bn")
        assertEquals(listOf(Piece("আগে "), Piece("মোটা", true), Piece(" "), Piece("লিংক", href = "https://a.b/c")), pieces("আগে **মোটা** [লিংক](https://a.b/c)")); assertEquals("• ক\nখ", onPaper("- ক\n**খ**"))
    }
    @Test fun letterhead() = wait {
        enter(); val n = Doc(JSONObject().put("title", "শীতকালীন ছুটির বিজ্ঞপ্তি").put("body", "এতদ্বারা সকলকে জানানো যাচ্ছে যে, কলেজ বন্ধ থাকবে।\n\n- ছাত্রাবাস খোলা থাকবে\n- অফিস চলবে").put("date", "2026-12-27").put("head", "বিজ্ঞপ্তি").put("memo", "নোটিশ/২০২৬/০৪২")); val logo = androidx.core.content.res.ResourcesCompat.getDrawable(app.resources, R.drawable.logo, null)!!
        // Robolectric cannot write PDFs, so the pages are drawn on pictures instead.
        fun drawn(name: String, n: Doc, style: String): Int { val pad = Pad(app, n, Doc(JSONObject(wait2 { desk.settings() }.json.toString()).put("padStyle", style)), "https://degreecollege.vercel.app", logo, if (style == "own") logo else null); File("build/shots").mkdirs()
            repeat(pad.pages) { i -> val b = android.graphics.Bitmap.createBitmap(1190, 1684, android.graphics.Bitmap.Config.ARGB_8888); pad.draw(android.graphics.Canvas(b).apply { scale(2f, 2f) }, i); File("build/shots/pad-$name$i.png").outputStream().use { b.compress(android.graphics.Bitmap.CompressFormat.PNG, 90, it) } }; return pad.pages }
        assertEquals(1, drawn("formal", n, "formal")); assertEquals(1, drawn("arch", n, "arch")); assertTrue(drawn("long", Doc(JSONObject(n.json.toString()).put("id", "n9").put("body", List(30) { n.s("body") }.joinToString("\n\n"))), "arch") > 1)
    }
    private fun <T> wait2(work: suspend () -> T): T = kotlinx.coroutines.runBlocking { work() }

    /** Against the real rules when the Firebase emulators run (EMULATOR=1). */
    @Test fun `real rules accept what the app sends`() = wait {
        org.junit.Assume.assumeTrue(System.getenv("EMULATOR") == "1")
        val http = OkHttpClient(); val db = "http://127.0.0.1:8080"; val id = "http://127.0.0.1:9099/identitytoolkit.googleapis.com"; val json = "application/json".toMediaType()
        fun put(path: String, fields: String) = http.newCall(okhttp3.Request.Builder().url("$db/v1/projects/demo-college/databases/(default)/documents/$path").header("Authorization", "Bearer owner").patch("{\"fields\":{$fields}}".toRequestBody(json)).build()).execute().use { assertEquals(it.body.string(), 200, it.code) }
        fun user(mail: String) = http.newCall(okhttp3.Request.Builder().url("$id/v1/accounts:signUp?key=k").post("""{"email":"$mail","password":"pass1234","returnSecureToken":true}""".toRequestBody(json)).build()).execute().use { JSONObject(it.body.string()).getString("localId") }
        fun cloud(name: String) = Cloud(app.getSharedPreferences(name, 0), http, "k", "demo-college", id, "http://127.0.0.1:9099/securetoken.googleapis.com", db)
        val helper = user("helper@x.yz"); val nobody = user("nobody@x.yz"); put("admins/$helper", """"name":{"stringValue":"সহকারী"},"role":{"stringValue":"editor"},"areas":{"arrayValue":{"values":[{"stringValue":"website"}]}}""")
        val out = cloud("no"); assertTrue(runCatching { out.login("nobody@x.yz", "pass1234") }.isFailure); assertNull(out.me)
        val c = cloud("yes"); c.login("helper@x.yz", "pass1234"); assertNotEquals("", c.get("admins", helper)!!.s("lastLogin")); val d = Desk(c, desk.site); val (small, full) = app.media.picture(Fake.jpeg(-0x336699), 240, 14_000, true)
        for (k in KINDS.values) { val f = Form(k, null); mapOf("title" to "ক", "body" to "খ", "category" to "গ", "url" to "https://youtu.be/abcdefghijk").forEach { (a, b) -> if (k.fields.any { it.key == a }) f.texts[a] = b }; if (k.fields.any { it.key == "image" }) { f.images["image"] = small; f.images["image+"] = full }; if (k == NOTICES) f.files += app.media.file(uri("ক.pdf", "%PDF-1".toByteArray()))
            d.load(k.col); val saved = d.save(f); assertFalse(saved.noMemo); val again = c.get(k.col, saved.doc.id)!!; assertEquals(k.col, "ক", again.s("title")); d.save(Form(k, again).apply { texts["title"] = "নতুন" }); assertEquals("নতুন", c.get(k.col, again.id)!!.s("title"))
            if (k == NOTICES) assertTrue(again.s("memo").endsWith("/০০১")); if (k == ALBUMS) { val p = d.addPhoto(again.id, small, full, 1); d.count(again.id, listOf(p)); assertEquals(1, d.photosOf(again.id).size) }; assertEquals(1, c.where(k.col, "fbDue", true).size)
            d.remove(k, c.get(k.col, again.id)!!); assertNull(c.get(k.col, again.id)) }
        assertEquals(2L, c.nextNumber("2026")); assertEquals(0, c.count("photos")); assertEquals(3, c.latest("activity", "at", 3).size); d.glance(); assertEquals(5, d.counts.size); assertEquals("nothing left behind", 0, c.list("photos").size + c.list("gallery").size); assertEquals(1, c.where("activity", "text", "অ্যালবাম: ক").count { it.s("action") == "add" })
        assertTrue("owners only", runCatching { c.commit(listOf(c.put("settings", "site", JSONObject().put("name", "x")))) }.isFailure); assertEquals(0, d.known().size); assertNotEquals("", nobody)
    }
}
