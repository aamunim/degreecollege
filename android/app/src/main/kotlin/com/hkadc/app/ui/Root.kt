package com.hkadc.app.ui

import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.hkadc.app.App
import com.hkadc.app.BuildConfig
import com.hkadc.app.data.Doc
import com.hkadc.app.data.KINDS
import com.hkadc.app.data.explain
import com.hkadc.app.data.t
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.io.File
import java.io.IOException

/** A question before something that cannot be taken back. */
class Question(val title: String, val text: String, val yes: String, val act: () -> Unit)

/** What every screen may ask for: the data, another screen, or something shown over everything. */
class Ui(val app: App, val nav: NavHostController) {
    val desk get() = app.desk
    val cloud get() = app.cloud
    var photos by mutableStateOf<Pair<List<String>, Int>?>(null)
    var paper by mutableStateOf<Paper?>(null)
    var question by mutableStateOf<Question?>(null)
    /** Something the person must know, until they say OK. */
    var message by mutableStateOf("")
    /** The lock is up; nothing may float above it. */
    val locked get() = com.hkadc.app.data.Prefs.guarded && !app.unlocked && cloud.me != null
    var busy by mutableStateOf(false); private set
    /** What a new item starts with, when it comes from the letterhead or from the page. */
    var start: JSONObject? = null
    fun go(route: String) = nav.navigate(route) { launchSingleTop = true }
    val back: () -> Unit = { if (nav.previousBackStackEntry != null) nav.popBackStack() }
    /** Work that finishes even when the screen is turned or left. One at a time. */
    fun run(work: suspend () -> Unit) {
        if (busy) return
        busy = true; desk.step = t("অপেক্ষা করুন…", "Please wait…")
        app.scope.launch { try { work() } catch (e: CancellationException) { throw e } catch (e: com.hkadc.app.Refused) { message = e.why } catch (e: IOException) { message = explain(e) } finally { busy = false; desk.step = "" } }
    }
    /** Sends one item to the page. The site already has it, so a failure here is said, not undone. */
    suspend fun post(col: String, d: Doc): Boolean = try {
        val pages = if (col == "notices" && d.b("share") && d.b("pad", true) && d.s("body").isNotBlank()) app.papers.sheets(d) else emptyList()
        val state = desk.post(col, d.id, pages)
        app.note(when (state) { "planned" -> t("ফেসবুকে নির্ধারিত দিনে যাবে।", "It will be on Facebook on its date."); "posted" -> t("ফেসবুক পেজেও দেওয়া হয়েছে।", "Also on the Facebook page."); "theirs" -> t("ভিডিওটি ফেসবুকেই আছে।", "It is on Facebook already."); else -> t("হয়ে গেছে।", "Done.") }); true
    } catch (e: IOException) { message = t("ওয়েবসাইটে আছে, কিন্তু ফেসবুকে যায়নি। ", "It is on the website but not on Facebook. ") + explain(e); false }
}
/** A file to read: a PDF, or one picture. */
class Paper(val title: String, val image: Boolean = false, val load: suspend () -> File)

@Composable
fun Root(app: App, start: String = "home") {
    val nav = rememberNavController(); val ui = remember { Ui(app, nav) }
    val signedIn = app.cloud.me != null
    LaunchedEffect(signedIn) { if (signedIn) { launch { runCatching { app.cloud.check() } }; launch { app.desk.lookForUpdate(BuildConfig.VERSION_CODE) }; app.desk.askPage(); if (app.desk.page.state == "on") try { app.desk.lookForDue() } catch (_: IOException) {} } }
    CollegeTheme {
        Scaffold(contentWindowInsets = WindowInsets.navigationBars) { inset ->
            val space = Modifier.padding(inset).consumeWindowInsets(inset).imePadding()
            // Not under the opening screen: a field there may take the focus and bring up the keyboard.
            if (!signedIn) Box(space) { if (app.opened) Login(ui) }
            else NavHost(nav, start, space, enterTransition = { fadeIn() + slideInHorizontally { it / 10 } }, exitTransition = { fadeOut() }, popEnterTransition = { fadeIn() }, popExitTransition = { fadeOut() }) {
                composable("home") { Home(ui) }
                composable("settings") { Choices(ui) }
                composable("pad") { PadScreen(ui) }
                composable("facebook") { Facebook(ui) }
                composable("list/{col}") { s -> KINDS[s.arguments?.getString("col")]?.let { Items(ui, it) } }
                composable("edit/{col}/{id}") { s -> KINDS[s.arguments?.getString("col")]?.let { Edit(ui, it, Uri.decode(s.arguments?.getString("id").orEmpty())) } }
                composable("album/{id}") { s -> Album(ui, Uri.decode(s.arguments?.getString("id").orEmpty())) }
            }
        }
        ui.photos?.let { (list, first) -> PhotoViewer(list, first) { ui.photos = null } }
        ui.paper?.let { PaperViewer(it) { ui.paper = null } }
        if (signedIn) Guard(ui)
        Opening(app)
        if (ui.busy) { BackHandler {}; Box(Modifier.fillMaxSize().background(Color(0x99050B14)).pointerInput(Unit) { detectTapGestures {} }, Alignment.Center) { Surface(shape = MaterialTheme.shapes.large) { Row(Modifier.padding(24.dp, 20.dp), Arrangement.spacedBy(18.dp), Alignment.CenterVertically) { CircularProgressIndicator(Modifier.size(28.dp), strokeWidth = 3.dp); Text(app.desk.step) } } } }
        if (!ui.locked) ui.question?.let { q -> AlertDialog({ ui.question = null }, { TextButton({ ui.question = null; q.act() }) { Text(q.yes, color = MaterialTheme.colorScheme.error) } }, dismissButton = { TextButton({ ui.question = null }) { Text(t("না, থাক", "No")) } }, title = { Text(q.title, style = MaterialTheme.typography.titleLarge) }, text = { Text(q.text) }) }
        if (ui.message.isNotEmpty() && !ui.locked) AlertDialog({ ui.message = "" }, { TextButton({ ui.message = "" }) { Text(t("ঠিক আছে", "OK")) } }, text = { Text(ui.message, style = MaterialTheme.typography.bodyLarge) })
    }
}
