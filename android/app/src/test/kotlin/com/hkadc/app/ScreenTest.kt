package com.hkadc.app

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.MediaStore
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import coil3.request.allowHardware
import coil3.request.crossfade
import com.github.takahirom.roborazzi.captureRoboImage
import com.hkadc.app.data.*
import com.hkadc.app.ui.Root
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** Walks through the app and keeps a picture of every screen in build/shots. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], qualifiers = "w360dp-h760dp-xhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class ScreenTest {
    @get:Rule val rule = createAndroidComposeRule<androidx.activity.ComponentActivity>()
    private val fake = Fake(); private lateinit var app: App
    @Before fun open() { app = fake.start(); coil3.SingletonImageLoader.setUnsafe(app.newImageLoader(app).newBuilder().crossfade(false).allowHardware(false).build()) }
    @After fun close() = fake.stop()
    private fun show(start: String = "home", login: Boolean = true) { if (login) wait { app.cloud.login("a@b.c", "right") }; rule.setContent { Root(app, start) }; rule.waitForIdle() }
    private fun shot(name: String) { repeat(5) { rule.waitForIdle(); Thread.sleep(120) }; rule.onAllNodes(isRoot()).onLast().captureRoboImage("build/shots/$name.png") }
    private fun see(text: String) = rule.waitUntil(8000) { rule.onAllNodesWithText(text, substring = true).fetchSemanticsNodes().isNotEmpty() }
    private fun gone(text: String) = rule.waitUntil(8000) { rule.onAllNodesWithText(text, substring = true).fetchSemanticsNodes().isEmpty() }
    /** Lets the app work on until this is so and nothing covers the screen. */
    private fun until(what: () -> Boolean) = rule.waitUntil(8000) { rule.waitForIdle(); what() && app.desk.step.isEmpty() }
    private fun tap(text: String) { rule.onAllNodes(hasText(text, substring = true) and hasClickAction()).onFirst().performClick(); rule.waitForIdle() }
    private fun press(text: String) { rule.onNode(hasText(text) and hasClickAction()).performScrollTo().performClick(); rule.waitForIdle() }
    private fun icon(text: String) { rule.onAllNodesWithContentDescription(text, substring = true).onFirst().performClick(); rule.waitForIdle() }
    private fun type(label: String, v: String) = rule.onNode(hasSetTextAction() and hasText(label)).performScrollTo().performTextInput(v)
    /** Plays the camera app: writes a photo where it was asked to. */
    private fun snap(ok: Boolean = true) {
        val shadow = shadowOf(rule.activity); val asked = shadow.nextStartedActivityForResult; assertEquals(MediaStore.ACTION_IMAGE_CAPTURE, asked.intent.action); assertTrue(asked.intent.flags and Intent.FLAG_GRANT_WRITE_URI_PERMISSION != 0)
        @Suppress("DEPRECATION") val to = asked.intent.getParcelableExtra<Uri>(MediaStore.EXTRA_OUTPUT)!!; if (ok) File(app.cacheDir, "shots/${to.lastPathSegment}").writeBytes(Fake.jpeg(-0x449955))
        rule.runOnUiThread { shadow.receiveResult(asked.intent, if (ok) Activity.RESULT_OK else Activity.RESULT_CANCELED, null) }; rule.waitForIdle()
    }

    @Test fun login() {
        show(login = false); see("এডমিন অ্যাপ"); shot("login"); tap("লগইন করুন"); see("ইমেইল ও পাসওয়ার্ড দিন"); type("ইমেইল", "a@b.c"); type("পাসওয়ার্ড", "wrong"); tap("লগইন করুন"); see("মেলেনি"); type("পাসওয়ার্ড", "right"); tap("লগইন করুন"); see("কলেজ প্যাড"); see("মোঃ করিম")
        icon("সেটিংস"); see("অ্যাপের ডিজাইন"); shot("settings"); press("লগআউট"); rule.onAllNodesWithText("লগআউট").onLast().performClick(); see("এডমিন অ্যাপ"); assertNull(app.cloud.me)
    }
    @Test fun home() { show(); see("যুক্ত আছে"); see("১টি এখনো পেজে যায়নি"); shot("home"); see("২টি"); see("শুভ সকাল, মোঃ করিম"); six() }
    private fun six() = listOf("নোটিশ", "হোম স্লাইডার", "গ্যালারি", "ভিডিও", "সংবাদ", "কলেজ প্যাড").forEach { rule.onNode(hasText(it) and hasClickAction()).assertExists() }
    @Test fun designs() {
        show(); icon("সেটিংস"); tap("সোজাসাপ্টা"); icon("ফিরে যান"); see("আজ কী প্রকাশ করবেন"); see("সর্বশেষ কাজ"); see("২৭ ডিসেম্বর"); six(); shot("home2"); icon("নতুন: সংবাদ"); see("নতুন সংবাদ"); icon("ফিরে যান")
        icon("সেটিংস"); tap("রঙিন"); icon("ফিরে যান"); see("ওয়েবসাইট দেখুন"); six(); shot("home3"); Prefs.chooseTheme("dark"); shot("home3-dark"); Prefs.chooseDesign("2"); shot("home2-dark"); Prefs.chooseDesign("1"); shot("home1-dark")
        Prefs.chooseTheme("light"); Prefs.chooseScale(1.3f); listOf("1", "2", "3").forEach { Prefs.chooseDesign(it); shot("home$it-large") }; Prefs.chooseScale(1f); Prefs.chooseLang("en"); listOf("1", "2", "3").forEach { Prefs.chooseDesign(it); shot("home$it-en") }
    }
    @Test fun signIns() { show(login = false); listOf("1", "2", "3").forEach { d -> Prefs.chooseDesign(d); see("লগইন করুন"); shot("login$d"); Prefs.chooseTheme("dark"); shot("login$d-dark"); Prefs.chooseTheme("light"); Prefs.chooseScale(1.3f); shot("login$d-large"); Prefs.chooseScale(1f) } }
    @Test fun evening() { Clock.fixed = java.time.LocalDateTime.of(2026, 12, 27, 19, 0); show(); see("শুভ সন্ধ্যা"); see("২টি"); shot("home1-night") }
    @Test fun snapFirst() {
        show(); see("২টি"); tap("ছবি তুলে প্রকাশ করুন"); snap(); see("কোথায় যাবে"); shot("snap"); tap("নতুন নোটিশ"); see("ফাইলের নাম"); icon("ফিরে যান"); tap("বের হব"); see("ছবি তুলে")
        tap("ছবি তুলে প্রকাশ করুন"); snap(); rule.onAllNodes(hasText("গ্যালারি") and hasClickAction()).onLast().performClick(); see("কোন অ্যালবামে"); see("১৬ ডিসেম্বর"); shot("snap-album"); tap("১৬ ডিসেম্বর"); until { fake.value("albums/a1", "count") == "3" }; see("৩টি ছবি ফেসবুকে"); icon("ফিরে যান")
        // Naming a new album is not walked through: a text field in a dialog never comes to rest under Robolectric.
        tap("ছবি তুলে প্রকাশ করুন"); snap(); tap("নতুন স্লাইড"); see("প্রকাশ করুন"); tap("প্রকাশ করুন"); until { fake.all("slides").size == 3 }; assertTrue(fake.all("slides").all { fake.value(it, "image")!!.length > 100 && fake.value(it, "photoId") != "" })
    }
    @Test fun lock() {
        var answer = false; var asked = 0; app.prover = object : Prover { override fun able(activity: androidx.activity.ComponentActivity) = true; override fun ask(activity: androidx.activity.ComponentActivity, done: (Boolean) -> Unit) { asked++; done(answer) } }
        show("settings"); press("আঙুলের ছাপ দিয়ে খুলবে"); assertFalse("needs proof", Prefs.guarded); answer = true; press("আঙুলের ছাপ দিয়ে খুলবে"); assertTrue(Prefs.guarded); see("অ্যাপের ডিজাইন"); rule.onNodeWithText("খুলুন").assertDoesNotExist()
        answer = false; app.unlocked = false; see("অ্যাপটি লক করা আছে"); shot("lock"); tap("খুলুন"); see("লক করা আছে"); answer = true; tap("খুলুন"); gone("লক করা আছে"); assertTrue(asked >= 4)
        app.unlocked = false; answer = false; see("লক করা আছে"); tap("পাসওয়ার্ড দিয়ে ঢুকুন"); see("লগইন করুন"); assertNull(app.cloud.me); assertFalse(Prefs.guarded)
    }
    @Test fun opening() {
        app.opened = false; wait { app.cloud.login("a@b.c", "right") }; rule.mainClock.autoAdvance = false; rule.setContent { Root(app) }; var at = 0L
        for (ms in listOf(300L, 700, 1000, 1300, 1600, 2200)) { rule.mainClock.advanceTimeBy(ms - at); at = ms; rule.onAllNodes(isRoot()).onLast().captureRoboImage("build/shots/opening-$ms.png") }
        assertFalse(app.opened); rule.mainClock.advanceTimeBy(1200); assertTrue(app.opened); rule.mainClock.autoAdvance = true; gone("My HKADC"); see("শুভ সকাল")
    }
    @Test fun openingSkipped() { app.opened = false; rule.mainClock.autoAdvance = false; rule.setContent { Root(app) }; rule.mainClock.advanceTimeBy(300); rule.onNode(hasSetTextAction() and hasText("ইমেইল")).assertDoesNotExist(); rule.onNode(isRoot()).performTouchInput { click() }; rule.mainClock.advanceTimeBy(600); assertTrue(app.opened); rule.mainClock.autoAdvance = true; gone("My HKADC"); see("লগইন করুন") }
    @Test fun update() { fake.release = """{"version":${BuildConfig.VERSION_CODE + 1},"name":"9.9","notes":"","url":"${app.desk.site}/app/x.apk"}"""; show(); see("নতুন সংস্করণ ৯.৯"); fake.release = """{"version":${BuildConfig.VERSION_CODE},"name":"9.9","url":"${app.desk.site}/x"}"""; wait { app.desk.lookForUpdate(BuildConfig.VERSION_CODE) }; gone("নতুন সংস্করণ"); fake.release = """{"version":999,"url":"https://evil.example/x.apk"}"""; wait { app.desk.lookForUpdate(1) }; assertNull(app.desk.update) }
    @Test fun english() { Prefs.chooseLang("en"); show(); see("Letterhead"); shot("home-en"); tap("Notices"); see("New notice"); tap("New notice"); see("Publish"); shot("edit-en") }
    @Test fun dark() { Prefs.chooseTheme("dark"); show("list/notices"); see("শীতকালীন"); shot("notices-dark") }
    @Test fun large() { Prefs.chooseScale(1.3f); show(); see("যুক্ত আছে"); shot("home-large"); press("নোটিশ"); see("শীতকালীন"); tap("শীতকালীন"); see("বিস্তারিত"); shot("edit-large") }
    @Test fun offline() { wait { app.cloud.login("a@b.c", "right") }; fake.down = true; show("list/news", false); see("আবার চেষ্টা করুন"); shot("offline"); fake.down = false; tap("আবার চেষ্টা করুন"); see("মহান বিজয়") }
    @Test fun notice() {
        show("list/notices"); see("অর্ধ-বার্ষিক"); shot("notices"); tap("নতুন নোটিশ"); see("প্রকাশ করুন"); shot("edit"); tap("প্রকাশ করুন"); see("শিরোনাম দিন"); tap("ঠিক আছে")
        type("শিরোনাম", "ভর্তির নোটিশ"); type("বিস্তারিত", "ভর্তি শুরু"); val photos = fake.all("photos").size
        rule.onAllNodesWithText("ছবি তুলুন").onFirst().performScrollTo().performClick(); snap(false); rule.onNodeWithText("ফাইলের নাম").assertDoesNotExist(); rule.onAllNodesWithText("ছবি তুলুন").onFirst().performScrollTo().performClick(); snap(); see("ফাইলের নাম"); shot("edit-photo")
        rule.onNodeWithText("আরও অপশন").performScrollTo().performClick(); rule.onNodeWithText("ফেসবুক পেজেও দিন").performScrollTo(); shot("edit-more"); tap("প্রকাশ করুন"); until { fake.all("notices").size == 3 && fake.asked.isNotEmpty() }; see("নতুন নোটিশ"); see("ভর্তির নোটিশ"); see("ফেসবুকে আছে"); assertEquals(photos + 1, fake.all("photos").size); assertFalse(File(app.filesDir, "draft-notices-new.json").exists())
    }
    @Test fun leaving() {
        show("list/notices"); see("শীতকালীন"); tap("শীতকালীন"); see("নোটিশ সম্পাদনা"); icon("ফিরে যান"); see("অর্ধ-বার্ষিক"); tap("শীতকালীন"); see("নোটিশ সম্পাদনা"); type("শিরোনাম", "বদল "); icon("ফিরে যান"); see("বের হবেন"); shot("leave"); tap("না, থাক"); see("নোটিশ সম্পাদনা"); icon("ফিরে যান"); tap("বের হব"); see("অর্ধ-বার্ষিক"); assertEquals("শীতকালীন ছুটির নোটিশ", fake.value("notices/n2", "title"))
        icon("আরও: শীতকালীন"); shot("menu"); tap("মুছে ফেলুন"); see("ফেরত আনা যাবে না"); tap("মুছে ফেলুন"); gone("শীতকালীন"); assertFalse(fake.has("notices/n2"))
    }
    @Test fun unfinished() { File(app.filesDir, "draft-news-new.json").let { f -> Form(NEWS, null).apply { texts["title"] = "আধা লেখা" }.write(f) }; show("edit/news/new"); see("ফিরিয়ে আনা হয়েছে"); see("আধা লেখা"); tap("বাদ দিন"); gone("আধা লেখা") }
    @Test fun failure() { show("list/news"); see("মহান বিজয়"); fake.fbFails = true; tap("নতুন সংবাদ"); type("শিরোনাম", "নতুন খবর"); type("বিস্তারিত", "লেখা"); tap("প্রকাশ করুন"); see("ফেসবুকে যায়নি"); see("টোকেন"); shot("fb-failed"); tap("ঠিক আছে"); see("নতুন খবর"); assertEquals(2, fake.all("news").size)
        fake.refuse = "/news/"; tap("নতুন সংবাদ"); type("শিরোনাম", "তৃতীয়"); type("বিস্তারিত", "লেখা"); tap("প্রকাশ করুন"); see("অনুমতি নেই"); tap("ঠিক আছে"); see("তৃতীয়"); see("প্রকাশ করুন") }
    @Test fun slides() { show("list/slides"); see("ভর্তি চলছে"); shot("slides"); icon("আরও: আমাদের"); tap("চালু করুন"); until { fake.value("slides/s2", "on") == "true" }; tap("নতুন স্লাইড"); see("আড়াআড়ি"); press("ছবি তুলুন"); snap(); until { rule.onAllNodesWithText("বাদ দিন").fetchSemanticsNodes().isNotEmpty() }; shot("edit-slide"); tap("প্রকাশ করুন"); until { fake.all("slides").size == 3 } }
    @Test fun album() {
        show("list/albums"); see("বিজয় দিবস"); shot("albums"); tap("বিজয় দিবস"); see("২টি ছবি ফেসবুকে যায়নি"); shot("album"); tap("ছবি তুলুন"); snap(); see("৩টি ছবি ফেসবুকে যায়নি"); until { fake.value("albums/a1", "count") == "3" }; tap("ফেসবুকে দিন"); until { fake.asked.any { it.optString("col") == "albums" } }
        rule.onAllNodesWithContentDescription("ছবি").onFirst().performTouchInput { longClick() }; see("১টি বাছাই"); shot("album-pick"); icon("মুছে ফেলুন"); tap("মুছে ফেলুন"); until { fake.value("albums/a1", "count") == "2" }
    }
    @Test fun newAlbum() { show("list/albums"); see("বিজয় দিবস"); tap("নতুন অ্যালবাম"); type("অ্যালবামের নাম", "পিকনিক"); tap("অ্যালবাম খুলুন"); see("এখনো কোনো ছবি নেই"); see("পিকনিক"); icon("ফিরে যান"); see("নতুন অ্যালবাম") }
    @Test fun videos() { show("list/videos"); see("নবীন বরণ"); shot("videos"); tap("নতুন ভিডিও"); type("YouTube বা Facebook লিংক", "abc"); type("শিরোনাম", "ভিডিও"); tap("প্রকাশ করুন"); see("ভিডিও লিংক দিন"); shot("edit-video") }
    @Test fun news() { show("list/news"); see("মহান বিজয়"); shot("news"); tap("মহান বিজয়"); see("সংবাদ সম্পাদনা"); shot("edit-news") }
    @Test fun pad() { show("pad"); see("বিষয়"); tap("PDF দেখুন"); see("আগে বিষয়"); tap("ঠিক আছে"); type("বিষয়", "ছুটির বিজ্ঞপ্তি"); type("বিস্তারিত", "কলেজ বন্ধ"); press("পরের নম্বর"); see("০৪২"); shot("pad"); tap("নোটিশ হিসেবে"); see("নতুন নোটিশ"); see("ছুটির বিজ্ঞপ্তি"); tap("প্রকাশ করুন"); until { fake.all("notices").size == 3 }; assertEquals("42", fake.value("counters/2026", "last")) }
    @Test fun facebook() {
        fake.posts = """[{"id":"7_5","text":"#সংবাদ\nফুটবলে জয়\nআন্তঃকলেজ ফাইনালে জয়","at":"2026-12-26T05:00:00+0000","link":"https://f/5","video":"","cover":"","pictures":[]}]"""
        show("facebook"); see("ফুটবলে জয়"); see("পেজে যায়নি"); shot("facebook"); tap("অন্য জায়গায়"); see("কোথায় যাবে"); tap("বাতিল"); tap("সংবাদ-এ আনুন"); see("নতুন সংবাদ"); see("পেজে আবার যাবে না"); tap("প্রকাশ করুন"); until { fake.all("news").size == 2 }; assertTrue(fake.asked.isEmpty())
    }
    @Test fun unconnected() { fake.connected = false; show(); see("এখনো যুক্ত হয়নি"); tap("ফেসবুক পেজ"); see("Vercel"); shot("facebook-off"); icon("ফিরে যান"); press("নোটিশ"); see("শীতকালীন"); tap("নতুন নোটিশ"); type("শিরোনাম", "ক"); type("বিস্তারিত", "খ"); tap("প্রকাশ করুন"); until { fake.all("notices").size == 3 }; assertTrue(fake.all("notices").none { fake.value(it, "fbDue") == "true" }) }
}
