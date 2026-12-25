package com.hkadc.app.ui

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

private val ICONS get() = mapOf("notices" to Icons.Rounded.Campaign, "slides" to Icons.Rounded.ViewCarousel, "albums" to Icons.Rounded.PhotoLibrary, "videos" to Icons.Rounded.PlayCircle, "news" to Icons.Rounded.Newspaper)

@Composable
fun Login(ui: Ui) = Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).verticalScroll(rememberScrollState()), horizontalAlignment = Alignment.CenterHorizontally) {
    var who by rememberSaveable { mutableStateOf("") }; var password by remember { mutableStateOf("") }; var seen by remember { mutableStateOf(false) }; var wrong by remember { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }; val scope = rememberCoroutineScope()
    fun send() {
        if (who.isBlank() || password.isEmpty()) { wrong = t("ইমেইল ও পাসওয়ার্ড দিন।", "Enter your email and password."); return }
        if (busy) return; busy = true; wrong = ""
        scope.launch { try { ui.cloud.login(who, password) } catch (e: IOException) { wrong = explain(e) } finally { busy = false } }
    }
    Column(Modifier.fillMaxWidth().background(tones.band).statusBarsPadding().padding(20.dp, 28.dp, 20.dp, 22.dp), Arrangement.spacedBy(12.dp), Alignment.CenterHorizontally) {
        Box(Modifier.size(84.dp, 98.dp).clip(Doorway).background(Color.White), Alignment.Center) { Image(androidx.compose.ui.res.painterResource(R.drawable.logo), null, Modifier.size(62.dp)) }
        Text(t("হাজী কেরামত আলী ডিগ্রী কলেজ", "Haji Keramat Ali Degree College"), color = tones.onBand, style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center)
        Text(t("এডমিন অ্যাপ", "Admin app"), color = tones.gold, style = MaterialTheme.typography.titleSmall)
    }
    Arcade()
    Column(Modifier.widthIn(max = 480.dp).fillMaxWidth().padding(20.dp), Arrangement.spacedBy(12.dp)) {
        OutlinedTextField(who, { who = it }, Modifier.fillMaxWidth(), label = { Text(t("ইমেইল", "Email")) }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next))
        OutlinedTextField(password, { password = it }, Modifier.fillMaxWidth(), label = { Text(t("পাসওয়ার্ড", "Password")) }, singleLine = true, visualTransformation = if (seen) VisualTransformation.None else PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done), keyboardActions = KeyboardActions { send() },
            trailingIcon = { IconButton({ seen = !seen }) { Icon(if (seen) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility, if (seen) t("পাসওয়ার্ড লুকান", "Hide password") else t("পাসওয়ার্ড দেখুন", "Show password")) } })
        if (wrong.isNotEmpty()) Text(wrong, color = MaterialTheme.colorScheme.error)
        Button({ send() }, Modifier.fillMaxWidth().height(52.dp), !busy) { if (busy) CircularProgressIndicator(Modifier.size(22.dp), strokeWidth = 2.dp) else Text(t("লগইন করুন", "Sign in")) }
        Text(t("ওয়েবসাইটের এডমিন প্যানেলের ইমেইল ও পাসওয়ার্ড এখানেও চলবে।", "Use the same email and password as the website's admin panel."), color = tones.soft, style = MaterialTheme.typography.bodySmall)
        Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween) {
            TextButton({ if (!who.contains("@")) wrong = t("আগে ইমেইল লিখুন।", "Enter your email first.") else scope.launch { try { ui.cloud.forgot(who); ui.message = t("পাসওয়ার্ড বদলানোর লিংক ইমেইলে পাঠানো হয়েছে।", "A link to change the password was sent to your email.") } catch (e: IOException) { wrong = explain(e) } } }) { Text(t("পাসওয়ার্ড ভুলে গেছেন?", "Forgot password?")) }
            TextButton({ Prefs.chooseLang(if (english) "bn" else "en") }) { Text(if (english) "বাংলা" else "English") }
        }
    }
}

@Composable
fun Home(ui: Ui) = Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).verticalScroll(rememberScrollState())) {
    Row(Modifier.fillMaxWidth().background(tones.band).statusBarsPadding().padding(20.dp, 14.dp, 6.dp, 14.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
        Box(Modifier.size(52.dp, 60.dp).clip(Doorway).background(Color.White), Alignment.Center) { Image(androidx.compose.ui.res.painterResource(R.drawable.logo), null, Modifier.size(38.dp)) }
        Column(Modifier.weight(1f)) { Text(t("হাজী কেরামত আলী ডিগ্রী কলেজ", "Haji Keramat Ali Degree College"), color = tones.onBand, style = MaterialTheme.typography.titleLarge, maxLines = 2); Text(ui.cloud.me?.s("name").orEmpty().ifEmpty { t("এডমিন", "Admin") }, color = tones.gold, style = MaterialTheme.typography.bodySmall, maxLines = 1) }
        IconButton({ ui.go("settings") }) { Icon(Icons.Rounded.Settings, t("সেটিংস", "Settings"), tint = tones.onBand) }
    }
    Arcade()
    Column(Modifier.widthIn(max = 640.dp).padding(16.dp, 8.dp, 16.dp, 28.dp), Arrangement.spacedBy(12.dp)) {
        val tiles = listOf(NOTICES, SLIDES, ALBUMS, VIDEOS, NEWS).map { k -> Triple(ICONS[k.col]!!, k.title) { ui.go("list/${k.col}") } } + Triple(Icons.Rounded.Description, t("কলেজ প্যাড", "Letterhead")) { ui.go("pad") }
        tiles.chunked(2).forEach { pair -> Row(Modifier.height(IntrinsicSize.Min), Arrangement.spacedBy(12.dp)) { pair.forEach { (icon, title, act) ->
            Surface(act, Modifier.weight(1f).fillMaxHeight(), shape = MaterialTheme.shapes.large, color = MaterialTheme.colorScheme.surfaceContainer) { Column(Modifier.heightIn(min = 128.dp).padding(16.dp), Arrangement.SpaceBetween) {
                Box(Modifier.size(50.dp, 56.dp).clip(Doorway).background(tones.tile), Alignment.Center) { Icon(icon, null, Modifier.size(28.dp), MaterialTheme.colorScheme.primary) }
                Text(title, Modifier.padding(top = 12.dp), style = MaterialTheme.typography.titleMedium)
            } }
        } } }
        PageCard(ui)
    }
}
/** How things stand with the Facebook page. */
@Composable
private fun PageCard(ui: Ui) { val state = ui.desk.page; val due = ui.desk.due.size
    Card(onClick = { ui.go("facebook") }) { Row(verticalAlignment = Alignment.CenterVertically) {
        Icon(Icons.Rounded.Facebook, null, Modifier.size(30.dp), if (state.state == "on") Color(0xFF1877F2) else tones.soft); Gap(14.dp)
        Column(Modifier.weight(1f)) { Text(t("ফেসবুক পেজ", "Facebook page"), style = MaterialTheme.typography.titleSmall); Text(pageWords(state), color = tones.soft, style = MaterialTheme.typography.bodySmall); if (due > 0) Text(t("${num(due)}টি এখনো পেজে যায়নি", "$due not sent to the page yet"), color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
        Icon(Icons.AutoMirrored.Rounded.KeyboardArrowRight, null, tint = tones.soft)
    } }
}
@Composable
fun pageWords(p: PageState) = when (p.state) { "on" -> t("যুক্ত আছে: ${p.name}", "Connected: ${p.name}"); "" -> t("দেখা হচ্ছে…", "Checking…"); "offline" -> t("এখন যোগাযোগ করা যাচ্ছে না", "Cannot be reached now"); "not-connected" -> t("এখনো যুক্ত হয়নি", "Not connected yet"); "token" -> t("টোকেন আর কাজ করছে না", "The token no longer works"); else -> t("সমস্যা হচ্ছে", "Something is wrong") }

@Composable
fun Choices(ui: Ui) = Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
    Bar(t("সেটিংস", "Settings"), ui.back)
    @Composable fun <T> choice(title: String, list: List<Pair<T, String>>, now: T, pick: (T) -> Unit) { Text(title, style = MaterialTheme.typography.titleMedium); Gap(8.dp); SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) { list.forEachIndexed { i, (v, label) -> SegmentedButton(v == now, { pick(v) }, SegmentedButtonDefaults.itemShape(i, list.size), icon = {}) { Text(label, maxLines = 1, softWrap = false) } } }; Gap(18.dp) }
    Column(Modifier.verticalScroll(rememberScrollState()).padding(20.dp), Arrangement.spacedBy(4.dp)) {
        choice(t("ভাষা", "Language"), listOf("bn" to "বাংলা", "en" to "English"), Prefs.lang, Prefs::chooseLang)
        choice(t("থিম", "Theme"), listOf("" to t("ফোনের মতো", "As phone"), "light" to t("দিন", "Light"), "dark" to t("রাত", "Dark")), Prefs.theme, Prefs::chooseTheme)
        choice(t("লেখার মাপ", "Text size"), listOf(.9f to t("ছোট", "Small"), 1f to t("সাধারণ", "Normal"), 1.15f to t("বড়", "Large"), 1.3f to t("আরও বড়", "Larger")), Prefs.scale, Prefs::chooseScale)
        val context = LocalContext.current
        Card(pad = 0.dp) {
            Line(Icons.Rounded.Language, t("ওয়েবসাইট দেখুন", "Open the website")) { context.open(ui.desk.site) }
            Line(Icons.Rounded.AdminPanelSettings, t("পুরো এডমিন প্যানেল", "The full admin panel"), t("ভর্তি, শিক্ষার্থী ও বাকি সব কাজ", "Admissions, students and everything else")) { context.open("${ui.desk.site}/admin") }
            Line(Icons.AutoMirrored.Rounded.Logout, t("লগআউট", "Sign out"), ui.cloud.me?.s("email").orEmpty()) { ui.question = Question(t("লগআউট করবেন?", "Sign out?"), t("আবার ঢুকতে ইমেইল ও পাসওয়ার্ড লাগবে।", "You will need your email and password again."), t("লগআউট", "Sign out")) { ui.cloud.logout(); ui.desk.forget(); ui.app.filesDir.listFiles()?.filter { it.name.startsWith("draft-") }?.forEach { it.delete() } } }
        }
        Text("${t("সংস্করণ", "Version")} ${BuildConfig.VERSION_NAME}", Modifier.padding(top = 10.dp), tones.soft, style = MaterialTheme.typography.bodySmall)
    }
}

// ---------- The Facebook page ----------
private val HASH = Regex("#(নোটিশ|জরুরি|গ্যালারি|গ্যালারী|সংবাদ|ভিডিও|স্লাইডার)")
/** A post as the start of an item: the first line is the title, the rest the details. */
fun fromPost(p: Doc): JSONObject {
    val lines = HASH.replace(p.s("text"), "").trim().split("\n"); val head = lines.first().trim(); val long = head.length > 120
    val at = runCatching { java.time.OffsetDateTime.parse(p.s("at").replace(Regex("([+-]\\d\\d)(\\d\\d)$"), "$1:$2")).atZoneSameInstant(java.time.ZoneId.of("Asia/Dhaka")).toLocalDate().toString() }.getOrDefault(Clock.today)
    return JSONObject().put("title", if (long) head.take(110).substringBeforeLast(' ') + "…" else head).put("body", (if (long || lines.size == 1) lines else lines.drop(1)).joinToString("\n").trim()).put("date", at).put("urgent", "#জরুরি" in p.s("text")).put("url", p.s("video")).put("fbFrom", p.id)
}
/** Where a post seems to belong. */
fun guess(p: Doc): Kind { val s = p.s("text"); return when { "#নোটিশ" in s || "#জরুরি" in s -> NOTICES; "#গ্যালার" in s -> ALBUMS; "#সংবাদ" in s -> NEWS; "#স্লাইডার" in s -> SLIDES; p.s("video").isNotEmpty() -> VIDEOS; p.strings("pictures").size > 2 -> ALBUMS; else -> NEWS } }

@Composable
fun Facebook(ui: Ui) {
    val desk = ui.desk; val scope = rememberCoroutineScope(); var posts by remember { mutableStateOf<List<Doc>?>(null) }; var failed by remember { mutableStateOf("") }; var choosing by remember { mutableStateOf<Doc?>(null) }; val context = LocalContext.current
    suspend fun look() { failed = ""; desk.askPage(); if (desk.page.state == "on") try { desk.lookForDue(); val known = desk.known(); posts = desk.posts().filter { it.id !in known } } catch (e: IOException) { failed = explain(e) } }
    LaunchedEffect(Unit) { look() }
    fun bring(p: Doc, kind: Kind) = ui.run {
        desk.step = t("পোস্টটি আনা হচ্ছে…", "Fetching the post…"); val j = fromPost(p); val media = ui.app.media
        val shots = p.strings("pictures").ifEmpty { listOf(p.s("cover")).filter { it.isNotEmpty() } }.map { ui.app.fetch(it) }
        val image = kind.fields.find { it.type == Type.IMAGE }; val first = if (image?.key == "mobile") null else image
        if (first != null && shots.isNotEmpty()) { val (small, full) = media.picture(shots[0], first.side, first.max, first.idKey.isNotEmpty()); j.put(first.key, small); if (first.idKey.isNotEmpty()) j.put(first.key + "+", full) }
        if (kind.col == "news") j.put("photoIds", JSONArray(shots.drop(1).map { JSONObject().put("full", media.picture(it, 1600, 300_000, false).first) })).put("video", p.s("video"))
        if (kind.col == "slides") j.put("text", "").put("date", "")
        if (kind.col == "notices") j.put("files", JSONArray(shots.drop(1).map { val url = media.picture(it, 2000, 880_000, false).first; JSONObject().put("name", "").put("url", "").put("kind", "image").put("size", url.length * 3 / 4).put("data", url) }))
        if (kind.col != "albums") { ui.start = j; ui.go("edit/${kind.col}/new") } else {
            if (j.optString("title").isEmpty()) j.put("title", fmtDate(j.getString("date")))
            val album = desk.save(Form(ALBUMS, null, j)).doc; val done = mutableListOf<Doc>()
            try { for (b in shots) { val (small, full) = media.picture(b, 440, 35_000, true); done += desk.addPhoto(album.id, small, full, done.size + 1) } } finally { desk.count(album.id, done) }
            ui.go("album/${album.id}")
        }
    }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        Bar(t("ফেসবুক পেজ", "Facebook page"), ui.back, { IconButton({ posts = null; scope.launch { look() } }) { Icon(Icons.Rounded.Refresh, t("আবার দেখুন", "Refresh"), tint = tones.onBand) } })
        LazyColumn(contentPadding = PaddingValues(16.dp, 10.dp, 16.dp, 28.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            item { Card { Row(verticalAlignment = Alignment.CenterVertically) { Icon(Icons.Rounded.Facebook, null, Modifier.size(32.dp), if (desk.page.state == "on") Color(0xFF1877F2) else tones.soft); Gap(12.dp); Text(pageWords(desk.page), style = MaterialTheme.typography.titleSmall) }
                if (desk.page.state == "not-connected") { Gap(10.dp); Text(t("পেজের টোকেন Vercel-এ বসালে এটি নিজে থেকে চালু হবে। ততদিন নোটিশ, ছবি ও সংবাদ শুধু ওয়েবসাইটে যাবে।", "It starts by itself once the page's token is set in Vercel. Until then everything goes to the website only.")) }
                if (desk.page.state == "token") { Gap(10.dp); Text(t("Meta থেকে নতুন টোকেন নিয়ে Vercel-এ বসান।", "Get a new token from Meta and set it in Vercel.")) } } }
            if (desk.page.state == "on") {
                if (desk.due.isNotEmpty()) { item { Heading(t("পেজে যায়নি", "Not on the page yet")) }
                    items(desk.due, { it.second.id }) { (kind, d) -> Card(pad = 12.dp) { Row(verticalAlignment = Alignment.CenterVertically) { Column(Modifier.weight(1f)) { Text(d.local("title").ifEmpty { kind.one }, style = MaterialTheme.typography.titleSmall, maxLines = 2, overflow = TextOverflow.Ellipsis); Text(kind.title, color = tones.soft, style = MaterialTheme.typography.bodySmall) }; TextButton({ ui.run { ui.post(kind.col, d) } }) { Text(t("পাঠান", "Send")) } } } } }
                item { Heading(t("পেজ থেকে সাইটে আনুন", "Bring from the page")); Text(t("পেজের যেসব পোস্ট এখনো সাইটে নেই। আনার পর দেখে নিয়ে প্রকাশ করবেন।", "Posts not on the website yet. You check each before publishing."), color = tones.soft, style = MaterialTheme.typography.bodySmall) }
                val list = posts
                if (failed.isNotEmpty()) item { Text(failed, color = MaterialTheme.colorScheme.error) } else if (list == null) item { Loading() } else if (list.isEmpty()) item { Empty(t("সব পোস্ট সাইটে আছে।", "Everything is on the website.")) }
                items(list.orEmpty(), { it.id }) { p -> Card(pad = 12.dp) {
                    Row(Modifier.clickable { context.open(p.s("link")) }) { if (p.s("cover").isNotEmpty()) { Picture(p.s("cover"), Modifier.size(76.dp).clip(MaterialTheme.shapes.small)); Gap(12.dp) }; Column { Text(p.s("text").ifEmpty { t("(লেখা নেই)", "(no text)") }, maxLines = 3, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.bodyMedium); Text(fmtDate(p.s("at")), color = tones.soft, style = MaterialTheme.typography.bodySmall) } }
                    Row(Modifier.fillMaxWidth(), Arrangement.End) { TextButton({ choosing = p }) { Text(t("অন্য জায়গায়", "Elsewhere")) }; TextButton({ bring(p, guess(p)) }) { Text(t("${guess(p).title}-এ আনুন", "Add to ${guess(p).title}")) } }
                } }
            }
        }
    }
    choosing?.let { p -> AlertDialog({ choosing = null }, { TextButton({ choosing = null }) { Text(t("বাতিল", "Cancel")) } }, title = { Text(t("কোথায় যাবে?", "Where to?"), style = MaterialTheme.typography.titleLarge) }, text = { Column { KINDS.values.filter { (it != VIDEOS || p.s("video").isNotEmpty()) && (it != SLIDES || p.s("cover").isNotEmpty()) }.forEach { k -> Line(ICONS[k.col]!!, k.title) { choosing = null; bring(p, k) } } } }) }
}

// ---------- A notice on paper, without publishing it ----------
@Composable
fun PadScreen(ui: Ui) {
    val file = File(ui.app.filesDir, "draft-pad.json"); val kept = remember { Doc(runCatching { JSONObject(file.readText()) }.getOrDefault(JSONObject())) }
    var title by rememberSaveable { mutableStateOf(kept.s("title")) }; var body by rememberSaveable { mutableStateOf(kept.s("body")) }; var memo by rememberSaveable { mutableStateOf(kept.s("memo")) }; var date by rememberSaveable { mutableStateOf(Clock.today) }; var urgent by rememberSaveable { mutableStateOf(kept.b("urgent")) }; var head by rememberSaveable { mutableStateOf(kept.s("head").ifEmpty { "বিজ্ঞপ্তি" }) }
    fun now() = JSONObject().put("title", title.trim()).put("body", body.trim()).put("memo", memo.trim()).put("date", date).put("urgent", urgent).put("head", head)
    LaunchedEffect(title, body, memo, urgent, head) { kotlinx.coroutines.delay(400); runCatching { file.writeText(now().toString()) } }
    fun ready() = title.isNotBlank() && body.isNotBlank() || run { ui.message = t("আগে বিষয় ও বিস্তারিত লিখুন।", "Write the subject and the details first."); false }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        Bar(t("কলেজ প্যাড", "Letterhead"), ui.back, { if (title.isNotEmpty() || body.isNotEmpty()) IconButton({ ui.question = Question(t("লেখা মুছে নতুন করে শুরু করবেন?", "Clear and start afresh?"), t("এখানকার লেখা মুছে যাবে।", "What is written here will be gone."), t("মুছুন", "Clear")) { title = ""; body = ""; memo = ""; urgent = false; date = Clock.today } }) { Icon(Icons.Rounded.DeleteSweep, t("মুছুন", "Clear"), tint = tones.onBand) } })
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(16.dp, 10.dp), Arrangement.spacedBy(12.dp)) {
            Text(t("লেখাটি কলেজের প্যাডে PDF হবে। ওয়েবসাইটে কিছু প্রকাশ হবে না।", "Makes a PDF on the college's letterhead. Nothing is published."), color = tones.soft, style = MaterialTheme.typography.bodySmall)
            Chips(listOf("বিজ্ঞপ্তি" to t("বিজ্ঞপ্তি", "Announcement (বিজ্ঞপ্তি)"), "নোটিশ" to t("নোটিশ", "Notice (নোটিশ)")), head) { head = it }
            OutlinedTextField(title, { title = it }, Modifier.fillMaxWidth(), label = { Text(t("বিষয়", "Subject")) })
            RichBox(t("বিস্তারিত", "Details"), body) { body = it }
            DateField(t("তারিখ", "Date"), date, false) { date = it }
            OutlinedTextField(memo, { memo = it }, Modifier.fillMaxWidth(), label = { Text(t("স্মারক নং (ঐচ্ছিক)", "Reference no. (optional)")) }, singleLine = true, trailingIcon = { if (memo.isEmpty()) TextButton({ ui.run { memo = ui.desk.newMemo(date) } }) { Text(t("পরের নম্বর", "Next no.")) } })
            Toggle(t("জরুরি", "Urgent"), "", urgent) { urgent = it }
        }
        Column(Modifier.padding(16.dp, 8.dp, 16.dp, 12.dp), Arrangement.spacedBy(8.dp)) {
            Button({ if (ready()) { val n = Doc(now()); ui.paper = Paper(n.s("title")) { ui.app.papers.letter(n) } } }, Modifier.fillMaxWidth().height(52.dp)) { Icon(Icons.Rounded.PictureAsPdf, null); Gap(10.dp); Text(t("PDF দেখুন ও নামান", "See and download the PDF")) }
            OutlinedButton({ if (ready()) { ui.start = now(); ui.go("edit/notices/new") } }, Modifier.fillMaxWidth().height(48.dp)) { Text(t("নোটিশ হিসেবে প্রকাশ করুন", "Publish as a notice")) }
        }
    }
}
