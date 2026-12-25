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
import com.hkadc.app.data.*
import android.content.Intent

@Composable
fun More(ui: Ui) {
    val repo = ui.repo; val right = Icons.AutoMirrored.Rounded.KeyboardArrowRight; val context = LocalContext.current
    @Composable fun group(title: String, list: List<Triple<ImageVector, String, String>>) { if (list.isNotEmpty()) { Heading(title); Card(pad = 0.dp) { list.forEach { (icon, label, to) -> Line(icon, label, end = right) { ui.go(to) } } } } }
    val pages = repo.list("pages").sortedBy { it.n("order") }
    Page(repo, t("আরও", "More"), parts = listOf(repo.rest), space = 4.dp) {
        item { group(t("পড়াশোনা", "Studies"), listOf(Triple(Icons.Rounded.HowToReg, t("ভর্তির আবেদন", "Apply for admission"), "admission"), Triple(Icons.Rounded.School, t("কোর্সসমূহ", "Courses"), "courses"), Triple(Icons.AutoMirrored.Rounded.MenuBook, t("সিলেবাস", "Syllabus"), "files/syllabus"), Triple(Icons.Rounded.EditCalendar, t("পরীক্ষার রুটিন", "Exam schedule"), "files/exam"), Triple(Icons.Rounded.WorkspacePremium, t("প্রকাশিত ফলাফল", "Published results"), "files/result"), Triple(Icons.Rounded.Folder, t("ফর্ম ও ফাইল", "Forms and files"), "files/form"))) }
        item { group(t("কলেজ", "The college"), listOf(Triple(Icons.Rounded.RecordVoiceOver, t("অধ্যক্ষের বাণী", "From the principal"), "principal"), Triple(Icons.Rounded.Groups, t("শিক্ষকমন্ডলী", "Teachers"), "people/teacher"), Triple(Icons.Rounded.Badge, t("কর্মচারী", "Staff"), "people/staff")) + (if (repo.list("teachers").any { it.s("kind") == "retired" }) listOf(Triple(Icons.Rounded.Elderly, t("অবসরপ্রাপ্ত শিক্ষক", "Retired teachers"), "people/retired")) else emptyList()) + pages.filter { it.s("group") == "about" }.map { Triple(Icons.AutoMirrored.Rounded.Article, it.local("title"), "page/${it.id}") }) }
        item { group(t("ক্লাব ও সংগঠন", "Clubs"), pages.filter { it.s("group") == "club" }.map { Triple(Icons.Rounded.Diversity3, it.local("title"), "page/${it.id}") }) }
        item { group(t("সংবাদ ও ছবি", "News and photos"), listOf(Triple(Icons.Rounded.Newspaper, t("সংবাদ ও অনুষ্ঠান", "News and events"), "news"), Triple(Icons.Rounded.PhotoLibrary, t("ছবির গ্যালারি", "Photo gallery"), "gallery"), Triple(Icons.Rounded.SmartDisplay, t("ভিডিও গ্যালারি", "Video gallery"), "videos"))) }
        item { Heading(t("অন্যান্য", "Other")); Card(pad = 0.dp) {
            Line(Icons.Rounded.Call, t("যোগাযোগ", "Contact"), end = right) { ui.go("contact") }; Line(Icons.Rounded.Tune, t("ভাষা, থিম ও লেখার মাপ", "Language, theme and text size"), end = right) { ui.go("settings") }
            Line(Icons.Rounded.Public, t("কলেজের ওয়েবসাইট", "College website"), end = Icons.AutoMirrored.Rounded.OpenInNew) { context.open(repo.site) }; Line(Icons.Rounded.PrivacyTip, t("গোপনীয়তা নীতি", "Privacy policy"), end = Icons.AutoMirrored.Rounded.OpenInNew) { context.open("${repo.site}/privacy") }
        } }
    }
}
@Composable
fun Choices(ui: Ui) = Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
    Bar(t("ভাষা, থিম ও লেখার মাপ", "Language, theme and text size"), ui.back)
    @Composable fun <T> choice(title: String, list: List<Pair<T, String>>, now: T, pick: (T) -> Unit) { Text(title, style = MaterialTheme.typography.titleMedium); Gap(8.dp); SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) { list.forEachIndexed { i, (v, label) -> SegmentedButton(v == now, { pick(v) }, SegmentedButtonDefaults.itemShape(i, list.size), icon = {}) { Text(label, maxLines = 1, softWrap = false) } } } }
    Column(Modifier.verticalScroll(rememberScrollState()).padding(20.dp), Arrangement.spacedBy(4.dp)) {
        choice(t("ভাষা", "Language"), listOf("bn" to "বাংলা", "en" to "English"), Prefs.lang, Prefs::chooseLang); Gap(18.dp)
        choice(t("থিম", "Theme"), listOf("" to t("ফোনের মতো", "As phone"), "light" to t("দিন", "Light"), "dark" to t("রাত", "Dark")), Prefs.theme, Prefs::chooseTheme); Gap(18.dp)
        choice(t("লেখার মাপ", "Text size"), listOf(.9f to t("ছোট", "Small"), 1f to t("সাধারণ", "Normal"), 1.15f to t("বড়", "Large"), 1.3f to t("আরও বড়", "Larger")), Prefs.scale, Prefs::chooseScale); Gap(18.dp)
        Card { Text(t("নমুনা লেখা", "Sample"), style = MaterialTheme.typography.titleLarge); Text(t("নোটিশ ও রুটিন এই মাপে দেখাবে।", "Notices and the routine will look like this."), style = MaterialTheme.typography.bodyLarge) }
    }
}

// ---------- News ----------
@Composable
fun StoryCard(ui: Ui, n: Doc, modifier: Modifier = Modifier) = Card(modifier, { ui.go("story/${n.id}") }, 0.dp) {
    if (n.s("image").isNotEmpty()) Picture(ui.repo.picture(n.s("image")), Modifier.fillMaxWidth().aspectRatio(16f / 9f))
    Column(Modifier.padding(14.dp, 10.dp)) { Text(n.local("title"), style = MaterialTheme.typography.titleSmall, maxLines = 2, minLines = 2, overflow = TextOverflow.Ellipsis); Text(listOf(tr(n.s("category")), fmtDate(n.s("date"))).filter { it.isNotEmpty() }.joinToString(" · "), color = tones.soft, style = MaterialTheme.typography.bodySmall) }
}
@Composable
fun News(ui: Ui) = Page(ui.repo, t("সংবাদ ও অনুষ্ঠান", "News and events"), ui.back, parts = listOf(ui.repo.rest)) {
    val events = ui.repo.events; val news = ui.repo.list("news")
    if (events.isNotEmpty()) item { Heading(t("আসন্ন অনুষ্ঠান", "Coming up")); Card { events.forEachIndexed { i, e -> if (i > 0) Gap(14.dp); EventRow(e) } } }
    items(news, { it.id }) { StoryCard(ui, it) }
    if (news.isEmpty() && events.isEmpty()) item { Empty(t("এখনো কোনো সংবাদ নেই।", "No news yet.")) }
}
@Composable
fun StoryView(ui: Ui, id: String) {
    val n = ui.repo.find("news", id) ?: return Gone(ui); val context = LocalContext.current
    LaunchedEffect(n.id) { ui.app.countOnce("news", n.id) }
    Page(ui.repo, t("সংবাদ", "News"), ui.back, { IconButton({ context.shareText("${n.local("title")}\n${ui.repo.link("news", n)}") }) { Icon(Icons.Rounded.Share, t("শেয়ার করুন", "Share"), tint = tones.onBand) } }, parts = listOf(ui.repo.rest)) {
        item { Text(n.local("title"), style = MaterialTheme.typography.headlineMedium, color = MaterialTheme.colorScheme.primary); Text(listOf(tr(n.s("category")), fmtDate(n.s("date")), n.s("author")).filter { it.isNotEmpty() }.joinToString(" · "), color = tones.soft) }
        if (n.s("image").isNotEmpty()) item { val url = ui.repo.picture(n.s("image")); Picture(url, Modifier.fillMaxWidth().clip(MaterialTheme.shapes.medium).clickable { ui.photos = listOf(url) to 0 }, null, ContentScale.FillWidth) }
        item { Rich(n.local("body")) }
        val more = n.strings("photoIds").map(ui.repo::photo)
        items(more.indices.chunked(2)) { pair -> Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { pair.forEach { i -> Picture(more[i], Modifier.weight(1f).aspectRatio(4f / 3f).clip(MaterialTheme.shapes.medium).clickable { ui.photos = more to i }, t("ছবি ${num(i + 1)}", "Photo ${i + 1}")) }; if (pair.size == 1) Spacer(Modifier.weight(1f)) } }
        if (isWeb(n.s("video"))) item { Button({ context.open(n.s("video")) }) { Icon(Icons.Rounded.PlayArrow, null); Gap(8.dp); Text(t("ভিডিও দেখুন", "Watch the video")) } }
    }
}

// ---------- People ----------
@Composable
fun People(ui: Ui, kind: String) {
    var search by rememberSaveable { mutableStateOf("") }; val wanted = search.trim().lowercase()
    val all = ui.repo.list("teachers").filter { it.s("kind") == kind }.sortedBy { it.n("order") }
    val rows = all.filter { p -> wanted.isEmpty() || wanted in listOf("name", "nameEn", "designation", "department", "departmentEn").joinToString(" ") { p.s(it) }.lowercase() }
    Page(ui.repo, when (kind) { "staff" -> t("কর্মচারী", "Staff"); "retired" -> t("অবসরপ্রাপ্ত শিক্ষক", "Retired teachers"); else -> t("শিক্ষকমন্ডলী", "Teachers") }, ui.back, parts = listOf(ui.repo.rest), space = 10.dp) {
        if (all.size > 4) item(key = "find") { Search(search, t("নাম বা বিভাগ দিয়ে খুঁজুন", "Search by name or department")) { search = it } }
        items(rows, { it.id }) { p -> Card(onClick = { ui.go("person/${p.id}") }, pad = 12.dp) { Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Portrait(ui.repo.picture(p.s("photo")), p.local("name"), 58.dp)
            Column(Modifier.weight(1f)) { Text(p.local("name"), style = MaterialTheme.typography.titleMedium); Text(listOf(p.local("designation"), p.local("department")).filter { it.isNotBlank() }.joinToString(", "), color = tones.soft) }
        } } }
        if (rows.isEmpty()) item { Empty(if (wanted.isEmpty()) t("এখনো তথ্য যোগ করা হয়নি।", "Nothing added yet.") else t("কাউকে পাওয়া যায়নি।", "Nobody found.")) }
    }
}
@Composable
fun PersonView(ui: Ui, id: String) {
    val p = ui.repo.find("teachers", id) ?: return Gone(ui); val context = LocalContext.current
    Page(ui.repo, t("পরিচিতি", "Profile"), ui.back, parts = listOf(ui.repo.rest)) {
        item { Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) { Portrait(ui.repo.picture(p.s("photo")), p.local("name"), 136.dp); Gap(10.dp); Text(p.local("name"), style = MaterialTheme.typography.headlineMedium, color = MaterialTheme.colorScheme.primary, textAlign = TextAlign.Center); Text(listOf(p.local("designation"), p.local("department")).filter { it.isNotBlank() }.joinToString(", "), color = tones.soft, textAlign = TextAlign.Center) } }
        if (listOf("education", "joined", "phone", "email").any { p.s(it).isNotEmpty() }) item { Card {
            Fact(t("শিক্ষাগত যোগ্যতা", "Education"), p.local("education")); Fact(t("যোগদান", "Joined"), p.s("joined").let { if (it.isEmpty()) "" else fmtDate(it) })
            Fact(t("ফোন", "Phone"), num(p.s("phone"))) { context.open("tel:${dialable(p.s("phone"))}", Intent.ACTION_DIAL) }; Fact(t("ইমেইল", "Email"), p.s("email")) { context.open("mailto:${p.s("email")}", Intent.ACTION_SENDTO) }
        } }
        if (p.local("bio").isNotBlank()) item { Card { Rich(p.local("bio")) } }
        val classes = ui.repo.list("routines").filter { it.s("teacher").isNotEmpty() && it.s("teacher") == p.s("name") }.sortedWith(compareBy({ DAYS.indexOf(it.s("day")) }, { it.s("time") }))
        if (classes.isNotEmpty()) item { Heading(t("ক্লাস", "Classes")); Card { classes.forEach { Fact("${tr(it.s("day"))} ${num(it.s("time"))}", "${tr(it.s("subject"))}, ${tr(it.s("program"))}") } } }
    }
}
@Composable
fun Courses(ui: Ui) = Page(ui.repo, t("কোর্সসমূহ", "Courses"), ui.back, parts = listOf(ui.repo.rest)) {
    items(ui.repo.courses, { it.id }) { c -> Card { Text(c.local("name"), style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.primary); Text(c.local("description")); if (c.n("seats") > 0) Text(t("আসন সংখ্যা: ", "Seats: ") + num(c.n("seats").toInt()), Modifier.padding(top = 6.dp), style = MaterialTheme.typography.titleSmall) } }
    if (ui.repo.settings.b("admissionOpen")) item { Button({ ui.go("admission") }, Modifier.fillMaxWidth()) { Text(t("ভর্তির আবেদন করুন", "Apply for admission")) } }
}
@Composable
fun Files(ui: Ui, kind: String) { val context = LocalContext.current
    Page(ui.repo, when (kind) { "syllabus" -> t("সিলেবাস", "Syllabus"); "exam" -> t("পরীক্ষার রুটিন", "Exam schedule"); "result" -> t("প্রকাশিত ফলাফল", "Published results"); else -> t("ফর্ম ও ফাইল", "Forms and files") }, ui.back, parts = listOf(ui.repo.rest)) {
        val rows = ui.repo.list("files").filter { it.s("kind") == kind && isWeb(it.s("url")) }
        if (kind == "result") item { Card(onClick = { ui.tab("mine") }, pad = 0.dp) { Line(Icons.Rounded.Person, t("আমার ফলাফল", "My results"), t("রোল ও পাসওয়ার্ড দিয়ে দেখুন", "Log in with your roll and password"), Icons.AutoMirrored.Rounded.KeyboardArrowRight) { ui.tab("mine") } } }
        if (rows.isNotEmpty()) item { Card(pad = 0.dp) { rows.forEach { f -> Line(Icons.Rounded.Description, f.local("title"), fmtDate(f.s("date")), Icons.AutoMirrored.Rounded.OpenInNew) { context.open(f.s("url")) } } } }
        else item { Empty(t("এখনো কোনো ফাইল যোগ করা হয়নি।", "No files yet.")) }
    }
}
@Composable
fun PageView(ui: Ui, id: String) { val p = ui.repo.find("pages", id) ?: return Gone(ui); Page(ui.repo, p.local("title"), ui.back, parts = listOf(ui.repo.rest)) { item { Card(pad = 18.dp) { Rich(p.local("body")) } } } }
@Composable
fun Principal(ui: Ui) = Page(ui.repo, t("অধ্যক্ষের বাণী", "From the principal"), ui.back, parts = listOf(ui.repo.rest)) { item { val s = ui.repo.settings
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) { Portrait(ui.repo.picture(s.s("principalPhoto")), s.local("principalName"), 136.dp); Gap(8.dp); Text(s.local("principalName"), style = MaterialTheme.typography.headlineSmall, color = MaterialTheme.colorScheme.primary); Text(t("অধ্যক্ষ", "Principal"), color = tones.soft); Gap(14.dp); Card(pad = 18.dp) { Text(s.local("principalMessage"), style = MaterialTheme.typography.bodyLarge) } }
} }
@Composable
fun Contact(ui: Ui) = Page(ui.repo, t("যোগাযোগ", "Contact"), ui.back, parts = listOf(ui.repo.rest)) { item { val s = ui.repo.settings; val context = LocalContext.current; val out = Icons.AutoMirrored.Rounded.OpenInNew
    Card(pad = 0.dp) {
        val phone = dialable(s.s("phone")); val chat = whatsapp(s.s("whatsapp")); val map = s.s("map").let { if (it.startsWith("https://") && "/embed" !in it) it else "geo:0,0?q=${android.net.Uri.encode("${s.s("name")}, ${s.s("address")}")}" }
        Line(Icons.Rounded.Call, num(s.s("phone")), t("কল করুন", "Call")) { if (phone.isEmpty()) context.note(t("নম্বরটি এখনো দেওয়া হয়নি।", "The number has not been added yet.")) else context.open("tel:$phone", Intent.ACTION_DIAL) }
        if (chat.isNotEmpty()) Line(Icons.AutoMirrored.Rounded.Chat, "WhatsApp", num(s.s("whatsapp")), out) { context.open(chat) }
        if (s.s("email").isNotEmpty()) Line(Icons.Rounded.Email, s.s("email"), t("ইমেইল করুন", "Send an email")) { context.open("mailto:${s.s("email")}", Intent.ACTION_SENDTO) }
        Line(Icons.Rounded.Place, s.local("address"), t("ম্যাপে দেখুন", "Show on map"), out) { context.open(map) }
        if (isWeb(s.s("facebook"))) Line(Icons.Rounded.ThumbUp, "Facebook", end = out) { context.open(s.s("facebook")) }
        if (isWeb(s.s("youtube"))) Line(Icons.Rounded.SmartDisplay, "YouTube", end = out) { context.open(s.s("youtube")) }
    }
} }

// ---------- Photos and videos ----------
@Composable
private fun Cover(url: String, title: String, note: String, play: Boolean = false, onClick: () -> Unit) = Card(onClick = onClick, pad = 0.dp) {
    Box(contentAlignment = Alignment.Center) { Picture(url, Modifier.fillMaxWidth().aspectRatio(16f / 9f)); if (play) Box(Modifier.size(54.dp).background(Color(0xCC061527), CircleShape), Alignment.Center) { Icon(Icons.Rounded.PlayArrow, null, Modifier.size(34.dp), Color.White) } }
    Column(Modifier.padding(14.dp, 10.dp)) { Text(title, style = MaterialTheme.typography.titleSmall); Text(note, color = tones.soft, style = MaterialTheme.typography.bodySmall) }
}
@Composable
fun Gallery(ui: Ui) = Page(ui.repo, t("ছবির গ্যালারি", "Photo gallery"), ui.back, parts = listOf(ui.repo.rest)) {
    val albums = ui.repo.list("albums").filter { it.n("count") > 0 }.sortedByDescending { it.s("date") }; val loose = ui.repo.rest.json?.optBoolean("loosePhotos") == true
    items(albums, { it.id }) { a -> val n = a.n("count").toInt(); Cover(ui.repo.picture(a.s("cover")), a.local("title"), t("${num(n)}টি ছবি", "$n photos") + " · " + fmtDate(a.s("date"))) { ui.go("album/${a.id}") } }
    if (loose) item { Card(pad = 0.dp) { Line(Icons.Rounded.PhotoLibrary, t("অন্যান্য ছবি", "Other photos"), end = Icons.AutoMirrored.Rounded.KeyboardArrowRight) { ui.go("album/other") } } }
    if (albums.isEmpty() && !loose) item { Empty(t("এখনো কোনো ছবি যোগ করা হয়নি।", "No photos yet.")) }
}
@Composable
fun AlbumView(ui: Ui, id: String) {
    val part = remember(id) { ui.repo.album(id) }; val album = ui.repo.find("albums", id); val rows = part.docs("photos").let { if (id == "other") it else it.sortedBy { p -> p.n("order") } }
    val full = rows.map { p -> p.s("photoId").let { if (it.isEmpty()) ui.repo.picture(p.s("image")) else ui.repo.photo(it) } }
    Page(ui.repo, album?.local("title") ?: t("অন্যান্য ছবি", "Other photos"), ui.back, parts = listOf(part), space = 8.dp) {
        items(rows.indices.chunked(2)) { pair -> Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { pair.forEach { i -> Picture(ui.repo.picture(rows[i].s("image")), Modifier.weight(if (pair.size == 1) 1f else if (pair[0] / 2 % 2 == (i % 2)) 1.35f else 1f).height(150.dp).clip(MaterialTheme.shapes.small).clickable { ui.photos = full to i }, rows[i].local("title").ifEmpty { t("ছবি ${num(i + 1)}", "Photo ${i + 1}") }) } } }
        if (rows.isEmpty()) item { Empty(t("এখনো কোনো ছবি যোগ করা হয়নি।", "No photos yet.")) }
    }
}
private val YOUTUBE = Regex("""(?:youtu\.be/|youtube(?:-nocookie)?\.com/(?:watch\?(?:[^#]*&)?v=|shorts/|embed/|live/))([\w-]{11})""")
@Composable
fun Videos(ui: Ui) { val context = LocalContext.current; var pick by rememberSaveable { mutableStateOf("") }
    Page(ui.repo, t("ভিডিও গ্যালারি", "Video gallery"), ui.back, parts = listOf(ui.repo.rest)) {
        val all = ui.repo.list("videos").filter { isWeb(it.s("url")) }.sortedByDescending { it.s("date") }; val albums = ui.repo.list("videoAlbums").filter { a -> all.any { it.s("albumId") == a.id } }
        if (albums.isNotEmpty()) item { Chips(listOf("" to t("সব", "All")) + albums.map { it.id to it.local("title") }, pick) { pick = it } }
        items(all.filter { pick.isEmpty() || it.s("albumId") == pick }, { it.id }) { v -> Cover(ui.repo.picture(v.s("image")).ifEmpty { YOUTUBE.find(v.s("url"))?.let { "https://i.ytimg.com/vi/${it.groupValues[1]}/hqdefault.jpg" }.orEmpty() }, v.local("title"), fmtDate(v.s("date")), true) { context.open(v.s("url")) } }
        if (all.isEmpty()) item { Empty(t("এখনো কোনো ভিডিও যোগ করা হয়নি।", "No videos yet.")) }
    }
}
