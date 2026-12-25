package com.hkadc.app.ui

import androidx.compose.foundation.lazy.grid.*
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.*
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.*
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.hkadc.app.*
import com.hkadc.app.R
import com.hkadc.app.data.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.IOException

/** Newest first; slides in the order they are shown. */
fun sorted(kind: Kind, rows: List<Doc>) = if (kind == SLIDES) rows.sortedBy { it.n("order") } else rows.sortedByDescending { it.s("date") }

@Composable
fun Items(ui: Ui, kind: Kind) {
    var find by rememberSaveable { mutableStateOf("") }; val desk = ui.desk
    LaunchedEffect(kind) { if (kind == ALBUMS) desk.load("gallery") }
    Box(Modifier.fillMaxSize()) {
        Page(desk, kind.col, kind.title, ui.back, top = {
            if (desk.rows(kind.col).size > 5 && kind != SLIDES) OutlinedTextField(find, { find = it }, Modifier.fillMaxWidth().padding(16.dp, 4.dp), placeholder = { Text(t("খুঁজুন", "Search")) }, leadingIcon = { Icon(Icons.Rounded.Search, null) }, trailingIcon = { if (find.isNotEmpty()) IconButton({ find = "" }) { Icon(Icons.Rounded.Close, t("মুছুন", "Clear")) } }, singleLine = true, shape = CircleShape)
        }) { rows ->
            val word = find.trim().lowercase(); val list = sorted(kind, rows).filter { word.isEmpty() || word in "${it.s("title")} ${it.s("titleEn")} ${it.s("category")}".lowercase() }
            if (list.isEmpty()) item { Empty(if (word.isEmpty()) t("এখনো কিছু নেই। নিচের বোতাম দিয়ে শুরু করুন।", "Nothing yet. Start with the button below.") else t("কিছু পাওয়া যায়নি।", "Nothing found.")) }
            items(list, { it.id }) { d -> Row(ui, kind, d, list) }
            val loose = desk.rows("gallery").size
            if (kind == ALBUMS && loose > 0 && word.isEmpty()) item { Card(onClick = { ui.go("album/other") }) { Text(t("অন্যান্য ছবি", "Other photos"), style = MaterialTheme.typography.titleSmall); Text(t("${num(loose)}টি ছবি, কোনো অ্যালবামে নেই", "$loose photos in no album"), color = tones.soft, style = MaterialTheme.typography.bodySmall) } }
        }
        ExtendedFloatingActionButton({ ui.start = null; ui.go("edit/${kind.col}/new") }, Modifier.align(Alignment.BottomEnd).padding(16.dp), containerColor = MaterialTheme.colorScheme.primary, contentColor = MaterialTheme.colorScheme.onPrimary) { Icon(Icons.Rounded.Add, null); Gap(8.dp); Text(t("নতুন ${kind.one}", "New ${kind.one}")) }
    }
}

@Composable
private fun Row(ui: Ui, kind: Kind, d: Doc, list: List<Doc>) = Card(onClick = { ui.go(if (kind == ALBUMS) "album/${d.id}" else "edit/${kind.col}/${d.id}") }, pad = 0.dp) {
    var open by remember { mutableStateOf(false) }; val context = LocalContext.current; val image = coverOf(d, kind); val name = d.local("title").ifEmpty { t("(শিরোনাম নেই)", "(no title)") }
    Row(Modifier.padding(start = 12.dp, top = 10.dp, bottom = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        if (image.isNotEmpty()) Picture(image, Modifier.size(if (kind == NOTICES) 54.dp else 84.dp, 60.dp).clip(MaterialTheme.shapes.small)) else if (kind == NOTICES) DateBox(d.s("date")) else Box(Modifier.size(84.dp, 60.dp).clip(MaterialTheme.shapes.small).background(tones.tile))
        Gap(12.dp)
        Column(Modifier.weight(1f), Arrangement.spacedBy(3.dp)) {
            Text(name, style = MaterialTheme.typography.titleSmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
            val facts = listOf(if (kind == SLIDES) "" else fmtDate(d.s("date")), if (kind == ALBUMS) t("${num(d.n("count").toInt())}টি ছবি", "${d.n("count").toInt()} photos") else tr(d.s("category"))).filter { it.isNotEmpty() }
            if (facts.isNotEmpty()) Text(facts.joinToString(" · "), color = tones.soft, style = MaterialTheme.typography.bodySmall, maxLines = 1)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(5.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                val from = d.s(if (kind == SLIDES) "from" else "date"); val dated = kind != VIDEOS && kind != ALBUMS
                if (kind == SLIDES && !d.b("on", true)) Tag(t("বন্ধ", "Off"), tones.soft) else if (dated && from > Clock.today) Tag(t("${fmtDate(from)} থেকে", "From ${fmtDate(from)}"), MaterialTheme.colorScheme.secondary) else if (dated && d.ended) Tag(t("মেয়াদ শেষ", "Ended"), tones.soft)
                if (d.b("urgent")) Tag(t("জরুরি", "Urgent"), tones.bad); if (d.b("pinned")) Tag(t("সবার উপরে", "On top"), tones.good); if (d.b("featured")) Tag(t("প্রধান", "Main"), tones.good); if (d.strings("signed").isNotEmpty()) Tag(t("অনুমোদিত", "Approved"), tones.good)
                if (d.b("fbDue") && ui.desk.page.state == "on") Tag(t("ফেসবুকে যায়নি", "Not on Facebook"), tones.bad) else if (onPage(d)) Tag(t("ফেসবুকে আছে", "On Facebook"), Color(0xFF1877F2))
            }
        }
        Box { IconButton({ open = true }) { Icon(Icons.Rounded.MoreVert, t("আরও: $name", "More: $name")) }
            DropdownMenu(open, { open = false }) {
                @Composable fun choice(icon: ImageVector, text: String, act: () -> Unit) = DropdownMenuItem({ Text(text) }, { open = false; act() }, leadingIcon = { Icon(icon, null) })
                choice(Icons.Rounded.Edit, t("সম্পাদনা", "Edit")) { ui.start = null; ui.go("edit/${kind.col}/${d.id}") }
                if (kind == NOTICES && d.s("body").isNotBlank()) choice(Icons.Rounded.PictureAsPdf, t("প্যাডে PDF", "Letterhead PDF")) { ui.paper = Paper(d.s("title")) { ui.app.papers.letter(d) } }
                if (kind == SLIDES) {
                    choice(if (d.b("on", true)) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility, if (d.b("on", true)) t("বন্ধ করুন", "Turn off") else t("চালু করুন", "Turn on")) { ui.run { ui.desk.turn(kind, d, !d.b("on", true)) } }
                    if (list.first() != d) choice(Icons.Rounded.ArrowUpward, t("আগে নিন", "Move up")) { ui.run { ui.desk.move(d, -1) } }
                    if (list.last() != d) choice(Icons.Rounded.ArrowDownward, t("পরে নিন", "Move down")) { ui.run { ui.desk.move(d, 1) } }
                }
                if (ui.desk.page.state == "on" && d.b("share") && d.b("fbDue")) choice(Icons.Rounded.Facebook, t("ফেসবুকে পাঠান", "Send to Facebook")) { ui.run { ui.post(kind.col, d) } }
                choice(Icons.Rounded.Language, t("ওয়েবসাইটে দেখুন", "See on the website")) { context.open(ui.desk.site + when (kind) { NOTICES, NEWS -> "/${kind.col}/${d.key}"; ALBUMS -> "/gallery/${d.id}"; VIDEOS -> "/videos"; else -> "" }) }
                choice(Icons.Rounded.Delete, t("মুছে ফেলুন", "Delete")) { askRemove(ui, kind, d) {} }
            }
        }
    }
}
fun askRemove(ui: Ui, kind: Kind, d: Doc, then: () -> Unit) {
    val mine = onPage(d) && d.json.optJSONObject("fb")?.optBoolean("from") != true
    ui.question = Question(t("${kind.one} মুছে ফেলবেন?", "Delete this ${kind.one}?"), "“${d.local("title").ifEmpty { kind.one }}” " + (if (kind == ALBUMS) t("ও এর সব ছবি ওয়েবসাইট থেকে মুছে যাবে।", "and all its photos will be gone from the website.") else t("ওয়েবসাইট থেকে মুছে যাবে।", "will be gone from the website.")) + (if (mine) t(" ফেসবুকের পোস্টও মুছবে।", " Its Facebook post is deleted too.") else "") + t(" আর ফেরত আনা যাবে না।", " This cannot be undone."), t("মুছে ফেলুন", "Delete")) {
        ui.run { val clean = ui.desk.remove(kind, d); then(); if (clean) ui.app.note(t("মুছে গেছে।", "Deleted.")) else ui.message = t("ওয়েবসাইট থেকে মুছেছে, কিন্তু ফেসবুকের পোস্টটি রয়ে গেছে। সেটি পেজে গিয়ে মুছুন।", "Gone from the website, but the Facebook post is still there. Delete it on the page.") }
    }
}

// ---------- The photos of an album ----------
@Composable
fun Album(ui: Ui, id: String) {
    val desk = ui.desk; val album = desk.rows("albums").find { it.id == id }; val other = id == "other"; val scope = rememberCoroutineScope()
    var list by remember { mutableStateOf<List<Doc>?>(null) }; var failed by remember { mutableStateOf(false) }; var picked by remember { mutableStateOf(emptySet<String>()) }; var naming by remember { mutableStateOf<Doc?>(null) }
    suspend fun look() { failed = false; desk.load("albums"); try { list = desk.photosOf(id) } catch (_: IOException) { failed = true } }
    LaunchedEffect(id) { look() }
    val picker = rememberPictures(ui, 50) { uris -> ui.run {
        var now = list ?: desk.photosOf(id); var order = now.maxOfOrNull { it.n("order").toInt() } ?: 0; var bad = 0; var done = 0
        try { for ((i, u) in uris.withIndex()) { desk.step = t("ছবি পাঠানো হচ্ছে… ${num(i + 1)}/${num(uris.size)}", "Sending photos… ${i + 1}/${uris.size}")
            val (small, full) = try { ui.app.media.picture(u, 440, 35_000, true) } catch (_: Refused) { bad++; continue }
            now = now + desk.addPhoto(id, small, full, ++order); list = now; done++ } }
        finally { if (done > 0) { desk.count(id, now, album?.b("share") == true); desk.added(album, done) } }
        if (bad > 0) ui.message = t("${num(bad)}টি ফাইল ছবি নয় বা নষ্ট, সেগুলো বাদ গেছে।", "$bad files were not usable pictures and were left out.")
    } }
    if (picked.isNotEmpty()) androidx.activity.compose.BackHandler { picked = emptySet() }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        if (picked.isEmpty()) Bar(if (other) t("অন্যান্য ছবি", "Other photos") else album?.local("title").orEmpty(), ui.back, { if (album != null) { IconButton({ ui.start = null; ui.go("edit/albums/$id") }) { Icon(Icons.Rounded.Edit, t("অ্যালবাম সম্পাদনা", "Edit album"), tint = tones.onBand) }; IconButton({ askRemove(ui, ALBUMS, album) { ui.back() } }) { Icon(Icons.Rounded.Delete, t("অ্যালবাম মুছুন", "Delete album"), tint = tones.onBand) } } })
        else Bar(t("${num(picked.size)}টি বাছাই", "${picked.size} chosen"), { picked = emptySet() }, {
            val one = list?.singleOrNull { it.id in picked }
            if (one != null) { IconButton({ naming = one }) { Icon(Icons.Rounded.Title, t("ছবির নাম দিন", "Name the photo"), tint = tones.onBand) }; if (album != null) IconButton({ ui.run { list = desk.cover(album, list!!, one); picked = emptySet() } }) { Icon(Icons.Rounded.Star, t("প্রচ্ছদ করুন", "Make it the cover"), tint = tones.onBand) } }
            IconButton({ val gone = list!!.filter { it.id in picked }; ui.question = Question(t("${num(gone.size)}টি ছবি মুছবেন?", "Delete ${gone.size} photos?"), t("ওয়েবসাইট থেকে মুছে যাবে, আর ফেরত আনা যাবে না।", "They will be gone from the website for good.") + (if (gone.any { it.s("fb").length > 1 }) t(" ফেসবুক থেকেও মুছবে।", " And from Facebook.") else ""), t("মুছে ফেলুন", "Delete")) { ui.run { desk.step = t("মোছা হচ্ছে…", "Deleting…"); val (left, clean) = desk.dropPhotos(album, list!!, gone); list = left; picked = emptySet(); if (!clean) ui.message = t("ওয়েবসাইট থেকে মুছেছে, কিন্তু ফেসবুকে রয়ে গেছে।", "Gone from the website, but still on Facebook.") } } }) { Icon(Icons.Rounded.Delete, t("মুছে ফেলুন", "Delete"), tint = tones.onBand) }
        })
        if (!other) Row(Modifier.padding(16.dp, 8.dp), Arrangement.spacedBy(10.dp)) { Button(picker.camera, Modifier.weight(1f).height(50.dp)) { Icon(Icons.Rounded.PhotoCamera, null); Gap(8.dp); Text(t("ছবি তুলুন", "Take photo")) }; OutlinedButton(picker.gallery, Modifier.weight(1f).height(50.dp)) { Icon(Icons.Rounded.PhotoLibrary, null); Gap(8.dp); Text(t("ফোন থেকে", "From phone")) } }
        val waiting = list.orEmpty().count { it.s("fb").isEmpty() }
        if (album != null && album.b("share") && desk.page.state == "on" && waiting > 0) Surface(Modifier.fillMaxWidth().padding(16.dp, 4.dp), MaterialTheme.shapes.medium, MaterialTheme.colorScheme.surfaceContainerHigh) { Row(Modifier.padding(14.dp, 4.dp, 6.dp, 4.dp), verticalAlignment = Alignment.CenterVertically) { Text(t("${num(waiting)}টি ছবি ফেসবুকে যায়নি", "$waiting photos not on Facebook"), Modifier.weight(1f)); TextButton({ ui.run { ui.post("albums", album); list = desk.photosOf(id) } }) { Text(t("ফেসবুকে দিন", "Send")) } } }
        val shown = list
        if (failed) Failed { scope.launch { look() } } else if (shown == null) Loading() else if (shown.isEmpty()) Empty(t("এখনো কোনো ছবি নেই।", "No photos yet."))
        else {
            if (picked.isEmpty()) Text(t("ছবিতে চেপে ধরলে বাছাই হবে", "Press and hold a photo to choose it"), Modifier.padding(16.dp, 4.dp), tones.soft, style = MaterialTheme.typography.bodySmall)
            LazyVerticalGrid(GridCells.Adaptive(104.dp), contentPadding = PaddingValues(16.dp, 4.dp, 16.dp, 28.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) { items(shown, { it.id }) { p ->
                val on = p.id in picked; fun toggle() { picked = if (on) picked - p.id else picked + p.id }
                Box(Modifier.aspectRatio(1f).clip(MaterialTheme.shapes.small).combinedClickable(onLongClickLabel = t("বাছাই করুন", "Choose"), onLongClick = { toggle() }) { if (picked.isNotEmpty()) toggle() else scope.launch { val full = try { ui.cloud.get("photos", p.s("photoId").ifEmpty { "-" })?.s("image") } catch (_: IOException) { null }; ui.photos = listOf(full.orEmpty().ifEmpty { p.s("image") }) to 0 } }) {
                    Picture(p.s("image"), Modifier.fillMaxSize(), p.local("title").ifEmpty { t("ছবি", "Photo") })
                    if (on) Box(Modifier.fillMaxSize().background(Color(0x880F2F57)), Alignment.Center) { Icon(Icons.Rounded.CheckCircle, t("বাছাই করা", "Chosen"), Modifier.size(34.dp), Color.White) }
                    else if (p == shown.first() && !other) Text(t("প্রচ্ছদ", "Cover"), Modifier.align(Alignment.BottomStart).background(Color(0xCC0F2F57)).padding(8.dp, 1.dp), Color.White, style = MaterialTheme.typography.labelSmall)
                }
            } }
        }
    }
    naming?.let { p -> var bn by remember(p) { mutableStateOf(p.s("title")) }; var en by remember(p) { mutableStateOf(p.s("titleEn")) }
        AlertDialog({ naming = null }, { TextButton({ naming = null; ui.run { val now = desk.caption(p, bn, en); list = list!!.map { if (it.id == p.id) now else it }; picked = emptySet() } }) { Text(t("সংরক্ষণ", "Save")) } }, dismissButton = { TextButton({ naming = null }) { Text(t("বাতিল", "Cancel")) } }, title = { Text(t("ছবির নাম", "Photo name"), style = MaterialTheme.typography.titleLarge) }, text = { Column(verticalArrangement = Arrangement.spacedBy(10.dp)) { OutlinedTextField(bn, { bn = it }, label = { Text(t("বাংলায়", "In Bangla")) }); OutlinedTextField(en, { en = it }, label = { Text(t("ইংরেজিতে", "In English")) }) } }) }
}
