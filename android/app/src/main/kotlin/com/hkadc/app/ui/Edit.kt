package com.hkadc.app.ui

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.*
import androidx.compose.foundation.selection.toggleable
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

/** The camera app gets leave to write into our file by name, which newer phones ask for. */
private class Shoot : ActivityResultContracts.TakePicture() { override fun createIntent(context: Context, input: Uri) = super.createIntent(context, input).apply { clipData = ClipData.newRawUri(null, input); addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION) } }
class Pictures(val camera: () -> Unit, val gallery: () -> Unit)
/** A photo from the camera, or up to [many] from the phone. [before] runs ahead of the camera, during which the app may be closed. */
@Composable
fun rememberPictures(ui: Ui, many: Int = 1, before: () -> Unit = {}, got: (List<Uri>) -> Unit): Pictures {
    var shot by rememberSaveable { mutableStateOf("") }; val now by rememberUpdatedState(got)
    val camera = rememberLauncherForActivityResult(Shoot()) { ok -> if (ok && shot.isNotEmpty()) now(listOf(Uri.parse(shot))) }
    val one = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { if (it != null) now(listOf(it)) }
    val several = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(maxOf(2, many))) { if (it.isNotEmpty()) now(it) }
    val only = PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
    return Pictures({ before(); val uri = ui.app.media.shot(); shot = uri.toString(); try { camera.launch(uri) } catch (_: ActivityNotFoundException) { ui.message = t("এই ফোনে ক্যামেরা অ্যাপ পাওয়া যায়নি।", "No camera app was found on this phone.") } }, { before(); if (many > 1) several.launch(only) else one.launch(only) })
}

@Composable
fun Edit(ui: Ui, kind: Kind, id: String) {
    val fresh = id == "new"; val shelf = ui.desk.shelf(kind.col); val scope = rememberCoroutineScope()
    LaunchedEffect(kind, id) { if (!fresh || kind == SLIDES) ui.desk.load(kind.col); if (kind == NOTICES) ui.desk.load("courses"); if (kind == VIDEOS) ui.desk.load("videoAlbums") }
    val old = if (fresh) null else shelf.rows?.find { it.id == id }
    if (!fresh && old == null) return Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) { Bar(kind.title, ui.back); if (shelf.failed) Failed { scope.launch { ui.desk.load(kind.col, true) } } else if (shelf.rows == null) Loading() else Empty(t("এটি আর নেই। হয়তো মুছে ফেলা হয়েছে।", "This is no longer there. It may have been deleted.")) }
    val file = remember { File(ui.app.filesDir, "draft-${kind.col}-${id.filter { it.isLetterOrDigit() }}.json") }
    var round by remember { mutableIntStateOf(0) }; var restored by remember { mutableStateOf(false) }; var brought by remember { mutableStateOf(false) }
    // The document may change underneath while it is being saved; the form keeps to what it was opened with.
    val form = remember(round) { val start = ui.start; ui.start = null; Form(kind, old, start).also { f -> restored = start == null && file.exists() && f.read(file); brought = start != null } }
    val first = remember(form) { if (restored || brought) "" else form.print() }
    val print = form.print(); val changed = print != first
    LaunchedEffect(print) { if (changed) { kotlinx.coroutines.delay(700); withContext(Dispatchers.IO) { runCatching { form.write(file) } } } }
    fun leave() { if (changed) ui.question = Question(t("সংরক্ষণ না করে বের হবেন?", "Leave without saving?"), t("যা লিখেছেন বা যোগ করেছেন তা থাকবে না।", "What you wrote or added will be lost."), t("বের হব", "Leave")) { form.close(file); ui.back() } else { form.close(file); ui.back() } }
    BackHandler(enabled = !ui.busy) { leave() }
    fun save() {
        val wrong = form.wrong(); if (wrong.isNotEmpty()) { ui.message = wrong; return }
        ui.run {
            if (fresh && ui.desk.page.state !in listOf("on", "", "offline")) form.share = false
            val done = ui.desk.save(form) { runCatching { form.write(file) } }; form.close(file)
            if (kind == NOTICES && fresh) File(ui.app.filesDir, "draft-pad.json").delete()
            val d = done.doc; if (ui.desk.page.state == "on" && d.b("fbDue") && kind != ALBUMS || kind == ALBUMS && !d.b("share") && d.strings("fbPosts").isNotEmpty()) ui.post(kind.col, d)
            val later = d.s(if (kind == SLIDES) "from" else "date").let { it > Clock.today && kind != VIDEOS && kind != ALBUMS }
            ui.app.note(if (later) t("সংরক্ষণ হয়েছে। নির্ধারিত দিনে ওয়েবসাইটে দেখাবে।", "Saved. It will appear on its date.") else t("ওয়েবসাইটে প্রকাশ হয়েছে।", "Published on the website."))
            if (done.noMemo) ui.message = t("প্রকাশ হয়েছে, কিন্তু স্মারক নং বসানো যায়নি। এডমিন প্যানেল থেকে বসানো যাবে।", "Published, but without a reference number. It can be added in the admin panel.")
            if (done.unsigned) ui.message = t("লেখা বদলানোয় আগের অনুমোদন উঠে গেছে। প্রধান এডমিন আবার অনুমোদন দিলে স্বাক্ষর বসবে।", "The wording changed, so the approval was withdrawn. The main admin can approve it again.")
            ui.back(); if (kind == ALBUMS && fresh) ui.go("album/${d.id}")
        }
    }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        Bar(if (fresh) t("নতুন ${kind.one}", "New ${kind.one}") else t("${kind.one} সম্পাদনা", "Edit ${kind.one}"), { leave() }, { if (old != null) IconButton({ askRemove(ui, kind, old) { form.close(file); ui.back() } }) { Icon(Icons.Rounded.Delete, t("মুছে ফেলুন", "Delete"), tint = tones.onBand) } })
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(16.dp, 10.dp), Arrangement.spacedBy(14.dp)) {
            if (restored) Surface(color = MaterialTheme.colorScheme.surfaceContainerHigh, shape = MaterialTheme.shapes.medium) { Row(Modifier.padding(14.dp, 4.dp, 4.dp, 4.dp), verticalAlignment = Alignment.CenterVertically) { Text(t("আগের অসমাপ্ত লেখা ফিরিয়ে আনা হয়েছে।", "Your unfinished text is back."), Modifier.weight(1f), style = MaterialTheme.typography.bodySmall); TextButton({ form.close(file); restored = false; round++ }) { Text(t("বাদ দিন", "Discard")) } } }
            var eng by rememberSaveable { mutableStateOf(kind.fields.any { it.bi && form.text(it.key + "En").isNotEmpty() }) }; var more by rememberSaveable { mutableStateOf(false) }
            kind.fields.filter { !it.more }.forEach { FieldBox(ui, form, it, eng, file) }
            Toggle(t("ইংরেজিতেও লিখব", "Also write in English"), t("ওয়েবসাইট ইংরেজিতে দেখলে এই লেখা দেখাবে", "Shown when the website is read in English"), eng) { eng = it }
            if (kind.fields.any { it.more }) { TextButton({ more = !more }) { Icon(if (more) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore, null); Gap(6.dp); Text(t("আরও অপশন", "More options")) }; if (more) kind.fields.filter { it.more }.forEach { FieldBox(ui, form, it, eng, file) } }
            val state = ui.desk.page.state
            if (form.from.isNotEmpty()) Text(t("এটি ফেসবুক পেজ থেকে আনা, তাই পেজে আবার যাবে না।", "This came from the Facebook page, so it is not posted again."), color = tones.soft, style = MaterialTheme.typography.bodySmall)
            else { val can = state == "on" || state == "" || state == "offline"; Toggle(t("ফেসবুক পেজেও দিন", "Also on the Facebook page"), if (!can) t("পেজ যুক্ত হলে চালু হবে", "Works once the page is connected") else if (kind == ALBUMS) t("ছবি যোগ করার পর একসাথে পাঠাবেন", "You send the photos together after adding them") else if (old != null && onPage(old)) t("পোস্টটিও বদলে যাবে। বন্ধ করলে মুছে যাবে।", "The post changes too. Turn off to remove it.") else "", form.share && can, can) { form.share = it } }
        }
        Button({ save() }, Modifier.fillMaxWidth().padding(16.dp, 8.dp, 16.dp, 12.dp).height(52.dp)) { Text(if (!fresh) t("সংরক্ষণ করুন", "Save") else if (kind == ALBUMS) t("অ্যালবাম খুলুন", "Create album") else t("প্রকাশ করুন", "Publish")) }
    }
}

@Composable
private fun FieldBox(ui: Ui, form: Form, f: Field, eng: Boolean, file: File) {
    fun keep() { runCatching { form.write(file) } }
    @Composable fun note() { if (f.hint.isNotEmpty()) Text(f.hint, Modifier.padding(start = 4.dp, top = 2.dp), tones.soft, style = MaterialTheme.typography.bodySmall) }
    val label = f.label + if (f.must || f.type == Type.CHECK) "" else t(" (ঐচ্ছিক)", " (optional)")
    when (f.type) {
        Type.TEXT, Type.URL -> Column { OutlinedTextField(form.text(f.key), { form.texts[f.key] = it }, Modifier.fillMaxWidth(), label = { Text(label) }, singleLine = f.type == Type.URL, keyboardOptions = KeyboardOptions(keyboardType = if (f.type == Type.URL || f.key == "link") KeyboardType.Uri else KeyboardType.Text)); note()
            if (f.bi && eng) { Gap(8.dp); OutlinedTextField(form.text(f.key + "En"), { form.texts[f.key + "En"] = it }, Modifier.fillMaxWidth(), label = { Text(t("${f.bn}, ইংরেজিতে", "${f.eng}, in English")) }) } }
        Type.RICH -> Column { RichBox(label, form.text(f.key)) { form.texts[f.key] = it }; if (eng) { Gap(8.dp); RichBox(t("${f.bn}, ইংরেজিতে", "${f.eng}, in English"), form.text(f.key + "En")) { form.texts[f.key + "En"] = it } } }
        Type.DATE -> Column { DateField(label, form.text(f.key), !f.must) { form.texts[f.key] = it }; note() }
        Type.CHECK -> Toggle(label, f.hint, form.checks[f.key] == true) { form.checks[f.key] = it }
        Type.CHOICE -> Pick(f.label, f.options.map { it.first to t(it.second, it.third) }, form.text(f.key)) { form.texts[f.key] = it }
        Type.CATEGORY -> { val list = (listOf("সাধারণ") + ui.desk.rows("courses").sortedBy { it.n("order") }.map { it.s("name") }).distinct(); LaunchedEffect(Unit) { if (form.text(f.key).isEmpty()) form.texts[f.key] = list.first() }; Pick(f.label, list.map { it to tr(it) }, form.text(f.key)) { form.texts[f.key] = it } }
        Type.VIDEO_ALBUM -> Pick(label, listOf("" to t("কোনো অ্যালবামে নয়", "In no album")) + ui.desk.rows("videoAlbums").map { it.id to it.local("title") }, form.text(f.key)) { form.texts[f.key] = it }
        Type.IMAGE -> { val pick = rememberPictures(ui, 1, ::keep) { uris -> ui.run { val (small, full) = ui.app.media.picture(uris[0], f.side, f.max, f.idKey.isNotEmpty()); form.images[f.key] = small; form.stored.remove(f.key); if (f.idKey.isNotEmpty()) form.images[f.key + "+"] = full } }
            val now = form.images[f.key + "+"].orEmpty().ifEmpty { form.images[f.key].orEmpty() }
            Column { Text(label, style = MaterialTheme.typography.titleSmall); note(); Gap(6.dp)
                if (now.isNotEmpty()) { Picture(now, Modifier.fillMaxWidth().aspectRatio(16f / 9f).clip(MaterialTheme.shapes.medium).clickable { ui.photos = listOf(now) to 0 }, f.label, ContentScale.Fit); Gap(6.dp) }
                Sources(pick) { if (now.isNotEmpty()) TextButton({ form.images[f.key] = ""; form.images[f.key + "+"] = ""; form.stored.remove(f.key) }) { Text(t("বাদ দিন", "Remove"), color = MaterialTheme.colorScheme.error) } } } }
        Type.PHOTOS -> { val pick = rememberPictures(ui, 20, ::keep) { uris -> ui.run { for (u in uris) form.photos += JSONObject().put("full", ui.app.media.large(u)) } }
            Column { Text(label, style = MaterialTheme.typography.titleSmall); Gap(6.dp)
                if (form.photos.isNotEmpty()) { LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) { items(form.photos.toList()) { p -> Box { Stored(ui, p, Modifier.size(96.dp).clip(MaterialTheme.shapes.small)); Cross(Modifier.align(Alignment.TopEnd)) { form.photos.remove(p) } } } }; Gap(6.dp) }
                Sources(pick) {} } }
        Type.FILES -> { fun add(uris: List<Uri>) = ui.run { for (u in uris) form.files += ui.app.media.file(u) }
            val pick = rememberPictures(ui, 10, ::keep) { add(it) }; val pdf = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { if (it.isNotEmpty()) add(it) }
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) { Text(label, style = MaterialTheme.typography.titleSmall)
                form.files.forEachIndexed { i, a -> Card(pad = 10.dp) { val type = a.optString("kind"); fun set(k: String, v: String) { form.files[i] = JSONObject(a.toString()).put(k, v) }
                    Row(verticalAlignment = Alignment.CenterVertically) { val data = a.optString("data"); if (type == "image" && data.isNotEmpty()) Picture(data, Modifier.size(48.dp).clip(MaterialTheme.shapes.small)) else Icon(if (type == "pdf") Icons.Rounded.PictureAsPdf else if (type == "image") Icons.Rounded.Image else Icons.Rounded.Link, null, Modifier.size(32.dp), MaterialTheme.colorScheme.secondary); Gap(10.dp)
                        OutlinedTextField(a.optString("name"), { set("name", it) }, Modifier.weight(1f), label = { Text(t("ফাইলের নাম", "File name")) }, singleLine = true, supportingText = if (type.isEmpty()) null else ({ Text((if (type == "pdf") "PDF" else t("ছবি", "Picture")) + " · " + sizeText(a.optLong("size"))) }))
                        IconButton({ form.files.removeAt(i) }) { Icon(Icons.Rounded.Close, t("ফাইল বাদ দিন", "Remove file")) } }
                    if (type.isEmpty()) OutlinedTextField(a.optString("url"), { set("url", it) }, Modifier.fillMaxWidth(), label = { Text(t("লিংক", "Link")) }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri)) } }
                Sources(pick) {}
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { OutlinedButton({ keep(); try { pdf.launch(arrayOf("application/pdf")) } catch (_: ActivityNotFoundException) { ui.message = t("ফাইল বাছাইয়ের অ্যাপ পাওয়া যায়নি।", "No file picker was found.") } }, Modifier.weight(1f)) { Icon(Icons.Rounded.PictureAsPdf, null); Gap(8.dp); Text(t("PDF ফাইল", "PDF file"), maxLines = 1) }; OutlinedButton({ form.files += JSONObject().put("name", "").put("url", "") }, Modifier.weight(1f)) { Icon(Icons.Rounded.Link, null); Gap(8.dp); Text(t("লিংক", "Link"), maxLines = 1) } } } }
    }
}
/** The two ways to add a picture. */
@Composable
private fun Sources(pick: Pictures, end: @Composable () -> Unit) = Column { Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
    FilledTonalButton(pick.camera, Modifier.weight(1f)) { Icon(Icons.Rounded.PhotoCamera, null); Gap(8.dp); Text(t("ছবি তুলুন", "Take photo"), maxLines = 1) }
    OutlinedButton(pick.gallery, Modifier.weight(1f)) { Icon(Icons.Rounded.PhotoLibrary, null); Gap(8.dp); Text(t("ফোন থেকে", "From phone"), maxLines = 1) }
}; end() }
@Composable
private fun Cross(modifier: Modifier, act: () -> Unit) = IconButton(act, modifier.size(32.dp), colors = IconButtonDefaults.iconButtonColors(Color(0xAA050B14), Color.White)) { Icon(Icons.Rounded.Close, t("ছবি বাদ দিন", "Remove picture"), Modifier.size(18.dp)) }
/** A new picture, or one already in the database. */
@Composable
private fun Stored(ui: Ui, p: JSONObject, modifier: Modifier) { val data by produceState(p.optString("full"), p) { if (value.isEmpty()) try { value = ui.cloud.get("photos", p.getString("id"))?.s("image").orEmpty() } catch (_: IOException) {} }; if (data.isEmpty()) Box(modifier.background(tones.tile)) else Picture(data, modifier) }

/** Text with **bold** and "- " lines, as on the website. */
@Composable
fun RichBox(label: String, text: String, change: (String) -> Unit) {
    var v by remember { mutableStateOf(TextFieldValue(text)) }; if (v.text != text) v = TextFieldValue(text)
    fun set(t: String, a: Int, b: Int = a) { v = TextFieldValue(t, androidx.compose.ui.text.TextRange(a, b)); change(t) }
    Column {
        OutlinedTextField(v, { v = it; change(it.text) }, Modifier.fillMaxWidth(), label = { Text(label) }, minLines = 6)
        Row { TextButton({ val s = v.selection; val t = v.text; set(t.take(s.min) + "**" + t.substring(s.min, s.max) + "**" + t.drop(s.max), s.min + 2, s.max + 2) }) { Icon(Icons.Rounded.FormatBold, null); Gap(4.dp); Text(t("মোটা", "Bold")) }
            TextButton({ val at = v.text.lastIndexOf('\n', v.selection.min - 1) + 1; set(v.text.take(at) + "- " + v.text.drop(at), v.selection.max + 2) }) { Icon(Icons.AutoMirrored.Rounded.FormatListBulleted, null); Gap(4.dp); Text(t("তালিকা", "List")) } }
    }
}
@Composable
fun Toggle(title: String, note: String, on: Boolean, enabled: Boolean = true, change: (Boolean) -> Unit) = Row(Modifier.fillMaxWidth().clip(MaterialTheme.shapes.small).toggleable(on, enabled, androidx.compose.ui.semantics.Role.Switch, onValueChange = change).heightIn(min = 50.dp).padding(4.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
    Column(Modifier.weight(1f)) { Text(title, color = if (enabled) Color.Unspecified else tones.soft); if (note.isNotEmpty()) Text(note, color = tones.soft, style = MaterialTheme.typography.bodySmall) }; Switch(on, null, enabled = enabled)
}
@Composable
private fun Pick(label: String, list: List<Pair<String, String>>, now: String, pick: (String) -> Unit) { var open by remember { mutableStateOf(false) }
    ExposedDropdownMenuBox(open, { open = it }) {
        OutlinedTextField(list.find { it.first == now }?.second ?: now, {}, Modifier.fillMaxWidth().menuAnchor(ExposedDropdownMenuAnchorType.PrimaryNotEditable), readOnly = true, singleLine = true, label = { Text(label) }, trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(open) })
        ExposedDropdownMenu(open, { open = false }) { list.forEach { (k, name) -> DropdownMenuItem({ Text(name) }, { open = false; pick(k) }) } }
    }
}
@Composable
fun DateField(label: String, now: String, clear: Boolean, pick: (String) -> Unit) { var open by remember { mutableStateOf(false) }
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.weight(1f)) { OutlinedTextField(if (now.isEmpty()) "" else fmtDate(now), {}, Modifier.fillMaxWidth(), readOnly = true, singleLine = true, label = { Text(label) }, trailingIcon = { Icon(Icons.Rounded.CalendarMonth, null) }); Box(Modifier.matchParentSize().clickable(onClickLabel = t("তারিখ বাছুন", "Choose a date")) { open = true }) }
        if (clear && now.isNotEmpty()) IconButton({ pick("") }) { Icon(Icons.Rounded.Close, t("তারিখ মুছুন", "Clear date")) }
    }
    if (open) {
        val at = runCatching { LocalDate.parse(now) }.getOrDefault(Clock.now.toLocalDate()).atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli(); val state = rememberDatePickerState(at)
        DatePickerDialog({ open = false }, { TextButton({ state.selectedDateMillis?.let { pick(Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate().toString()) }; open = false }) { Text(t("ঠিক আছে", "OK")) } }, dismissButton = { TextButton({ open = false }) { Text(t("বাতিল", "Cancel")) } }) { DatePicker(state) }
    }
}
