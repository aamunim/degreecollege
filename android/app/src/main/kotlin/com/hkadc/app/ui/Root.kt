package com.hkadc.app.ui

import android.net.Uri
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.Campaign
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Menu
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.hkadc.app.App
import com.hkadc.app.data.Prefs
import com.hkadc.app.data.num
import com.hkadc.app.data.t
import java.io.File

/** What every screen may ask for: the data, another screen, or something shown over everything. */
class Ui(val app: App, val nav: NavHostController) {
    val repo get() = app.repo
    val cloud get() = app.cloud
    var photos by mutableStateOf<Pair<List<String>, Int>?>(null)
    var paper by mutableStateOf<Paper?>(null)
    fun go(route: String) = nav.navigate(route) { launchSingleTop = true }
    fun tab(route: String) = nav.navigate(route) { popUpTo(nav.graph.findStartDestination().id) { saveState = true }; launchSingleTop = true; restoreState = true }
    val back: () -> Unit = { if (nav.previousBackStackEntry != null) nav.popBackStack() }
}
/** A file to read: a PDF, or one picture. */
class Paper(val title: String, val image: Boolean = false, val load: suspend () -> File)

@Composable
fun Root(app: App, start: String = "home") {
    val nav = rememberNavController()
    val ui = remember { Ui(app, nav) }
    val at = nav.currentBackStackEntryAsState().value?.destination?.route ?: start
    LaunchedEffect(Unit) { app.repo.refresh() }
    CollegeTheme {
        val unread = app.repo.current.count { it.isNew && it.id !in Prefs.read }
        val tabs = listOf(
            Triple("home", t("হোম", "Home"), Icons.Rounded.Home to Icons.Outlined.Home), Triple("notices", t("নোটিশ", "Notices"), Icons.Rounded.Campaign to Icons.Outlined.Campaign), Triple("routine", t("রুটিন", "Routine"), Icons.Rounded.CalendarMonth to Icons.Outlined.CalendarMonth),
            Triple("mine", t("আমার", "My page"), Icons.Rounded.Person to Icons.Outlined.Person), Triple("more", t("আরও", "More"), Icons.Rounded.Menu to Icons.Outlined.Menu),
        )
        Scaffold(contentWindowInsets = WindowInsets.navigationBars, bottomBar = {
            if (tabs.any { it.first == at }) NavigationBar(containerColor = MaterialTheme.colorScheme.surfaceContainer) {
                tabs.forEach { (route, label, icons) -> NavigationBarItem(at == route, { ui.tab(route) }, label = { Text(label, maxLines = 1) }, icon = {
                    BadgedBox({ if (route == "notices" && unread > 0) Badge { Text(num(unread)) } }) { Icon(if (at == route) icons.first else icons.second, null) }
                }) }
            }
        }) { inset: PaddingValues ->
            NavHost(nav, start, Modifier.padding(inset).consumeWindowInsets(inset).imePadding(), enterTransition = { fadeIn() + slideInHorizontally { it / 10 } }, exitTransition = { fadeOut() }, popEnterTransition = { fadeIn() }, popExitTransition = { fadeOut() }) {
                composable("home") { Home(ui) }
                composable("notices") { Notices(ui) }
                composable("routine") { Routine(ui) }
                composable("mine") { Mine(ui) }
                composable("more") { More(ui) }
                fun one(route: String, screen: @Composable (String) -> Unit) = composable("$route/{key}") { screen(Uri.decode(it.arguments?.getString("key").orEmpty())) }
                one("notice") { NoticeView(ui, it) }
                one("story") { StoryView(ui, it) }
                one("people") { People(ui, it) }
                one("person") { PersonView(ui, it) }
                one("files") { Files(ui, it) }
                one("album") { AlbumView(ui, it) }
                one("page") { PageView(ui, it) }
                composable("news") { News(ui) }
                composable("courses") { Courses(ui) }
                composable("gallery") { Gallery(ui) }
                composable("videos") { Videos(ui) }
                composable("principal") { Principal(ui) }
                composable("contact") { Contact(ui) }
                composable("admission") { Admission(ui) }
                composable("settings") { Choices(ui) }
            }
        }
        Box(Modifier.fillMaxSize()) {
            ui.photos?.let { (list, first) -> PhotoViewer(list, first) { ui.photos = null } }
            ui.paper?.let { PaperViewer(it) { ui.paper = null } }
        }
    }
}
