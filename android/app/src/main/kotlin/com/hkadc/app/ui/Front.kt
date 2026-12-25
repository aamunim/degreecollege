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
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.foundation.selection.*
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.Dp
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

/** Dark icons in the phone's top line, for screens that are light up there. */
@Composable
private fun LightTop(on: Boolean) { val window = androidx.activity.compose.LocalActivity.current?.window ?: return; val view = androidx.compose.ui.platform.LocalView.current
    // Not sooner: the theme sets the same line when it starts or changes, and that must come first.
    LaunchedEffect(on, lightNow) { androidx.core.view.WindowCompat.getInsetsController(window, view).isAppearanceLightStatusBars = on }
    DisposableEffect(Unit) { onDispose { androidx.core.view.WindowCompat.getInsetsController(window, view).isAppearanceLightStatusBars = false } }
}
private val lightNow @Composable get() = MaterialTheme.colorScheme.background.luminance() > .5f

// ---------- The college ----------
/** From dusk to dawn, and always in the dark theme, the lamps are lit. */
private val night @Composable get() = Clock.now.hour !in 6..17 || !lightNow
/** The building with its pond; the sky fills whatever is above it. */
@Composable
private fun Campus(modifier: Modifier, flag: Boolean = true) { val dark = night
    Box(modifier.clipToBounds().background(if (dark) Brush.verticalGradient(0f to Color(0xFF0A1E3B), .55f to Color(0xFF1D4675), .85f to Color(0xFFD98B4A)) else Brush.verticalGradient(0f to Color(0xFF7DB7E4), .55f to Color(0xFFBFE0F2), .85f to Color(0xFFFBE6C0)))) {
        @Composable fun layer(id: Int) = Image(painterResource(id), null, Modifier.fillMaxSize(), Alignment.BottomCenter, ContentScale.FillWidth)
        layer(if (dark) R.drawable.campus_night else R.drawable.campus_day); if (flag) layer(R.drawable.campus_flag)
    }
}
@Composable
private fun Mark(size: Dp) = Image(painterResource(R.drawable.logo), null, Modifier.size(size))
@Composable
private fun Door(width: Dp, color: Color = Color.White) = Box(Modifier.size(width, width * 1.14f).clip(Doorway).background(color), Alignment.Center) { Mark(width * .64f) }
private val college get() = t("হাজী কেরামত আলী\nডিগ্রী কলেজ", "Haji Keramat Ali Degree College")
@Composable
private fun height(share: Float, most: Int) = (LocalConfiguration.current.screenHeightDp * share).coerceIn(130f, most.toFloat()).dp

// ---------- Signing in ----------
@Composable
fun Login(ui: Ui) {
    // While typing, the picture makes room for both fields.
    val typing = WindowInsets.ime.getBottom(androidx.compose.ui.platform.LocalDensity.current) > 0
    @Composable fun scene(share: Float, most: Int) = androidx.compose.animation.core.animateDpAsState(if (typing) 128.dp else height(share, most), label = "").value
    Column(Modifier.fillMaxSize().background(if (Prefs.design == "3") MaterialTheme.colorScheme.background else MaterialTheme.colorScheme.surfaceContainer).verticalScroll(rememberScrollState()), horizontalAlignment = Alignment.CenterHorizontally) { when (Prefs.design) {
        "2" -> {
            Column(Modifier.fillMaxWidth().background(tones.band).statusBarsPadding().padding(26.dp, if (typing) 8.dp else 44.dp, 26.dp, if (typing) 14.dp else 40.dp)) {
                if (!typing) { Door(72.dp); Gap(20.dp) }; Text(college, color = tones.onBand, fontFamily = Tiro, fontSize = 33.sp, lineHeight = 48.sp); Text(t("এডমিন অ্যাপ", "Admin app"), color = tones.gold, style = MaterialTheme.typography.titleSmall)
            }
            Arcade(); Entry(ui, Modifier.padding(24.dp, 20.dp), true)
        }
        "3" -> { LightTop(!night)
            Campus(Modifier.fillMaxWidth().height(scene(.42f, 350)))
            Surface(Modifier.padding(16.dp, 0.dp, 16.dp, 24.dp).offset(y = (-26).dp).widthIn(max = 480.dp), RoundedCornerShape(26.dp), MaterialTheme.colorScheme.surfaceContainer) { Column(Modifier.padding(20.dp, 22.dp, 20.dp, 12.dp)) {
                Row(Modifier.padding(bottom = 18.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) { Mark(52.dp); Text(college, color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.headlineSmall) }
                Entry(ui, Modifier, false)
            } }
        }
        else -> { LightTop(!night)
            Box(Modifier.fillMaxWidth()) { val h = scene(.4f, 320); Campus(Modifier.fillMaxWidth().height(h))
                Column(Modifier.fillMaxWidth().padding(top = h - 30.dp).clip(RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)).background(MaterialTheme.colorScheme.surfaceContainer).padding(24.dp, 66.dp, 24.dp, 14.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(college, color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.headlineMedium, textAlign = TextAlign.Center, modifier = Modifier.widthIn(max = 320.dp)); Text(t("এডমিন অ্যাপ", "Admin app"), color = if (lightNow) Color(0xFF8F5F05) else tones.gold, style = MaterialTheme.typography.titleSmall); Gap(16.dp)
                    Entry(ui, Modifier, false)
                }
                Box(Modifier.padding(top = h - 78.dp).align(Alignment.TopCenter)) { Door(90.dp) }
            }
        }
    } }
}
/** The email, the password and the button: the same in every design. */
@Composable
private fun Entry(ui: Ui, modifier: Modifier, gold: Boolean) {
    var who by rememberSaveable { mutableStateOf("") }; var password by remember { mutableStateOf("") }; var seen by remember { mutableStateOf(false) }; var wrong by remember { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }; val scope = rememberCoroutineScope()
    fun send() {
        if (who.isBlank() || password.isEmpty()) { wrong = t("ইমেইল ও পাসওয়ার্ড দিন।", "Enter your email and password."); return }
        if (busy) return; busy = true; wrong = ""
        scope.launch { try { ui.cloud.login(who, password) } catch (e: IOException) { wrong = explain(e) } finally { busy = false } }
    }
    val tile = MaterialTheme.colorScheme.surfaceContainerHigh
    val look = TextFieldDefaults.colors(focusedContainerColor = tile, unfocusedContainerColor = tile, unfocusedIndicatorColor = Color.Transparent, focusedIndicatorColor = Color.Transparent); val shape = RoundedCornerShape(14.dp)
    Column(modifier.widthIn(max = 480.dp).fillMaxWidth(), Arrangement.spacedBy(11.dp)) {
        TextField(who, { who = it }, Modifier.fillMaxWidth(), label = { Text(t("ইমেইল", "Email")) }, leadingIcon = { Icon(Icons.Rounded.MailOutline, null) }, singleLine = true, shape = shape, colors = look, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next))
        TextField(password, { password = it }, Modifier.fillMaxWidth(), label = { Text(t("পাসওয়ার্ড", "Password")) }, leadingIcon = { Icon(Icons.Rounded.LockOpen, null) }, singleLine = true, shape = shape, colors = look, visualTransformation = if (seen) VisualTransformation.None else PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done), keyboardActions = KeyboardActions { send() },
            trailingIcon = { IconButton({ seen = !seen }) { Icon(if (seen) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility, if (seen) t("পাসওয়ার্ড লুকান", "Hide password") else t("পাসওয়ার্ড দেখুন", "Show password")) } })
        if (wrong.isNotEmpty()) Text(wrong, color = MaterialTheme.colorScheme.error)
        Button({ send() }, Modifier.fillMaxWidth().height(54.dp), !busy, shape, if (gold) ButtonDefaults.buttonColors(tones.gold, Color(0xFF14263D)) else ButtonDefaults.buttonColors()) { if (busy) CircularProgressIndicator(Modifier.size(22.dp), strokeWidth = 2.dp) else { Text(t("লগইন করুন", "Sign in")); Gap(8.dp); Icon(Icons.AutoMirrored.Rounded.ArrowForward, null, Modifier.size(20.dp)) } }
        Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween) {
            TextButton({ if (!who.contains("@")) wrong = t("আগে ইমেইল লিখুন।", "Enter your email first.") else scope.launch { try { ui.cloud.forgot(who); ui.message = t("পাসওয়ার্ড বদলানোর লিংক ইমেইলে পাঠানো হয়েছে।", "A link to change the password was sent to your email.") } catch (e: IOException) { wrong = explain(e) } } }, contentPadding = PaddingValues(4.dp)) { Text(t("পাসওয়ার্ড ভুলে গেছেন?", "Forgot password?"), color = MaterialTheme.colorScheme.secondary) }
            TextButton({ Prefs.chooseLang(if (english) "bn" else "en") }) { Icon(Icons.Rounded.Translate, null, Modifier.size(18.dp), MaterialTheme.colorScheme.secondary); Gap(6.dp); Text(if (english) "বাংলা" else "English", color = MaterialTheme.colorScheme.secondary) }
        }
    }
}

// ---------- The first screen ----------
private class Job(val title: String, val note: String, val icon: ImageVector, val color: Color, val act: () -> Unit)
private fun jobs(ui: Ui): List<Job> { val n = ui.desk.counts
    fun many(col: String) = n[col]?.let { if (col == "albums") t("${num(it)}টি অ্যালবাম", if (it == 1) "1 album" else "$it albums") else t("${num(it)}টি", "$it") }.orEmpty()
    val colors = listOf(0xFFB84C26, 0xFF1F6FB5, 0xFF16795A, 0xFFA5304F, 0xFF7A4FA0).map { Color(it) }
    return listOf(NOTICES, SLIDES, ALBUMS, VIDEOS, NEWS).mapIndexed { i, k -> Job(k.title, many(k.col), ICONS[k.col]!!, colors[i]) { ui.go("list/${k.col}") } } + Job(t("কলেজ প্যাড", "Letterhead"), t("PDF বানান", "Make a PDF"), Icons.Rounded.Description, Color(0xFF8A5E0A)) { ui.go("pad") }
}
private fun hello(): String { return when (Clock.now.hour) { in 5..11 -> t("শুভ সকাল", "Good morning"); in 12..15 -> t("শুভ দুপুর", "Good afternoon"); in 16..17 -> t("শুভ বিকেল", "Good afternoon"); in 18..20 -> t("শুভ সন্ধ্যা", "Good evening"); else -> t("স্বাগতম", "Welcome") } }
private fun greeting(ui: Ui) = ui.cloud.me?.s("name").orEmpty().let { if (it.isEmpty()) hello() else "${hello()}, $it" }
private fun day() = "${tr(Clock.weekday)}, ${fmtDate(Clock.today)}"

@Composable
fun Home(ui: Ui) {
    LaunchedEffect(Unit) { ui.desk.glance() }
    val snap = rememberSnap(ui); val jobs = jobs(ui)
    when (Prefs.design) { "2" -> Plain(ui, jobs, snap); "3" -> Bright(ui, jobs, snap); else -> Evening(ui, jobs, snap) }
}
@Composable
private fun News(ui: Ui) { UpdateCard(ui); PageCard(ui) }
@Composable
private fun UpdateCard(ui: Ui) { val u = ui.desk.update ?: return; val context = LocalContext.current
    Surface({ context.open(u.s("url")) }, Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.medium, color = MaterialTheme.colorScheme.primaryContainer) { Row(Modifier.padding(16.dp, 12.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) { Icon(Icons.Rounded.SystemUpdate, null); Column(Modifier.weight(1f)) { Text(t("নতুন সংস্করণ ${num(u.s("name"))} এসেছে", "Version ${u.s("name")} is here"), style = MaterialTheme.typography.titleSmall); Text(u.local("notes").ifEmpty { t("চাপ দিয়ে নামিয়ে ইনস্টল করুন", "Tap to download and install") }, style = MaterialTheme.typography.bodySmall) }; Icon(Icons.Rounded.Download, null) } }
}
/** Rows of two that stay as tall as each other, whatever the text size. */
@Composable
private fun Pairs(list: List<Job>, tile: @Composable (Job, Modifier) -> Unit) = Column(verticalArrangement = Arrangement.spacedBy(11.dp)) { list.chunked(2).forEach { pair -> Row(Modifier.height(IntrinsicSize.Min), Arrangement.spacedBy(11.dp)) { pair.forEach { tile(it, Modifier.weight(1f).fillMaxHeight()) } } } }

/** Design 1: the college at the top, the camera first. */
@Composable
private fun Evening(ui: Ui, jobs: List<Job>, snap: () -> Unit) = Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).verticalScroll(rememberScrollState())) {
    Box { val h = height(.39f, 296)
        Campus(Modifier.fillMaxWidth().height(h), false); Box(Modifier.fillMaxWidth().height(h).background(Brush.verticalGradient(0f to Color(0xE60A1E3B), .3f to Color(0x990A1E3B), .55f to Color(0x000A1E3B))))
        Row(Modifier.fillMaxWidth().statusBarsPadding().padding(20.dp, 6.dp, 12.dp, 0.dp)) {
            Column(Modifier.weight(1f)) { Text(day(), color = Color(0xFFDBE8F3), style = MaterialTheme.typography.bodySmall); Text(greeting(ui), color = Color.White, style = MaterialTheme.typography.headlineSmall, maxLines = 2, overflow = TextOverflow.Ellipsis) }
            IconButton({ ui.go("settings") }, colors = IconButtonDefaults.iconButtonColors(Color(0x33FFFFFF), Color.White)) { Icon(Icons.Rounded.Settings, t("সেটিংস", "Settings")) }
        }
        Column(Modifier.padding(16.dp, h - 40.dp, 16.dp, 28.dp).widthIn(max = 640.dp), Arrangement.spacedBy(11.dp)) {
            Surface(snap, Modifier.fillMaxWidth(), shape = RoundedCornerShape(18.dp), color = Color(0xFFF7B637), contentColor = Color(0xFF0F2F57)) { Row(Modifier.heightIn(min = 72.dp).padding(16.dp, 10.dp), Arrangement.spacedBy(15.dp), Alignment.CenterVertically) { Icon(Icons.Rounded.PhotoCamera, null, Modifier.size(30.dp)); Column(Modifier.weight(1f)) { Text(t("ছবি তুলে প্রকাশ করুন", "Take a photo and publish"), style = MaterialTheme.typography.titleMedium); Text(t("নোটিশ, গ্যালারি বা স্লাইডারে", "As a notice, in the gallery or slider"), color = Color(0xFF4A3705), style = MaterialTheme.typography.bodySmall) }; Icon(Icons.AutoMirrored.Rounded.KeyboardArrowRight, null) } }
            Pairs(jobs) { j, m -> Surface(j.act, m, shape = RoundedCornerShape(18.dp), color = MaterialTheme.colorScheme.surfaceContainer) { Column(Modifier.heightIn(min = 108.dp).padding(14.dp, 13.dp), Arrangement.SpaceBetween) {
                Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp)) { Box(Modifier.size(42.dp, 46.dp).clip(Doorway).background(tones.tile), Alignment.Center) { Icon(j.icon, null, Modifier.size(24.dp), MaterialTheme.colorScheme.primary) }; Text(j.note, Modifier.weight(1f).padding(top = 4.dp), tones.soft, textAlign = TextAlign.End, style = MaterialTheme.typography.bodySmall) }
                Text(j.title, Modifier.padding(top = 8.dp), style = MaterialTheme.typography.titleSmall)
            } } }
            News(ui)
        }
    }
}
/** Design 2: what to publish today, then a plain list. */
@Composable
private fun Plain(ui: Ui, jobs: List<Job>, snap: () -> Unit) { LightTop(lightNow)
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.surfaceContainer).verticalScroll(rememberScrollState()).statusBarsPadding()) { Column(Modifier.widthIn(max = 640.dp).padding(16.dp, 8.dp, 16.dp, 28.dp)) {
        Row(Modifier.padding(4.dp, 0.dp, 0.dp, 12.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) { Door(42.dp, tones.tile); Column(Modifier.weight(1f)) { Text(ui.cloud.me?.s("name").orEmpty().ifEmpty { t("এডমিন", "Admin") }, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis); Text(day(), color = tones.soft, style = MaterialTheme.typography.bodySmall) }; IconButton({ ui.go("settings") }) { Icon(Icons.Rounded.Settings, t("সেটিংস", "Settings"), tint = tones.soft) } }
        Surface(shape = RoundedCornerShape(20.dp), color = tones.band, contentColor = tones.onBand) { Column(Modifier.fillMaxWidth().padding(16.dp)) { Text(t("আজ কী প্রকাশ করবেন?", "What will you publish today?"), style = MaterialTheme.typography.headlineSmall); Gap(10.dp)
            Row(Modifier.height(IntrinsicSize.Min), Arrangement.spacedBy(9.dp)) { fun write(col: String) { ui.start = null; ui.go("edit/$col/new") }
                listOf(Triple(t("নোটিশ", "Notice"), Icons.Rounded.Campaign) { write("notices") }, Triple(t("ছবি", "Photo"), Icons.Rounded.PhotoCamera, snap), Triple(t("সংবাদ", "News"), Icons.Rounded.Newspaper) { write("news") }).forEach { (name, icon, act) -> Surface(act, Modifier.weight(1f).fillMaxHeight().semantics { contentDescription = t("নতুন: $name", "New: $name") }, shape = RoundedCornerShape(13.dp), color = Color(0xFFF7B637), contentColor = Color(0xFF0F2F57)) { Column(Modifier.padding(4.dp, 9.dp, 4.dp, 6.dp), horizontalAlignment = Alignment.CenterHorizontally) { Icon(icon, null); Text(name, Modifier.clearAndSetSemantics {}, style = MaterialTheme.typography.titleSmall) } } }
            } } }
        Gap(8.dp)
        jobs.forEachIndexed { i, j -> if (i > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant); Row(Modifier.fillMaxWidth().clickable(onClick = j.act).heightIn(min = 52.dp).padding(horizontal = 6.dp), Arrangement.spacedBy(16.dp), Alignment.CenterVertically) { Icon(j.icon, null, tint = MaterialTheme.colorScheme.secondary); Text(j.title, Modifier.weight(1f), style = MaterialTheme.typography.titleSmall); Text(j.note, color = tones.soft, style = MaterialTheme.typography.bodySmall); Icon(Icons.AutoMirrored.Rounded.KeyboardArrowRight, null, tint = tones.soft) } }
        val recent = ui.desk.recent
        if (recent.isNotEmpty()) { Heading(t("সর্বশেষ কাজ", "Latest work")); recent.forEach { r -> Row(Modifier.padding(6.dp, 5.dp), Arrangement.spacedBy(14.dp)) { Box(Modifier.padding(top = 8.dp).size(9.dp).clip(CircleShape).background(when (r.s("action")) { "add" -> tones.good; "remove" -> tones.bad; else -> tones.gold })); Column(Modifier.weight(1f)) { Text(r.s("text"), style = MaterialTheme.typography.titleSmall, maxLines = 2, overflow = TextOverflow.Ellipsis); Text("${r.s("name")} · ${fmtDate(localDay(r.s("at")))}", color = tones.soft, style = MaterialTheme.typography.bodySmall) } } } }
        Gap(12.dp); Surface(shape = MaterialTheme.shapes.medium, border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) { Column { News(ui) } }
    } }
}
/** Design 3: every job in its own colour, the camera at the thumb. */
@Composable
private fun Bright(ui: Ui, jobs: List<Job>, snap: () -> Unit) { LightTop(lightNow); val context = LocalContext.current
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).statusBarsPadding().padding(16.dp, 8.dp, 16.dp, 44.dp).widthIn(max = 640.dp), Arrangement.spacedBy(13.dp)) {
            Row(Modifier.padding(horizontal = 4.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) { Column(Modifier.weight(1f)) { Text(greeting(ui), color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.headlineSmall, maxLines = 2, overflow = TextOverflow.Ellipsis); Text(day(), color = tones.soft, style = MaterialTheme.typography.bodySmall) }; Mark(46.dp) }
            Box(Modifier.fillMaxWidth().aspectRatio(1.9f).clip(RoundedCornerShape(22.dp))) { Campus(Modifier.fillMaxSize(), false); Surface({ context.open(ui.desk.site) }, Modifier.align(Alignment.BottomEnd).padding(8.dp), shape = CircleShape, color = Color(0xFF0F2F57), contentColor = Color.White) { Row(Modifier.heightIn(min = 40.dp).padding(14.dp, 6.dp), Arrangement.spacedBy(6.dp), Alignment.CenterVertically) { Text(t("ওয়েবসাইট দেখুন", "See the website"), style = MaterialTheme.typography.bodySmall); Icon(Icons.Rounded.ArrowOutward, null, Modifier.size(16.dp)) } } }
            Pairs(jobs) { j, m -> Surface(j.act, m, shape = RoundedCornerShape(22.dp), color = j.color, contentColor = Color.White) { Box(Modifier.heightIn(min = 112.dp)) { Icon(j.icon, null, Modifier.align(Alignment.BottomEnd).padding(8.dp).size(56.dp), Color(0x80FFFFFF)); Column(Modifier.padding(14.dp, 12.dp)) { Text(j.title, style = MaterialTheme.typography.titleMedium); Text(j.note, style = MaterialTheme.typography.bodySmall) } } } }
            News(ui)
        }
        Box { Surface(Modifier.fillMaxWidth(), color = MaterialTheme.colorScheme.surfaceContainer) { Row(Modifier.heightIn(min = 64.dp), verticalAlignment = Alignment.CenterVertically) {
                @Composable fun tab(icon: ImageVector, name: String, on: Boolean, act: () -> Unit) = Column(Modifier.weight(1f).clickable(onClick = act).padding(6.dp), horizontalAlignment = Alignment.CenterHorizontally) { val c = if (on) MaterialTheme.colorScheme.primary else tones.soft; Icon(icon, null, tint = c); Text(name, color = c, style = MaterialTheme.typography.labelMedium) }
                tab(Icons.Rounded.Home, t("হোম", "Home"), true) {}; Spacer(Modifier.width(84.dp)); tab(Icons.Rounded.Settings, t("সেটিংস", "Settings"), false) { ui.go("settings") } } }
            FloatingActionButton(snap, Modifier.align(Alignment.TopCenter).offset(y = (-22).dp).size(62.dp), shape = CircleShape, containerColor = MaterialTheme.colorScheme.primary, contentColor = MaterialTheme.colorScheme.onPrimary) { Icon(Icons.Rounded.PhotoCamera, t("ছবি তুলে প্রকাশ করুন", "Take a photo and publish"), Modifier.size(28.dp)) } }
    }
}
private fun localDay(at: String) = runCatching { java.time.Instant.parse(at).atZone(java.time.ZoneId.of("Asia/Dhaka")).toLocalDate().toString() }.getOrDefault(at)

// ---------- First the photo, then where it goes ----------
@Composable
private fun rememberSnap(ui: Ui): () -> Unit {
    var shot by rememberSaveable { mutableStateOf("") }; var albums by rememberSaveable { mutableStateOf(false) }; var naming by rememberSaveable { mutableStateOf(false) }; var name by rememberSaveable { mutableStateOf("") }; val scope = rememberCoroutineScope(); val camera = rememberPictures(ui) { shot = it.first().toString(); albums = false; naming = false; name = "" }.camera
    fun begin(kind: Kind) { val uri = android.net.Uri.parse(shot); shot = ""; ui.run {
        val f = kind.fields.first { it.type == Type.IMAGE }; val j = JSONObject()
        if (kind == NOTICES) j.put("files", JSONArray(listOf(ui.app.media.file(uri)))) else { val (small, full) = ui.app.media.picture(uri, f.side, f.max, f.idKey.isNotEmpty()); j.put(f.key, small); if (f.idKey.isNotEmpty()) j.put(f.key + "+", full) }
        if (kind != SLIDES) j.put("date", Clock.today); ui.start = j; ui.go("edit/${kind.col}/new")
    } }
    fun into(old: Doc?) { val uri = android.net.Uri.parse(shot); shot = ""; ui.run { val desk = ui.desk
        val (small, full) = ui.app.media.picture(uri, 440, 35_000, true)
        val album = old ?: desk.save(Form(ALBUMS, null).apply { texts["title"] = name.trim(); share = share && desk.page.state in listOf("on", "", "offline") }).doc; name = ""
        val now = desk.photosOf(album.id); val p = desk.addPhoto(album.id, small, full, (now.maxOfOrNull { it.n("order").toInt() } ?: 0) + 1); desk.count(album.id, now + p, album.b("share")); desk.added(album, 1); ui.go("album/${album.id}")
    } }
    if (shot.isNotEmpty() && !ui.locked) if (naming) AlertDialog({ naming = false }, { TextButton({ into(null) }, enabled = name.isNotBlank()) { Text(t("অ্যালবামে রাখুন", "Put in album")) } }, dismissButton = { TextButton({ naming = false }) { Text(t("ফিরে যান", "Back")) } }, title = { Text(t("নতুন অ্যালবাম", "New album"), style = MaterialTheme.typography.titleLarge) }, text = { OutlinedTextField(name, { name = it }, label = { Text(t("অ্যালবামের নাম", "Album name")) }) })
    else AlertDialog({ shot = "" }, { TextButton({ shot = "" }) { Text(t("বাতিল", "Cancel")) } }, title = { Text(if (albums) t("কোন অ্যালবামে?", "Which album?") else t("ছবিটি কোথায় যাবে?", "Where should it go?"), style = MaterialTheme.typography.titleLarge) }, text = {
        Column(Modifier.verticalScroll(rememberScrollState())) {
            Picture(shot, Modifier.fillMaxWidth().height(130.dp).clip(MaterialTheme.shapes.medium), t("তোলা ছবি", "The photo"), ContentScale.Fit); Gap(8.dp)
            if (!albums) { listOf(NOTICES, SLIDES, NEWS).forEach { k -> Line(ICONS[k.col]!!, t("নতুন ${k.one}", "New ${k.one}")) { begin(k) } }; Line(ICONS["albums"]!!, ALBUMS.title, end = Icons.AutoMirrored.Rounded.KeyboardArrowRight) { albums = true; scope.launch { ui.desk.load("albums") } } }
            else {
                Line(Icons.Rounded.AddCircle, t("নতুন অ্যালবাম", "New album")) { naming = true }
                val shelf = ui.desk.shelf("albums"); if (shelf.failed) Failed { scope.launch { ui.desk.load("albums", true) } } else if (shelf.rows == null) Loading(); sorted(ALBUMS, shelf.rows.orEmpty()).forEach { a -> Line(Icons.Rounded.PhotoLibrary, a.local("title"), fmtDate(a.s("date"))) { into(a) } }
            }
        } })
    return camera
}

// ---------- The lock ----------
private const val AWAY = 120_000L
/** Covers everything until the person proves themselves. What is underneath stays as it was, so a photo being taken is not lost. */
@Composable
fun Guard(ui: Ui) {
    if (!Prefs.guarded) return
    val activity = androidx.activity.compose.LocalActivity.current as? androidx.fragment.app.FragmentActivity ?: return
    val app = ui.app; val owner = androidx.lifecycle.compose.LocalLifecycleOwner.current
    DisposableEffect(owner) { val watch = androidx.lifecycle.LifecycleEventObserver { _, e -> if (e == androidx.lifecycle.Lifecycle.Event.ON_STOP) app.leftAt = android.os.SystemClock.elapsedRealtime(); if (e == androidx.lifecycle.Lifecycle.Event.ON_START && app.leftAt > 0 && android.os.SystemClock.elapsedRealtime() - app.leftAt > AWAY) app.unlocked = false }; owner.lifecycle.addObserver(watch); onDispose { owner.lifecycle.removeObserver(watch) } }
    if (app.unlocked) return
    val ask = { ui.app.prover.ask(activity) { if (it) app.unlocked = true } }
    // A phone whose lock was taken away can no longer prove anyone; the password can.
    val able = remember { ui.app.prover.able(activity) }
    LaunchedEffect(Unit) { if (able) ask() }
    androidx.activity.compose.BackHandler { activity.moveTaskToBack(true) }
    Surface(Modifier.fillMaxSize(), color = tones.band, contentColor = tones.onBand) { Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).statusBarsPadding().padding(28.dp, 90.dp, 28.dp, 40.dp), Arrangement.spacedBy(14.dp), Alignment.CenterHorizontally) {
        Door(96.dp); Text("My HKADC", style = MaterialTheme.typography.headlineMedium); Text(if (able) t("অ্যাপটি লক করা আছে", "The app is locked") else t("ফোনের লক আর নেই। আবার লগইন করুন।", "The phone has no lock any more. Sign in again."), textAlign = TextAlign.Center); Gap(12.dp)
        if (able) Button({ ask() }, Modifier.height(54.dp), colors = ButtonDefaults.buttonColors(tones.gold, Color(0xFF14263D)), shape = RoundedCornerShape(14.dp)) { Icon(Icons.Rounded.Fingerprint, null); Gap(10.dp); Text(t("খুলুন", "Unlock")) }
        TextButton({ leave(ui) }) { Text(t("পাসওয়ার্ড দিয়ে ঢুকুন", "Use the password"), color = tones.onBand) }
    } }
}
/** Signs out and forgets what was unfinished. */
fun leave(ui: Ui) { ui.cloud.logout(); ui.desk.forget(); Prefs.guard(false); ui.app.unlocked = false; ui.photos = null; ui.paper = null; ui.app.filesDir.listFiles()?.filter { it.name.startsWith("draft-") }?.forEach { it.delete() } }

// ---------- Settings ----------
@Composable
fun Choices(ui: Ui) = Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
    Bar(t("সেটিংস", "Settings"), ui.back)
    @Composable fun <T> choice(title: String, list: List<Pair<T, String>>, now: T, pick: (T) -> Unit) { Text(title, style = MaterialTheme.typography.titleMedium); Gap(8.dp); SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) { list.forEachIndexed { i, (v, label) -> SegmentedButton(v == now, { pick(v) }, SegmentedButtonDefaults.itemShape(i, list.size), icon = {}) { Text(label, maxLines = 1, softWrap = false) } } }; Gap(18.dp) }
    Column(Modifier.verticalScroll(rememberScrollState()).padding(20.dp, 10.dp, 20.dp, 28.dp), Arrangement.spacedBy(4.dp)) {
        Text(t("অ্যাপের ডিজাইন", "App design"), style = MaterialTheme.typography.titleMedium); Gap(8.dp)
        Row(Modifier.selectableGroup(), Arrangement.spacedBy(10.dp)) { listOf("1" to t("কলেজ ভবন", "Campus"), "2" to t("সোজাসাপ্টা", "Simple"), "3" to t("রঙিন", "Colourful")).forEach { (v, name) -> val on = Prefs.design == v
            Column(Modifier.weight(1f).clip(MaterialTheme.shapes.medium).selectable(on, role = androidx.compose.ui.semantics.Role.RadioButton) { Prefs.chooseDesign(v) }.padding(2.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Box(Modifier.border(if (on) 3.dp else 1.dp, if (on) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(12.dp)).padding(5.dp)) { Sketch(v) }
                Text(name, Modifier.padding(top = 4.dp), if (on) MaterialTheme.colorScheme.secondary else Color.Unspecified, style = MaterialTheme.typography.labelMedium, maxLines = 1)
            } } }; Gap(18.dp)
        choice(t("ভাষা", "Language"), listOf("bn" to "বাংলা", "en" to "English"), Prefs.lang, Prefs::chooseLang)
        choice(t("থিম", "Theme"), listOf("" to t("ফোনের মতো", "As phone"), "light" to t("দিন", "Light"), "dark" to t("রাত", "Dark")), Prefs.theme, Prefs::chooseTheme)
        choice(t("লেখার মাপ", "Text size"), listOf(.9f to t("ছোট", "Small"), 1f to t("সাধারণ", "Normal"), 1.15f to t("বড়", "Large"), 1.3f to t("আরও বড়", "Larger")), Prefs.scale, Prefs::chooseScale)
        val context = LocalContext.current; val activity = androidx.activity.compose.LocalActivity.current as? androidx.fragment.app.FragmentActivity; val able = activity != null && ui.app.prover.able(activity)
        Card(pad = 0.dp) { Box(Modifier.padding(12.dp, 4.dp)) { Toggle(t("আঙুলের ছাপ দিয়ে খুলবে", "Open with a fingerprint"), if (able) t("অথবা ফোনের পিন বা প্যাটার্ন", "Or the phone's PIN or pattern") else t("আগে ফোনের সেটিংসে লক চালু করুন", "First set a lock in the phone's settings"), Prefs.guarded, able) { on -> ui.app.prover.ask(activity!!) { if (it) { ui.app.unlocked = true; Prefs.guard(on) } } } } }; Gap(10.dp)
        UpdateCard(ui); Gap(6.dp)
        Card(pad = 0.dp) {
            Line(Icons.Rounded.Language, t("ওয়েবসাইট দেখুন", "Open the website")) { context.open(ui.desk.site) }
            Line(Icons.Rounded.AdminPanelSettings, t("পুরো এডমিন প্যানেল", "The full admin panel"), t("ভর্তি, শিক্ষার্থী ও বাকি সব কাজ", "Admissions, students and everything else")) { context.open("${ui.desk.site}/admin") }
            Line(Icons.AutoMirrored.Rounded.Logout, t("লগআউট", "Sign out"), ui.cloud.me?.s("email").orEmpty()) { ui.question = Question(t("লগআউট করবেন?", "Sign out?"), t("আবার ঢুকতে ইমেইল ও পাসওয়ার্ড লাগবে।", "You will need your email and password again."), t("লগআউট", "Sign out")) { leave(ui) } }
        }
        Text("My HKADC ${num(BuildConfig.VERSION_NAME)}", Modifier.padding(top = 10.dp), tones.soft, style = MaterialTheme.typography.bodySmall)
    }
}
/** A design in small, for choosing. */
@Composable
private fun Sketch(design: String) = Column(Modifier.fillMaxWidth().height(128.dp).clip(RoundedCornerShape(8.dp)).background(if (design == "2") Color.White else Color(0xFFE6EDF4)), Arrangement.spacedBy(4.dp)) {
    val navy = Color(0xFF0F2F57); val gold = Color(0xFFF7B637)
    @Composable fun bars(colors: List<Color>) = Column(Modifier.padding(horizontal = 5.dp), Arrangement.spacedBy(4.dp)) { colors.chunked(2).forEach { r -> Row(Modifier.height(18.dp), Arrangement.spacedBy(4.dp)) { r.forEach { Box(Modifier.weight(1f).fillMaxHeight().clip(RoundedCornerShape(4.dp)).background(it)) } } } }
    when (design) {
        "1" -> { Image(painterResource(R.drawable.campus_night), null, Modifier.fillMaxWidth().height(44.dp).background(Color(0xFF1D4675)), Alignment.BottomCenter, ContentScale.Crop); Box(Modifier.padding(horizontal = 5.dp).fillMaxWidth().height(12.dp).clip(RoundedCornerShape(4.dp)).background(gold)); bars(List(6) { Color.White }) }
        "2" -> { Box(Modifier.padding(5.dp, 14.dp, 5.dp, 2.dp).fillMaxWidth().height(36.dp).clip(RoundedCornerShape(5.dp)).background(navy), Alignment.BottomCenter) { Row(Modifier.padding(5.dp).height(15.dp), Arrangement.spacedBy(4.dp)) { repeat(3) { Box(Modifier.weight(1f).fillMaxHeight().clip(RoundedCornerShape(3.dp)).background(gold)) } } }; repeat(6) { Box(Modifier.padding(horizontal = 7.dp).fillMaxWidth().height(5.dp).clip(CircleShape).background(Color(0xFFCBD8E4))) } }
        else -> { Gap(2.dp); Image(painterResource(R.drawable.campus_day), null, Modifier.padding(horizontal = 5.dp).fillMaxWidth().height(34.dp).clip(RoundedCornerShape(5.dp)).background(Color(0xFFBFE0F2)), Alignment.BottomCenter, ContentScale.Crop); bars(listOf(0xFFB84C26, 0xFF1F6FB5, 0xFF16795A, 0xFFA5304F, 0xFF7A4FA0, 0xFF8A5E0A).map { Color(it) }) }
    }
}
