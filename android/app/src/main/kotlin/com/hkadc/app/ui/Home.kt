package com.hkadc.app.ui

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.pager.*
import androidx.compose.foundation.shape.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.*
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.hkadc.app.data.*
import androidx.compose.ui.res.painterResource
import com.hkadc.app.R
import kotlinx.coroutines.delay

@Composable
fun Home(ui: Ui) {
    val repo = ui.repo; val s = repo.settings
    Page(repo, top = { Masthead(ui) }) {
        repo.alert.let { if (it.isNotEmpty()) item(key = "alert") { Surface(color = tones.bad, contentColor = MaterialTheme.colorScheme.surface, shape = MaterialTheme.shapes.medium) { Row(Modifier.fillMaxWidth().padding(14.dp, 11.dp), Arrangement.spacedBy(10.dp)) { Icon(Icons.Rounded.PriorityHigh, null, Modifier.size(22.dp)); Text(it, style = MaterialTheme.typography.titleSmall) } } } }
        val slides = repo.list("slides").filter { it.b("on", true) && it.s("image").isNotEmpty() && it.s("from") <= Clock.today && !it.ended }.sortedBy { it.n("order") }
        if (slides.isNotEmpty()) item(key = "slides") { Slides(ui, slides, s.s("slideSeconds").toIntOrNull() ?: 6) }
        item(key = "today") { TodayCard(ui) }
        item(key = "doors") { Doors(ui) }
        item(key = "notices") { Heading(t("নোটিশ", "Notices")) { ui.tab("notices") }; if (repo.current.isEmpty()) Empty(t("এখন কোনো নোটিশ নেই।", "No notices right now.")) }
        val top = repo.current.sortedWith(compareByDescending<Doc> { it.b("urgent") }.thenByDescending { it.b("pinned") }.thenByDescending { it.s("date") }).take(4)
        items(top, { "n${it.id}" }) { NoticeRow(ui, it) }
        if (repo.events.isNotEmpty()) item(key = "events") { Heading(t("আসন্ন অনুষ্ঠান", "Coming up")); Card { repo.events.take(3).forEachIndexed { i, e -> if (i > 0) Gap(14.dp); EventRow(e) } } }
        val news = repo.list("news")
        if (news.isNotEmpty()) item(key = "news") { Heading(t("সংবাদ", "News")) { ui.go("news") }; LazyRow(Modifier.outside(), contentPadding = PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) { items(news.take(6), { it.id }) { StoryCard(ui, it, Modifier.width(250.dp)) } } }
        if (s.s("principalMessage").isNotEmpty()) item(key = "principal") {
            Heading(t("অধ্যক্ষের বাণী", "From the principal"))
            Card(onClick = { ui.go("principal") }) { Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                Portrait(repo.picture(s.s("principalPhoto")), s.local("principalName"), 78.dp)
                Column { Text(s.local("principalMessage"), maxLines = 3, overflow = TextOverflow.Ellipsis); Gap(6.dp); Text(s.local("principalName"), style = MaterialTheme.typography.titleSmall); Text(t("অধ্যক্ষ", "Principal"), color = tones.soft, style = MaterialTheme.typography.bodySmall) }
            } }
        }
    }
}
/** Lets a row of cards reach the edges of the screen. */
private fun Modifier.outside() = this.then(Modifier.layoutOutside(16.dp))

@Composable
private fun Masthead(ui: Ui) = Column {
    val s = ui.repo.settings
    Row(Modifier.fillMaxWidth().background(tones.band).statusBarsPadding().padding(16.dp, 10.dp, 4.dp, 10.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
        if (s.s("logo").isEmpty()) Image(painterResource(R.drawable.logo), null, Modifier.size(46.dp)) else Box(Modifier.size(46.dp).background(Color.White, CircleShape).padding(3.dp)) { coil3.compose.AsyncImage(ui.repo.picture(s.s("logo")), null, Modifier.fillMaxSize()) }
        Column(Modifier.weight(1f)) {
            Text(ui.repo.name, color = tones.onBand, style = MaterialTheme.typography.titleLarge, maxLines = 1, autoSize = androidx.compose.foundation.text.TextAutoSize.StepBased(9.sp, 20.sp, .5.sp))
            if (s.s("tagline").isNotEmpty()) Text(s.local("tagline"), color = tones.onBand.copy(alpha = .78f), style = MaterialTheme.typography.bodySmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        IconButton({ ui.go("settings") }) { Icon(Icons.Rounded.Tune, t("ভাষা ও লেখার মাপ", "Language and text size"), tint = tones.onBand) }
    }
    Arcade()
}

@Composable
private fun Slides(ui: Ui, slides: List<Doc>, seconds: Int) {
    val pager = rememberPagerState { slides.size }; val context = LocalContext.current
    // Counting starts again after every turn, also one made by hand.
    if (slides.size > 1 && LocalMoving.current) LaunchedEffect(pager.settledPage) { delay(seconds.coerceIn(3, 30) * 1000L); pager.animateScrollToPage((pager.settledPage + 1) % slides.size) }
    HorizontalPager(pager, Modifier.fillMaxWidth().aspectRatio(16f / 9.6f).clip(RoundedCornerShape(topStart = 110.dp, topEnd = 110.dp, bottomStart = 16.dp, bottomEnd = 16.dp))) { i ->
        val d = slides[i]; val link = d.s("link")
        Box(if (isWeb(link)) Modifier.clickable { context.open(link) } else Modifier) {
            Picture(ui.repo.picture(d.s("mobile").ifEmpty { d.s("image") }), Modifier.fillMaxSize())
            if (d.s("title").isNotEmpty()) Text(d.local("title"), Modifier.align(Alignment.BottomStart).fillMaxWidth().background(androidx.compose.ui.graphics.Brush.verticalGradient(listOf(Color.Transparent, Color(0xCC061527)))).padding(18.dp, 26.dp, 18.dp, 12.dp), Color.White, style = MaterialTheme.typography.titleLarge)
        }
    }
    if (slides.size > 1) Row(Modifier.fillMaxWidth().padding(top = 9.dp), Arrangement.Center) { slides.indices.forEach { Box(Modifier.padding(3.dp).size(if (it == pager.currentPage) 18.dp else 6.dp, 6.dp).background(if (it == pager.currentPage) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.outlineVariant, CircleShape)) } }
}

@Composable
private fun TodayCard(ui: Ui) {
    val repo = ui.repo; val mine = Prefs.course.takeIf { it in repo.programs }
    if (repo.programs.isEmpty()) return
    val now by rememberNow()
    Card(onClick = { ui.tab("routine") }) {
        Text(t("আজকের ক্লাস", "Today's classes") + " · " + tr(Clock.weekday), style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
        if (mine == null) { Text(t("আপনার কোর্স বেছে দিন, প্রতিদিনের ক্লাস এখানেই দেখাবে।", "Choose your course to see each day's classes here."), color = tones.soft); return@Card }
        Text(tr(mine), color = tones.soft, style = MaterialTheme.typography.bodySmall)
        val rows = lessons(repo, mine, Clock.weekday)
        if (rows.isEmpty()) { Text(t("আজ ক্লাস নেই।", "No classes today.")); return@Card }
        val running = running(rows, now); val left = rows.filter { it.s("time") >= now || it.s("time") == running }
        if (left.isEmpty()) Text(t("আজকের সব ক্লাস শেষ।", "All classes are over for today."))
        left.take(3).forEach { Row(Modifier.padding(top = 8.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) { Text(num(it.s("time")), Modifier.width(52.dp), style = MaterialTheme.typography.titleSmall); Text(tr(it.s("subject")), Modifier.weight(1f)); if (it.s("time") == running) Tag(t("এখন চলছে", "Now"), tones.good) else if (it.s("room").isNotEmpty()) Text(t("কক্ষ ", "Room ") + tr(it.s("room")), color = tones.soft, style = MaterialTheme.typography.bodySmall) } }
    }
}

@Composable
private fun Doors(ui: Ui) {
    val list: List<Triple<ImageVector, String, String>> = listOf(
        Triple(Icons.Rounded.HowToReg, t("ভর্তি", "Admission"), "admission"), Triple(Icons.Rounded.WorkspacePremium, t("ফলাফল", "Results"), "files/result"), Triple(Icons.Rounded.EditCalendar, t("পরীক্ষা", "Exams"), "files/exam"), Triple(Icons.AutoMirrored.Rounded.MenuBook, t("সিলেবাস", "Syllabus"), "files/syllabus"),
        Triple(Icons.Rounded.Groups, t("শিক্ষক", "Teachers"), "people/teacher"), Triple(Icons.Rounded.PhotoLibrary, t("গ্যালারি", "Gallery"), "gallery"), Triple(Icons.Rounded.SmartDisplay, t("ভিডিও", "Videos"), "videos"), Triple(Icons.Rounded.Call, t("যোগাযোগ", "Contact"), "contact"),
    )
    Column(Modifier.padding(top = 4.dp), Arrangement.spacedBy(14.dp)) { list.chunked(4).forEach { row -> Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp)) { row.forEach { (icon, label, to) ->
        Column(Modifier.weight(1f).clip(RoundedCornerShape(topStart = 40.dp, topEnd = 40.dp, bottomStart = 10.dp, bottomEnd = 10.dp)).clickable { ui.go(to) }, horizontalAlignment = Alignment.CenterHorizontally) {
            Box(Modifier.size(58.dp, 64.dp).clip(Doorway).background(tones.tile), Alignment.Center) { Icon(icon, null, Modifier.padding(top = 8.dp).size(27.dp), MaterialTheme.colorScheme.primary) }
            Text(label, Modifier.padding(vertical = 4.dp), style = MaterialTheme.typography.labelMedium, maxLines = 1, softWrap = false)
        }
    } } } }
}
