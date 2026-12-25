package com.hkadc.app

import coil3.request.allowHardware
import coil3.request.crossfade
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.v2.createComposeRule
import com.github.takahirom.roborazzi.captureRoboImage
import com.github.takahirom.roborazzi.captureScreenRoboImage
import com.hkadc.app.data.Prefs
import com.hkadc.app.ui.LocalMoving
import com.hkadc.app.ui.Root
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Walks through the app and keeps a picture of every screen in build/shots. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], qualifiers = "w360dp-h760dp-xhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class ScreenTest {
    @get:Rule val rule = createComposeRule()
    private val fake = Fake(); private lateinit var app: App
    @Before fun open() { app = fake.start(); coil3.SingletonImageLoader.setUnsafe(app.newImageLoader(app).newBuilder().crossfade(false).allowHardware(false).build()); wait { app.repo.refresh() } }
    @After fun close() = fake.stop()
    private fun show(start: String = "home") { rule.setContent { CompositionLocalProvider(LocalMoving provides false) { Root(app, start) } }; rule.waitForIdle() }
    private fun shot(name: String) { repeat(6) { rule.waitForIdle(); Thread.sleep(150); rule.mainClock.advanceTimeBy(150) }; rule.waitForIdle(); rule.onAllNodes(isRoot()).onFirst().captureRoboImage("build/shots/$name.png") }
    private fun see(text: String) = rule.waitUntil(8000) { rule.onAllNodesWithText(text, substring = true).fetchSemanticsNodes().isNotEmpty() }
    private fun tap(text: String) { rule.onAllNodesWithText(text, substring = true).onFirst().performClick(); rule.waitForIdle() }
    private fun scroll(text: String) = rule.onAllNodes(hasScrollToNodeAction()).filterToOne(hasAnyDescendant(hasText("", substring = true)) and !hasScrollToIndexActionOnRow()).performScrollToNode(hasText(text, substring = true))
    private fun hasScrollToIndexActionOnRow() = SemanticsMatcher("sideways") { androidx.compose.ui.semantics.SemanticsProperties.HorizontalScrollAxisRange in it.config }

    @Test fun home() { show(); see("আজকের ক্লাস"); see("এখন চলছে"); shot("home1"); scroll("আসন্ন অনুষ্ঠান"); shot("home2"); scroll("অধ্যক্ষের বাণী"); shot("home3") }
    @Test fun notices() {
        show(); rule.onAllNodesWithText("নোটিশ").filterToOne(hasClickAction()).performClick(); see("নোটিশ বোর্ড"); shot("notices")
        rule.onAllNodes(hasSetTextAction()).onFirst().performTextInput("ছুটি"); see("শীতকালীন"); assertEquals(0, rule.onAllNodesWithText("ফরম পূরণ", substring = true).fetchSemanticsNodes().size)
        rule.onNodeWithContentDescription("মুছুন").performClick(); tap("অর্ধ-বার্ষিক"); see("স্মারক নং"); see("প্রবেশপত্র"); shot("notice")
        assertTrue("n1" in Prefs.read); rule.onNodeWithContentDescription("সেভ করুন").performClick(); assertTrue("n1" in Prefs.saved)
        scroll("আসন বিন্যাস"); shot("notice2"); rule.waitUntil(5000) { fake.sent.any { "notices/n1" in it.replace("\\/", "/") && "increment" in it } }
        rule.onNodeWithContentDescription("ফিরে যান").performClick(); see("নোটিশ বোর্ড")
    }
    @Test fun routine() { show("routine"); see("এখন চলছে"); shot("routine"); tap("সোম"); see("আইসিটি"); tap("ডিগ্রী (পাস)"); see("ক্লাস নেই"); assertEquals("ডিগ্রী (পাস)", Prefs.course) }
    @Test fun more() { show("more"); see("কোর্সসমূহ"); shot("more"); tap("কোর্সসমূহ"); see("জাতীয় বিশ্ববিদ্যালয়ের"); shot("courses") }
    @Test fun people() { show(); tap("শিক্ষক"); see("প্রভাষক"); shot("people"); tap("প্রভাষক"); see("হিসাববিজ্ঞান"); shot("person") }
    @Test fun gallery() { show(); tap("গ্যালারি"); see("আমাদের ক্যাম্পাস"); shot("gallery"); tap("আমাদের ক্যাম্পাস"); rule.waitUntil(8000) { rule.onAllNodesWithContentDescription("লাইব্রেরি", substring = true).fetchSemanticsNodes().isNotEmpty() }; shot("album"); rule.onAllNodesWithContentDescription("লাইব্রেরি", substring = true).onFirst().performClick(); see("/ ৪"); shot("photo"); rule.onNodeWithContentDescription("বন্ধ করুন").performClick() }
    @Test fun rest() { show("principal"); see("স্বাগতম"); shot("principal") }
    @Test fun contact() { show("contact"); see("ম্যাপে দেখুন"); shot("contact") }
    @Test fun news() { show("news"); see("বিজয় দিবস"); shot("news"); tap("মহান বিজয়"); see("নমুনা সংবাদ"); shot("story") }
    @Test fun videos() { show("videos"); rule.waitForIdle(); shot("videos") }
    @Test fun choices() { show("settings"); tap("English"); see("Text size"); assertEquals("en", Prefs.lang); tap("Dark"); assertEquals("dark", Prefs.theme); shot("settings-en"); tap("Larger"); shot("settings-large"); assertEquals(1.3f, Prefs.scale); Prefs.chooseScale(1f) }
    @Test fun english() { Prefs.chooseLang("en"); show(); see("Today's classes"); shot("home-en") }
    @Test fun dark() { Prefs.chooseTheme("dark"); show(); see("আজকের ক্লাস"); shot("home-dark") }
    @Test fun large() { Prefs.chooseScale(1.3f); show(); see("আজকের ক্লাস"); shot("home-large"); Prefs.chooseScale(1f) }
    @Test fun offline() { fake.down = true; wait { app.repo.refresh(true) }; show(); see("ইন্টারনেট নেই"); see("আজকের ক্লাস"); shot("offline") }
    @Test fun login() {
        show("mine"); shot("login"); tap("লগইন করুন"); see("রোল ও পাসওয়ার্ড দিন")
        fake.answer("signInWithPassword", "!400{\"error\":{\"message\":\"INVALID_LOGIN_CREDENTIALS\"}}"); val boxes = rule.onAllNodes(hasSetTextAction()); boxes[0].performTextInput("1001"); boxes[1].performTextInput("demo1234"); tap("লগইন করুন"); see("মেলেনি")
        fake.answer("signInWithPassword", """{"localId":"s1","refreshToken":"r","idToken":"i","expiresIn":"3600"}""")
        fun f(vararg p: Pair<String, String>) = p.joinToString(",") { """"${it.first}":{"stringValue":"${it.second}"}""" }
        fake.answer("/students/s1", """{"name":"x/students/s1","fields":{${f("name" to "নমুনা শিক্ষার্থী", "roll" to "1001", "program" to "এইচএসসি", "session" to "2026-27")}}}""")
        fun sub(n: String, m: Int, g: String) = """{"mapValue":{"fields":{"name":{"stringValue":"$n"},"marks":{"integerValue":"$m"},"grade":{"stringValue":"$g"}}}}"""
        // The stand-in answers every query alike, so one row carries what each part needs.
        fake.answer(":runQuery", """[{"document":{"name":"x/r/r1","fields":{${f("exam" to "অর্ধ-বার্ষিক পরীক্ষা", "year" to "2026", "gpa" to "4.50", "month" to "2026-11", "title" to "ডিসেম্বর মাসের বেতন", "dueDate" to "2026-12-31")},"present":{"integerValue":"19"},"total":{"integerValue":"22"},"amount":{"integerValue":"300"},"paid":{"booleanValue":false},"subjects":{"arrayValue":{"values":[${sub("বাংলা", 74, "A")},${sub("ইংরেজি", 71, "A")},${sub("আইসিটি", 86, "A+")}]}}}}}]""")
        tap("লগইন করুন"); see("৪.৫০"); shot("mine"); scroll("বকেয়া"); shot("mine2"); rule.onNodeWithContentDescription("লগআউট").performClick(); rule.onAllNodesWithText("লগআউট").onFirst().performClick(); see("শিক্ষার্থী লগইন"); assertEquals("", app.cloud.uid)
    }
    @Test fun admission() {
        fake.answer(":commit", "{}"); show("admission"); see("শিক্ষার্থীর নাম"); shot("admission"); fun put(label: String, v: String) = rule.onNode(hasSetTextAction() and hasText(label)).performScrollTo().performTextInput(v)
        put("শিক্ষার্থীর নাম", "পরীক্ষা"); put("পিতার নাম", "পিতা"); put("মাতার নাম", "মাতা"); put("মোবাইল নম্বর", "০১৭১২৩৪৫৬৭৮"); put("ঠিকানা", "গলাচিপা"); fun next(t: String) = rule.onNodeWithText(t).performScrollTo().performClick()
        next("পরের ধাপ"); see("সবগুলো ঘর"); rule.onNodeWithContentDescription("তারিখ বাছুন", useUnmergedTree = true).let { runCatching { it.assertExists() } }
        rule.onNode(SemanticsMatcher("date") { it.config.getOrNull(androidx.compose.ui.semantics.SemanticsActions.OnClick)?.label == "তারিখ বাছুন" }).performScrollTo().performClick(); rule.waitForIdle(); rule.onAllNodesWithText("15", substring = true).filter(hasClickAction()).onFirst().performClick(); rule.onNodeWithText("ঠিক আছে").performClick()
        next("পরের ধাপ"); see("এসএসসি রোল"); shot("admission2"); fun pick(label: String, v: String) { rule.onNode(hasText(label) and hasClickAction()).performScrollTo().performClick(); rule.waitForIdle(); rule.onAllNodesWithText(v).onLast().performClick() }
        pick("কোর্স", "এইচএসসি"); pick("এসএসসি বোর্ড", "বরিশাল"); put("এসএসসি রোল", "১২৩"); put("পাসের সাল", "2026"); put("এসএসসি জিপিএ", "৪.৫"); next("পরের ধাপ"); see("গলাচিপা"); shot("admission3"); rule.onNodeWithText("জমা দিন").performScrollTo().performClick(); see("ট্র্যাকিং কোড"); see("আবেদন জমা হয়েছে"); shot("admission4")
        val sent = fake.sent.last { "admissionStatus" in it }; for (part in listOf("01712345678", "\"4.5\"", "\"123\"", "2010-12-15", "\"pending\"", "বরিশাল")) assertTrue(part, part in sent)
    }
    @Test fun paper() {
        val b = java.io.ByteArrayOutputStream(); android.graphics.Bitmap.createBitmap(300, 420, android.graphics.Bitmap.Config.ARGB_8888).apply { eraseColor(-0x336699) }.compress(android.graphics.Bitmap.CompressFormat.JPEG, 80, b)
        val file = java.io.File(app.cacheDir, "x.jpg").apply { writeBytes(b.toByteArray()) }; var tries = 0
        rule.setContent { com.hkadc.app.ui.CollegeTheme { com.hkadc.app.ui.PaperViewer(com.hkadc.app.ui.Paper("নমুনা", true) { if (tries++ == 0) throw java.io.IOException() else file }) {} } }
        see("আবার চেষ্টা করুন"); rule.onNode(hasText("আবার চেষ্টা করুন") and hasClickAction()).performClick(); rule.waitUntil(8000) { rule.onAllNodesWithContentDescription("ফোনে জমা করুন").fetchSemanticsNodes().isNotEmpty() }; shot("paper")
    }
}
