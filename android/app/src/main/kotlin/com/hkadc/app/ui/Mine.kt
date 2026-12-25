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
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.exifinterface.media.ExifInterface
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.time.Instant
import java.time.ZoneOffset

private fun problem(e: Exception): String = (e as? CloudError)?.code.orEmpty().let { code -> when {
    listOf("INVALID_LOGIN", "INVALID_PASSWORD", "EMAIL_NOT_FOUND", "INVALID_EMAIL").any(code::startsWith) -> t("রোল বা পাসওয়ার্ড মেলেনি।", "The roll or password is wrong.")
    code.startsWith("TOO_MANY") -> t("অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার করুন।", "Too many tries. Wait a while and try again.")
    code.startsWith("USER_DISABLED") -> t("এই একাউন্ট বন্ধ আছে। কলেজে যোগাযোগ করুন।", "This account is closed. Contact the college.")
    else -> t("সংযোগ হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।", "Could not connect. Check your internet and try again.")
} }

@Composable
fun Mine(ui: Ui) { if (ui.cloud.uid.isEmpty()) Login(ui) else Dashboard(ui) }

@Composable
private fun Login(ui: Ui) = Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
    var who by rememberSaveable { mutableStateOf("") }; var password by remember { mutableStateOf("") }; var seen by remember { mutableStateOf(false) }; var busy by remember { mutableStateOf(false) }; var error by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val send = { if (who.isBlank() || password.isEmpty()) error = t("রোল ও পাসওয়ার্ড দিন।", "Enter your roll and password.") else if (!busy) scope.launch { busy = true; error = ""; try { ui.cloud.login(who, password) } catch (e: CancellationException) { throw e } catch (e: Exception) { error = problem(e) } finally { busy = false } } }
    Bar(t("আমার পাতা", "My page"))
    Column(Modifier.verticalScroll(rememberScrollState()).padding(20.dp), Arrangement.spacedBy(14.dp)) {
        Text(t("শিক্ষার্থী লগইন", "Student login"), style = MaterialTheme.typography.headlineMedium, color = MaterialTheme.colorScheme.primary)
        Text(t("নিজের ফলাফল, উপস্থিতি ও ফি-র হিসাব দেখতে কলেজ থেকে পাওয়া রোল ও পাসওয়ার্ড দিন।", "Use the roll and password from the college to see your results, attendance and fees."), color = tones.soft)
        OutlinedTextField(who, { who = it }, Modifier.fillMaxWidth(), label = { Text(t("রোল", "Roll")) }, singleLine = true, keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next))
        OutlinedTextField(password, { password = it }, Modifier.fillMaxWidth(), label = { Text(t("পাসওয়ার্ড", "Password")) }, singleLine = true, visualTransformation = if (seen) VisualTransformation.None else PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done), keyboardActions = KeyboardActions { send() },
            trailingIcon = { IconButton({ seen = !seen }) { Icon(if (seen) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility, if (seen) t("পাসওয়ার্ড লুকান", "Hide password") else t("পাসওয়ার্ড দেখুন", "Show password")) } })
        if (error.isNotEmpty()) Text(error, color = tones.bad)
        Button({ send() }, Modifier.fillMaxWidth().heightIn(min = 50.dp), !busy) { Text(if (busy) t("লগইন হচ্ছে…", "Logging in…") else t("লগইন করুন", "Log in")) }
        Text(t("পাসওয়ার্ড ভুলে গেলে কলেজ অফিসে যোগাযোগ করুন।", "Forgot it? Contact the college office."), color = tones.soft, style = MaterialTheme.typography.bodySmall)
    }
}

@Composable
private fun Dashboard(ui: Ui) {
    var me by remember { mutableStateOf(ui.cloud.mineSaved()) }; var state by remember { mutableStateOf("busy") }; var tries by remember { mutableIntStateOf(0) }; var leaving by remember { mutableStateOf(false) }
    LaunchedEffect(tries) { state = "busy"; state = try { me = ui.cloud.mine(); if (me == null) "none" else "" } catch (e: CancellationException) { throw e } catch (_: Exception) { "failed" } }
    if (leaving) AlertDialog({ leaving = false }, { TextButton({ leaving = false; ui.cloud.logout() }) { Text(t("লগআউট", "Log out")) } }, dismissButton = { TextButton({ leaving = false }) { Text(t("থাকুন", "Stay")) } }, title = { Text(t("লগআউট করবেন?", "Log out?")) })
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        Bar(t("আমার পাতা", "My page"), actions = { IconButton({ tries++ }) { Icon(Icons.Rounded.Refresh, t("আবার আনুন", "Refresh"), tint = tones.onBand) }; IconButton({ leaving = true }) { Icon(Icons.AutoMirrored.Rounded.Logout, t("লগআউট", "Log out"), tint = tones.onBand) } })
        val d = me
        if (d == null) { when (state) { "failed" -> Failed { tries++ }; "none" -> Empty(t("এই একাউন্টে শিক্ষার্থীর তথ্য পাওয়া যায়নি। এডমিন হলে ওয়েবসাইট থেকে লগইন করুন।", "No student record for this account. Admins should use the website.")); else -> Loading() }; return@Column }
        LazyColumn(contentPadding = PaddingValues(16.dp, 10.dp, 16.dp, 28.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (state == "failed") item { Text(t("ইন্টারনেট নেই। আগের জমা তথ্য দেখাচ্ছে।", "No internet. Showing the last saved copy."), color = tones.soft) }
            item { Surface(color = tones.band, contentColor = tones.onBand, shape = RoundedCornerShape(topStart = 60.dp, topEnd = 60.dp, bottomStart = 14.dp, bottomEnd = 14.dp)) { Column(Modifier.fillMaxWidth().padding(20.dp, 24.dp, 20.dp, 18.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(d.local("name"), style = MaterialTheme.typography.headlineMedium, textAlign = TextAlign.Center); Text("${tr(d.s("program"))} · ${num(d.s("session"))}"); Text(t("রোল: ", "Roll: ") + num(d.s("roll")), style = MaterialTheme.typography.titleMedium, color = tones.gold)
            } } }
            val results = d.docs("results").sortedByDescending { it.s("year") }
            item { Heading(t("ফলাফল", "Results")); if (results.isEmpty()) Text(t("এখনো কোনো ফলাফল প্রকাশ হয়নি।", "No results yet."), color = tones.soft) }
            items(results) { r -> Card {
                Row(verticalAlignment = Alignment.CenterVertically) { Text("${tr(r.s("exam"))}, ${num(r.s("year"))}", Modifier.weight(1f), style = MaterialTheme.typography.titleMedium); Column(horizontalAlignment = Alignment.CenterHorizontally) { Text(num(r.s("gpa")), style = MaterialTheme.typography.headlineSmall, color = tones.good); Text(t("জিপিএ", "GPA"), color = tones.soft, style = MaterialTheme.typography.labelSmall) } }
                r.docs("subjects").forEach { x -> HorizontalDivider(Modifier.padding(vertical = 7.dp), color = MaterialTheme.colorScheme.outlineVariant); Row { Text(tr(x.s("name")), Modifier.weight(1f)); Text(num(x.s("marks")), Modifier.width(56.dp), textAlign = TextAlign.End); Text(x.s("grade"), Modifier.width(50.dp), textAlign = TextAlign.End, style = MaterialTheme.typography.titleSmall) } }
            } }
            val attendance = d.docs("attendance").sortedByDescending { it.s("month") }
            if (attendance.isNotEmpty()) item { Heading(t("উপস্থিতি", "Attendance")); Card { attendance.forEach { a -> val share = if (a.n("total") > 0) (a.n("present") / a.n("total")).toFloat().coerceIn(0f, 1f) else 0f
                Row(Modifier.padding(vertical = 4.dp)) { Text(fmtDate(a.s("month")), Modifier.weight(1f)); Text(t("${num(a.n("present").toInt())}/${num(a.n("total").toInt())} দিন, ${num((share * 100).toInt())}%", "${a.n("present").toInt()}/${a.n("total").toInt()} days, ${(share * 100).toInt()}%"), style = MaterialTheme.typography.titleSmall) }
                LinearProgressIndicator({ share }, Modifier.fillMaxWidth().padding(bottom = 8.dp), if (share < .75f) tones.bad else tones.good, tones.tile, gapSize = 0.dp, drawStopIndicator = {}) } } }
            val fees = d.docs("fees").sortedByDescending { it.s("dueDate") }
            if (fees.isNotEmpty()) item { Heading(t("ফি", "Fees")); Card { fees.forEachIndexed { i, f -> if (i > 0) HorizontalDivider(Modifier.padding(vertical = 9.dp), color = MaterialTheme.colorScheme.outlineVariant)
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) { Column(Modifier.weight(1f)) { Text(tr(f.s("title"))); Text(t("শেষ তারিখ: ", "Due: ") + fmtDate(f.s("dueDate")), color = tones.soft, style = MaterialTheme.typography.bodySmall) }; Text(t("${num(f.n("amount").toInt())} টাকা", "Tk ${f.n("amount").toInt()}"), style = MaterialTheme.typography.titleSmall); if (f.b("paid")) Tag(t("পরিশোধিত", "Paid"), tones.good) else Tag(t("বকেয়া", "Due"), tones.bad) } }
                Text(t("ফি কলেজ অফিসে জমা দিন।", "Pay fees at the college office."), Modifier.padding(top = 10.dp), tones.soft, style = MaterialTheme.typography.bodySmall) } }
        }
    }
}

// ---------- Admission ----------
private val BOARDS = listOf("ঢাকা", "বরিশাল", "চট্টগ্রাম", "কুমিল্লা", "দিনাজপুর", "যশোর", "ময়মনসিংহ", "রাজশাহী", "সিলেট", "মাদ্রাসা", "কারিগরি", "উন্মুক্ত")
private val GROUPS = listOf("" to "-", "বিজ্ঞান" to "Science", "মানবিক" to "Humanities", "ব্যবসায় শিক্ষা" to "Business Studies")
/** What is wrong with one step of the form, or nothing. The same limits as firestore.rules. */
fun wrong(step: Int, v: Map<String, String>): String {
    fun g(k: String) = v[k].orEmpty().trim()
    val need = if (step == 0) listOf("name", "birthDate", "father", "mother", "phone", "address") else listOf("program", "sscBoard", "sscRoll", "sscYear", "sscGpa")
    if (need.any { g(it).isEmpty() }) return t("সবগুলো ঘর পূরণ করুন।", "Fill in every field.")
    if (step == 0) return if (Regex("^01[3-9]\\d{8}$").matches(en(g("phone")))) "" else t("সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন।", "Enter a valid 11-digit mobile number.")
    if (!Regex("^(19|20)\\d\\d$").matches(en(g("sscYear")))) return t("পাসের সাল চার সংখ্যায় দিন।", "Enter the year in four digits.")
    return if (Regex("^[1-5](\\.\\d{1,2})?$").matches(en(g("sscGpa"))) && en(g("sscGpa")).toDouble() <= 5) "" else t("জিপিএ ১.০০ থেকে ৫.০০-এর মধ্যে হতে হবে।", "GPA must be between 1.00 and 5.00.")
}
private val LIMIT = mapOf("name" to 100, "father" to 100, "mother" to 100, "phone" to 14, "address" to 300, "sscRoll" to 20, "sscYear" to 4, "sscGpa" to 4)

@Composable
fun Admission(ui: Ui) {
    val open = ui.repo.settings.b("admissionOpen"); var step by rememberSaveable { mutableIntStateOf(0) }; var code by rememberSaveable { mutableStateOf("") }; var error by rememberSaveable { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }; var photo by remember { mutableStateOf("") }
    val v = rememberSaveable(saver = androidx.compose.runtime.saveable.mapSaver({ it.toMap() }, { m -> mutableStateMapOf<String, String>().apply { m.forEach { (k, x) -> put(k, x as String) } } })) { mutableStateMapOf<String, String>() }
    val scroll = rememberScrollState(); val scope = rememberCoroutineScope(); val context = LocalContext.current
    LaunchedEffect(Unit) { ui.repo.rest.refresh() }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri -> if (uri != null) scope.launch { val small = withContext(Dispatchers.IO) { runCatching { shrink(context, uri) }.getOrNull() }; if (small == null) error = t("ছবিটি খোলা যায়নি। অন্য একটি দিন।", "Could not open that photo. Try another.") else { photo = small; error = "" } } }
    @Composable fun field(key: String, label: String, type: KeyboardType = KeyboardType.Text, lines: Int = 1) = OutlinedTextField(v[key].orEmpty(), { if (it.length <= LIMIT[key]!!) v[key] = it }, Modifier.fillMaxWidth(), label = { Text(label) }, singleLine = lines == 1, minLines = lines, keyboardOptions = KeyboardOptions(keyboardType = type, imeAction = if (lines == 1) ImeAction.Next else ImeAction.Default))
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        Bar(t("ভর্তির আবেদন", "Apply for admission"), ui.back)
        Column(Modifier.verticalScroll(scroll).padding(20.dp, 10.dp, 20.dp, 32.dp), Arrangement.spacedBy(12.dp)) {
            if (code.isNotEmpty()) {
                Card(pad = 22.dp) { Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp), Alignment.CenterHorizontally) { Icon(Icons.Rounded.CheckCircle, null, Modifier.size(52.dp), tones.good); Text(t("আবেদন জমা হয়েছে", "Application sent"), style = MaterialTheme.typography.headlineSmall); Text(t("আপনার ট্র্যাকিং কোড:", "Your tracking code:"), color = tones.soft)
                    androidx.compose.foundation.text.selection.SelectionContainer { Text(code, style = MaterialTheme.typography.headlineMedium, color = MaterialTheme.colorScheme.primary) }
                    Text(t("কোডটি লিখে রাখুন। এই কোড দিয়েই পরে আবেদনের অবস্থা জানতে পারবেন।", "Write it down. You need it to check your application later."), textAlign = TextAlign.Center); OutlinedButton({ context.shareText(t("ভর্তির ট্র্যাকিং কোড: ", "Admission tracking code: ") + code) }) { Text(t("কোডটি কাউকে পাঠান", "Send the code to someone")) } } }
            } else if (!open) Card { Text(t("আবেদন এখন বন্ধ", "Applications are closed"), style = MaterialTheme.typography.titleLarge); Text(t("ভর্তির আবেদন শুরু হলে নোটিশ বোর্ডে জানানো হবে।", "A notice will be published when they open.")) }
            else {
                val steps = listOf(t("পরিচয়", "About you"), t("কোর্স ও এসএসসি", "Course and SSC"), t("দেখে জমা", "Check and send"))
                Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(6.dp)) { steps.forEachIndexed { i, s -> Column(Modifier.weight(1f)) { Box(Modifier.fillMaxWidth().height(4.dp).background(if (i <= step) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.outlineVariant, CircleShape)); Text("${num(i + 1)}. $s", Modifier.padding(top = 5.dp), if (i == step) MaterialTheme.colorScheme.primary else tones.soft, style = MaterialTheme.typography.labelMedium) } } }
                val courses = ui.repo.courses.map { it.s("name") to it.local("name") }
                when (step) {
                    0 -> { field("name", t("শিক্ষার্থীর নাম", "Student's name")); Birth(v["birthDate"].orEmpty()) { v["birthDate"] = it }; field("father", t("পিতার নাম", "Father's name")); field("mother", t("মাতার নাম", "Mother's name")); field("phone", t("মোবাইল নম্বর", "Mobile number"), KeyboardType.Phone); field("address", t("ঠিকানা", "Address"), lines = 2)
                        Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) { if (photo.isNotEmpty()) Preview(photo); OutlinedButton({ pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }) { Icon(Icons.Rounded.AddAPhoto, null, Modifier.size(20.dp)); Gap(8.dp); Text(if (photo.isEmpty()) t("ছবি দিন (ঐচ্ছিক)", "Add a photo (optional)") else t("ছবি বদলান", "Change photo")) } } }
                    1 -> { Pick(t("কোর্স", "Course"), courses, v["program"].orEmpty()) { v["program"] = it }; Pick(t("বিভাগ (প্রযোজ্য হলে)", "Group (if any)"), GROUPS.map { (k, e) -> k to if (english || k.isEmpty()) e else k }, v["group"].orEmpty()) { v["group"] = it }; Pick(t("এসএসসি বোর্ড", "SSC board"), BOARDS.map { it to tr(it) }, v["sscBoard"].orEmpty()) { v["sscBoard"] = it }
                        field("sscRoll", t("এসএসসি রোল", "SSC roll"), KeyboardType.Number); field("sscYear", t("পাসের সাল", "Passing year"), KeyboardType.Number); field("sscGpa", t("এসএসসি জিপিএ", "SSC GPA"), KeyboardType.Decimal) }
                    else -> Card { if (photo.isNotEmpty()) Preview(photo)
                        listOf("name" to t("নাম", "Name"), "birthDate" to t("জন্ম তারিখ", "Date of birth"), "father" to t("পিতা", "Father"), "mother" to t("মাতা", "Mother"), "phone" to t("মোবাইল", "Mobile"), "address" to t("ঠিকানা", "Address"), "program" to t("কোর্স", "Course"), "group" to t("বিভাগ", "Group"), "sscBoard" to t("বোর্ড", "Board"), "sscRoll" to t("রোল", "Roll"), "sscYear" to t("সাল", "Year"), "sscGpa" to t("জিপিএ", "GPA")).forEach { (k, l) -> Fact(l, v[k].orEmpty().let { if (k == "birthDate") fmtDate(it) else tr(it) }) } }
                }
                TextButton({ context.open("${ui.repo.site}/privacy") }) { Text(t("আপনার তথ্য কীভাবে রাখা হয়", "How your details are kept")) }
                if (error.isNotEmpty()) Text(error, color = tones.bad)
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (step > 0) OutlinedButton({ step--; error = "" }, Modifier.weight(1f).heightIn(min = 50.dp), !busy) { Text(t("আগের ধাপ", "Back")) }
                    Button({
                        if (step < 2) { error = wrong(step, v); if (error.isEmpty()) { step++; scope.launch { scroll.scrollTo(0) } } }
                        else ui.app.scope.launch { busy = true; error = ""; try {
                            val keys = listOf("name", "father", "mother", "birthDate", "phone", "address", "program", "group", "sscRoll", "sscBoard", "sscYear", "sscGpa"); val numbers = setOf("phone", "sscRoll", "sscYear", "sscGpa")
                            code = ui.cloud.apply(keys.associateWith { k -> v[k].orEmpty().trim().let { if (k in numbers) en(it) else it } } + ("photo" to photo)); v.clear(); photo = ""; step = 0
                        } catch (_: Exception) { error = t("আবেদন জমা হয়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।", "Not sent. Check your internet connection and try again.") } finally { busy = false } }
                    }, Modifier.weight(1f).heightIn(min = 50.dp), !busy) { Text(if (step < 2) t("পরের ধাপ", "Next") else if (busy) t("জমা হচ্ছে…", "Sending…") else t("জমা দিন", "Send")) }
                }
            }
            if (step == 0) StatusCheck(ui)
        }
    }
}
@Composable
private fun StatusCheck(ui: Ui) = Card {
    var code by rememberSaveable { mutableStateOf("") }; var answer by remember { mutableStateOf<Pair<String, Color?>?>(null) }; val scope = rememberCoroutineScope(); val good = tones.good; val bad = tones.bad
    Text(t("আবেদনের অবস্থা জানুন", "Check an application"), style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.primary); Gap(8.dp)
    OutlinedTextField(code, { code = en(it).uppercase().filter { c -> c.isLetterOrDigit() }.take(10) }, Modifier.fillMaxWidth(), label = { Text(t("ট্র্যাকিং কোড", "Tracking code")) }, singleLine = true, keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters, autoCorrectEnabled = false)); Gap(10.dp)
    FilledTonalButton({ scope.launch { answer = try { when (ui.cloud.get("admissionStatus", code)?.s("status")) { null -> t("এই কোডে কোনো আবেদন পাওয়া যায়নি।", "No application has this code.") to bad; "approved" -> t("অনুমোদিত", "Approved") to good; "rejected" -> t("বাতিল", "Rejected") to bad; else -> t("অপেক্ষমাণ", "Pending") to null } } catch (e: CancellationException) { throw e } catch (e: Exception) { problem(e) to bad } } }, enabled = code.length == 10) { Text(t("অবস্থা দেখুন", "Check")) }
    answer?.let { (text, color) -> Text(text, Modifier.padding(top = 8.dp), color ?: MaterialTheme.colorScheme.onSurface, style = MaterialTheme.typography.titleMedium) }
}
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun Pick(label: String, list: List<Pair<String, String>>, now: String, pick: (String) -> Unit) { var open by remember { mutableStateOf(false) }
    ExposedDropdownMenuBox(open, { open = it }) {
        OutlinedTextField(if (now.isEmpty()) "" else list.find { it.first == now }?.second ?: now, {}, Modifier.fillMaxWidth().menuAnchor(ExposedDropdownMenuAnchorType.PrimaryNotEditable), readOnly = true, singleLine = true, label = { Text(label) }, trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(open) })
        ExposedDropdownMenu(open, { open = false }) { list.forEach { (k, l) -> DropdownMenuItem({ Text(l) }, { pick(k); open = false }) } }
    }
}
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun Birth(now: String, pick: (String) -> Unit) { var open by remember { mutableStateOf(false) }
    Box { OutlinedTextField(if (now.isEmpty()) "" else fmtDate(now), {}, Modifier.fillMaxWidth(), readOnly = true, singleLine = true, label = { Text(t("জন্ম তারিখ", "Date of birth")) }, trailingIcon = { Icon(Icons.Rounded.CalendarMonth, null) }); Box(Modifier.matchParentSize().clickable(onClickLabel = t("তারিখ বাছুন", "Choose a date")) { open = true }) }
    if (open) {
        // Applicants are about sixteen, so the calendar opens there and in the typing form.
        val year = Clock.now.year; val state = rememberDatePickerState(yearRange = year - 60..year - 10, initialDisplayedMonthMillis = Clock.now.minusYears(16).toInstant(ZoneOffset.UTC).toEpochMilli())
        DatePickerDialog({ open = false }, { TextButton({ state.selectedDateMillis?.let { pick(Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate().toString()) }; open = false }) { Text(t("ঠিক আছে", "OK")) } }, dismissButton = { TextButton({ open = false }) { Text(t("বাতিল", "Cancel")) } }) { DatePicker(state) }
    }
}
@Composable
private fun Preview(data: String) { val image = remember(data) { Base64.decode(data.substringAfter(','), Base64.DEFAULT).let { BitmapFactory.decodeByteArray(it, 0, it.size) }?.asImageBitmap() }; if (image != null) Image(image, t("নির্বাচিত ছবি", "Chosen photo"), Modifier.size(72.dp, 85.dp).clip(Doorway), contentScale = ContentScale.Crop) }

/** Applications are small documents, so a photo is sent at most 480 px and 150 KB. */
private fun shrink(context: Context, uri: Uri): String {
    val data = context.contentResolver.openInputStream(uri)!!.use { it.readBytes() }
    val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }; BitmapFactory.decodeByteArray(data, 0, data.size, size)
    val raw = BitmapFactory.decodeByteArray(data, 0, data.size, BitmapFactory.Options().apply { inSampleSize = maxOf(1, Integer.highestOneBit(maxOf(size.outWidth, size.outHeight) / 480)) })!!
    val turn = runCatching { ExifInterface(data.inputStream()).rotationDegrees }.getOrDefault(0); val k = minOf(1f, 480f / maxOf(raw.width, raw.height))
    val image = Bitmap.createBitmap(raw, 0, 0, raw.width, raw.height, Matrix().apply { postScale(k, k); postRotate(turn.toFloat()) }, true)
    var quality = 85
    while (true) { val out = ByteArrayOutputStream(); image.compress(Bitmap.CompressFormat.JPEG, quality, out); val text = "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP); if (text.length <= 150_000 || quality <= 25) return text; quality -= 12 }
}
