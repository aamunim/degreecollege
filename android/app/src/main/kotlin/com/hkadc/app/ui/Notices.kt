package com.hkadc.app.ui

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.pager.*
import androidx.compose.foundation.shape.*
import androidx.compose.foundation.selection.selectable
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

@Composable
fun NoticeRow(ui: Ui, n: Doc) = Card(onClick = { ui.go("notice/${n.id}") }, pad = 12.dp) {
    val fresh = n.isNew && n.id !in Prefs.read
    Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
        DateBox(n.s("date"))
        Column(Modifier.weight(1f)) {
            Text(n.local("title"), style = if (fresh) MaterialTheme.typography.titleSmall else MaterialTheme.typography.bodyMedium, maxLines = 3, overflow = TextOverflow.Ellipsis)
            Row(Modifier.padding(top = 4.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
                Text(tr(n.s("category")), color = tones.soft, style = MaterialTheme.typography.labelMedium)
                if (n.b("urgent")) Tag(t("জরুরি", "Urgent"), tones.bad) else if (fresh) Tag(t("নতুন", "New"), tones.good)
                if (n.id in Prefs.saved) Icon(Icons.Rounded.Bookmark, t("সেভ করা", "Saved"), Modifier.size(16.dp), tones.gold)
            }
        }
    }
}
@Composable
fun Search(value: String, label: String, change: (String) -> Unit) = OutlinedTextField(value, change, Modifier.fillMaxWidth(), singleLine = true, shape = CircleShape, placeholder = { Text(label) }, leadingIcon = { Icon(Icons.Rounded.Search, null) },
    trailingIcon = { if (value.isNotEmpty()) IconButton({ change("") }) { Icon(Icons.Rounded.Close, t("মুছুন", "Clear")) } }, colors = OutlinedTextFieldDefaults.colors(unfocusedContainerColor = MaterialTheme.colorScheme.surfaceContainer, focusedContainerColor = MaterialTheme.colorScheme.surfaceContainer, unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant))

@Composable
fun Notices(ui: Ui) {
    val repo = ui.repo
    var search by rememberSaveable { mutableStateOf("") }; var pick by rememberSaveable { mutableStateOf("") }
    val chips = listOf("" to t("সকল", "All")) + (listOf("সাধারণ") + repo.courses.map { it.s("name") }).filter { c -> repo.notices.any { it.s("category") == c } }.map { it to tr(it) } + listOf("saved" to t("সেভ করা", "Saved"), "old" to t("পুরোনো", "Older"))
    val wanted = en(search).lowercase()
    val rows = remember(repo.notices, pick, wanted, Prefs.saved) { repo.notices.filter { n ->
        when (pick) { "" -> !n.ended; "saved" -> n.id in Prefs.saved; "old" -> n.ended; else -> !n.ended && n.s("category") == pick } && (wanted.isEmpty() || wanted in en("${n.s("title")} ${n.s("titleEn")} ${plain(n.s("body"))}").lowercase())
    }.sortedWith(compareByDescending<Doc> { it.b("pinned") }.thenByDescending { it.s("date") }) }
    Page(repo, t("নোটিশ বোর্ড", "Notice board"), parts = listOf(repo.news)) {
        item(key = "find") { Search(search, t("নোটিশ খুঁজুন", "Search notices")) { search = it }; Gap(6.dp); Chips(chips, pick) { pick = it } }
        items(rows, { it.id }) { NoticeRow(ui, it) }
        if (rows.isEmpty()) item(key = "none") { Empty(if (wanted.isNotEmpty()) t("কোনো নোটিশ মেলেনি।", "No notice matches.") else if (pick == "saved") t("কোনো নোটিশ সেভ করা নেই। নোটিশ খুলে ওপরের চিহ্নটি চাপুন।", "Nothing saved yet. Open a notice and tap the bookmark.") else t("এখানে কোনো নোটিশ নেই।", "No notices here.")) }
    }
}
/** Shown when an item was removed after the phone last saw it. */
@Composable
fun Gone(ui: Ui) = Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) { Bar("", ui.back); if (ui.repo.news.loading || ui.repo.rest.loading) Loading() else Empty(t("এটি আর নেই, অথবা সরিয়ে ফেলা হয়েছে।", "This is no longer available.")) }

@Composable
fun NoticeView(ui: Ui, id: String) {
    val n = ui.repo.find("notices", id) ?: return Gone(ui); val context = LocalContext.current; val title = n.local("title")
    LaunchedEffect(n.id) { if (n.id !in Prefs.read) { Prefs.markRead(n.id); ui.app.countOnce("notices", n.id) } }
    Page(ui.repo, t("নোটিশ", "Notice"), ui.back, {
        val kept = n.id in Prefs.saved
        IconButton({ Prefs.toggleSaved(n.id) }) { Icon(if (kept) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder, if (kept) t("সেভ থেকে সরান", "Remove bookmark") else t("সেভ করুন", "Save"), tint = if (kept) tones.gold else tones.onBand) }
        IconButton({ context.shareText("$title\n${ui.repo.link("notices", n)}") }) { Icon(Icons.Rounded.Share, t("শেয়ার করুন", "Share"), tint = tones.onBand) }
    }, parts = listOf(ui.repo.news)) {
        item {
            Text(title, style = MaterialTheme.typography.headlineMedium, color = MaterialTheme.colorScheme.primary)
            Row(Modifier.padding(top = 6.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) { Text("${fmtDate(n.s("date"))} · ${tr(n.s("category"))}", color = tones.soft); if (n.b("urgent")) Tag(t("জরুরি", "Urgent"), tones.bad) }
            if (n.s("memo").isNotEmpty()) Text(t("স্মারক নং: ", "Reference: ") + num(n.s("memo")), color = tones.soft)
            if (n.strings("signed").isNotEmpty()) Row(Modifier.padding(top = 4.dp), Arrangement.spacedBy(6.dp), Alignment.CenterVertically) { Icon(Icons.Rounded.Verified, null, Modifier.size(19.dp), tones.good); Text(t("অধ্যক্ষ অনুমোদিত", "Approved by the principal"), color = tones.good, style = MaterialTheme.typography.labelLarge) }
            if (n.ended) Text(t("এই নোটিশের মেয়াদ শেষ হয়েছে।", "This notice has expired."), Modifier.padding(top = 4.dp), tones.bad)
        }
        if (n.local("body").isNotBlank()) item { Card(pad = 18.dp) { Rich(n.local("body")) } }
        if (n.s("poster").isNotEmpty()) item { val full = n.s("photoId").let { if (it.isEmpty()) ui.repo.picture(n.s("poster")) else ui.repo.photo(it) }
            Picture(ui.repo.picture(n.s("poster")), Modifier.fillMaxWidth().clip(MaterialTheme.shapes.medium).clickable(onClickLabel = t("বড় করে দেখুন", "Enlarge")) { ui.photos = listOf(full) to 0 }, title, ContentScale.FillWidth) }
        val files = filesOf(n)
        if (n.b("pad", true) || files.isNotEmpty()) item {
            Heading(t("সংযুক্ত ফাইল", "Attachments"))
            Card(pad = 0.dp) {
                if (n.b("pad", true)) Line(Icons.Rounded.Description, t("নোটিশ (কলেজের প্যাডে)", "Notice (on the letterhead)"), if (n.strings("signed").isNotEmpty()) t("PDF, স্বাক্ষরসহ", "PDF, signed") else "PDF", Icons.AutoMirrored.Rounded.KeyboardArrowRight) { ui.paper = Paper(title) { ui.app.papers.letter(n) } }
                files.forEach { f -> val name = f.name.ifEmpty { t("সংযুক্ত ফাইল", "Attachment") }
                    if (f.ids.isEmpty()) Line(Icons.Rounded.Link, name, android.net.Uri.parse(f.url).host.orEmpty().removePrefix("www."), Icons.AutoMirrored.Rounded.OpenInNew) { context.open(f.url) }
                    else Line(if (f.image) Icons.Rounded.Image else Icons.Rounded.Description, name, "${if (f.image) t("ছবি", "Picture") else "PDF"} · ${sizeText(f.size)}", Icons.AutoMirrored.Rounded.KeyboardArrowRight) { ui.paper = Paper(name, f.image) { ui.app.papers.attached(f, title) } } }
            }
        }
    }
}

// ---------- Class routine ----------
fun lessons(repo: Repo, program: String, day: String) = repo.list("routines").filter { it.s("program") == program && it.s("day") == day }.sortedBy { it.s("time") }
private fun minutes(time: String) = time.split(":").let { (it.getOrNull(0)?.toIntOrNull() ?: 0) * 60 + (it.getOrNull(1)?.toIntOrNull() ?: 0) }
/** Only starting times are known: a class lasts until the next one starts, an hour at most. */
fun running(rows: List<Doc>, now: String): String {
    val starts = rows.map { it.s("time") }.distinct().sorted(); val at = starts.indexOfLast { it <= now }
    if (at < 0) return ""
    return if (minutes(now) < minOf(starts.getOrNull(at + 1)?.let(::minutes) ?: 1440, minutes(starts[at]) + 60)) starts[at] else ""
}
@Composable
fun Routine(ui: Ui) {
    val repo = ui.repo; val now by rememberNow(); val programs = repo.programs; val today = Clock.weekday
    val course = Prefs.course.takeIf { it in programs } ?: programs.firstOrNull().orEmpty()
    var day by rememberSaveable { mutableStateOf(if (today in DAYS) today else DAYS[0]) }
    val rows = lessons(repo, course, day); val live = if (day == today) running(rows, now) else ""
    Page(repo, t("ক্লাস রুটিন", "Class routine"), parts = listOf(repo.rest)) {
        if (programs.isEmpty()) { item { Empty(t("রুটিন এখনো প্রকাশ করা হয়নি।", "The routine has not been published yet.")) }; return@Page }
        item(key = "course") {
            Text(t("আপনার কোর্স", "Your course"), color = tones.soft, style = MaterialTheme.typography.labelMedium); Chips(programs.map { it to tr(it) }, course) { Prefs.chooseCourse(it) }
            Gap(8.dp)
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(6.dp)) { DAYS.forEach { d -> val on = d == day
                Column(Modifier.weight(1f).clip(RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp, bottomStart = 10.dp, bottomEnd = 10.dp)).background(if (on) MaterialTheme.colorScheme.primary else tones.tile).selectable(on, role = androidx.compose.ui.semantics.Role.Tab) { day = d }.padding(top = 16.dp, bottom = 9.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(if (english) tr(d).take(3) else d.removeSuffix("বার"), color = if (on) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface, style = MaterialTheme.typography.labelMedium, maxLines = 1, softWrap = false)
                    Box(Modifier.padding(top = 3.dp).size(6.dp).background(if (d == today) tones.gold else Color.Transparent, CircleShape))
                } } }
        }
        items(rows, { it.id }) { r -> val on = r.s("time") == live && live.isNotEmpty()
            Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), Arrangement.spacedBy(14.dp)) {
                Text(num(r.s("time")), Modifier.width(56.dp).padding(top = 15.dp), if (on) tones.good else MaterialTheme.colorScheme.onSurface, style = MaterialTheme.typography.titleMedium, textAlign = TextAlign.End)
                Box(Modifier.width(3.dp).fillMaxHeight().background(if (on) tones.good else MaterialTheme.colorScheme.outlineVariant, CircleShape))
                Card(Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) { Text(tr(r.s("subject")), Modifier.weight(1f), style = MaterialTheme.typography.titleMedium); if (on) Tag(t("এখন চলছে", "Now"), tones.good) }
                    listOf(tr(r.s("teacher")), if (r.s("room").isEmpty()) "" else t("কক্ষ ", "Room ") + tr(r.s("room"))).filter { it.isNotBlank() }.joinToString(" · ").let { if (it.isNotEmpty()) Text(it, color = tones.soft) }
                }
            }
        }
        if (rows.isEmpty()) item { Empty(t("এই দিনে ক্লাস নেই।", "No classes on this day.")) }
    }
}
