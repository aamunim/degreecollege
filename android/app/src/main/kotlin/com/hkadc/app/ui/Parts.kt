package com.hkadc.app.ui

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.GenericShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.hkadc.app.data.Clock
import com.hkadc.app.data.Doc
import com.hkadc.app.data.Repo
import com.hkadc.app.data.blocks
import com.hkadc.app.data.bullet
import com.hkadc.app.data.item
import com.hkadc.app.data.monthName
import com.hkadc.app.data.num
import com.hkadc.app.data.pieces
import com.hkadc.app.data.t
import kotlinx.coroutines.launch

/** A doorway: straight sides under a half circle. The college's mark in the app, as on its website. */
val Doorway = GenericShape { size, _ ->
    val r = minOf(size.width / 2, size.height)
    moveTo(0f, size.height); lineTo(0f, r); arcTo(Rect(0f, 0f, size.width, r * 2), 180f, 180f, false); lineTo(size.width, size.height); close()
}
/** The veranda hanging under the navy band. */
@Composable
fun Arcade(modifier: Modifier = Modifier) {
    val color = tones.band
    Canvas(modifier.fillMaxWidth().height(15.dp)) {
        val count = maxOf(6, (size.width / 24.dp.toPx()).toInt()); val step = size.width / count; val post = step * .1f; val r = step / 2 - post; val top = 2.dp.toPx()
        val path = Path().apply {
            addRect(Rect(0f, 0f, size.width, top + r))
            for (i in 0..count) addRect(Rect(i * step - post, 0f, i * step + post, size.height))
        }
        val holes = Path().apply { for (i in 0 until count) { addOval(Rect(i * step + post, top, (i + 1) * step - post, top + 2 * r)) } }
        drawPath(Path.combine(androidx.compose.ui.graphics.PathOperation.Difference, path, holes), color)
    }
}

/** The navy bar of an inner page. */
@Composable
fun Bar(title: String, back: (() -> Unit)? = null, actions: @Composable RowScope.() -> Unit = {}) = Column {
    Row(Modifier.fillMaxWidth().background(tones.band).statusBarsPadding().heightIn(min = 60.dp).padding(start = if (back == null) 20.dp else 4.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        if (back != null) IconButton(back) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, t("ফিরে যান", "Back"), tint = tones.onBand) }
        Text(title, Modifier.weight(1f).semantics { heading() }, color = tones.onBand, style = MaterialTheme.typography.titleLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
        actions()
    }
    Arcade()
}

/** A page of public content: fetches what is stale, and again when pulled down. */
@Composable
fun Page(repo: Repo, title: String? = null, back: (() -> Unit)? = null, actions: @Composable RowScope.() -> Unit = {}, top: @Composable () -> Unit = {}, parts: List<Repo.Part> = listOf(repo.news, repo.rest), space: Dp = 14.dp, content: LazyListScope.() -> Unit) {
    val scope = rememberCoroutineScope()
    LaunchedEffect(Unit) { parts.forEach { launch { it.refresh() } } }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        if (title != null) Bar(title, back, actions)
        top()
        PullToRefreshBox(parts.any { it.loading && it.json != null }, { parts.forEach { scope.launch { it.refresh(true) } } }, Modifier.weight(1f)) {
            LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(16.dp, 10.dp, 16.dp, 28.dp), verticalArrangement = Arrangement.spacedBy(space)) {
                val waiting = parts.find { it.json == null }
                if (parts.any { it.failed }) item(key = "offline") { if (waiting == null) Offline() else Failed { parts.forEach { scope.launch { it.refresh(true) } } } }
                else if (waiting != null) item(key = "loading") { Loading() }
                if (waiting == null) content()
            }
        }
    }
}
@Composable
fun Loading() = Box(Modifier.fillMaxWidth().padding(60.dp), Alignment.Center) { CircularProgressIndicator(strokeWidth = 3.dp) }
@Composable
private fun Offline() = Surface(color = MaterialTheme.colorScheme.surfaceContainerHigh, shape = MaterialTheme.shapes.medium) {
    Row(Modifier.fillMaxWidth().padding(14.dp, 9.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) { Icon(Icons.Rounded.CloudOff, null, Modifier.size(19.dp), tones.soft); Text(t("ইন্টারনেট নেই। আগের জমা তথ্য দেখাচ্ছে।", "No internet. Showing the last saved copy."), color = tones.soft, style = MaterialTheme.typography.bodySmall) }
}
@Composable
fun Failed(retry: () -> Unit) = Column(Modifier.fillMaxWidth().padding(24.dp, 48.dp), Arrangement.spacedBy(14.dp), Alignment.CenterHorizontally) {
    Icon(Icons.Rounded.CloudOff, null, Modifier.size(40.dp), tones.soft)
    Text(t("তথ্য আনা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।", "Could not load. Check your internet connection and try again."), textAlign = TextAlign.Center)
    Button(retry) { Text(t("আবার চেষ্টা করুন", "Try again")) }
}
@Composable
fun Empty(text: String) = Text(text, Modifier.fillMaxWidth().padding(20.dp, 44.dp), color = tones.soft, textAlign = TextAlign.Center)

@Composable
fun Card(modifier: Modifier = Modifier, onClick: (() -> Unit)? = null, pad: Dp = 16.dp, content: @Composable ColumnScope.() -> Unit) =
    Surface(modifier.fillMaxWidth(), MaterialTheme.shapes.medium, MaterialTheme.colorScheme.surfaceContainer) { Column((if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier).padding(pad), content = content) }

@Composable
fun Heading(text: String, more: (() -> Unit)? = null) = Row(Modifier.fillMaxWidth().padding(top = 8.dp).heightIn(min = 44.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) {
    Text(text, Modifier.weight(1f).semantics { heading() }, style = MaterialTheme.typography.headlineSmall, color = MaterialTheme.colorScheme.primary)
    if (more != null) TextButton(more) { Text(t("সব দেখুন", "See all"), color = MaterialTheme.colorScheme.secondary) }
}
@Composable
fun Chips(list: List<Pair<String, String>>, now: String, pick: (String) -> Unit) = Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), Arrangement.spacedBy(8.dp)) {
    list.forEach { (k, label) -> FilterChip(k == now, { pick(k) }, { Text(label) }, shape = CircleShape) }
}
@Composable
fun Tag(text: String, color: Color) = Text(text, Modifier.background(color.copy(alpha = .13f), CircleShape).padding(9.dp, 1.dp), color, style = MaterialTheme.typography.labelSmall)
@Composable
fun DateBox(iso: String) = Column(Modifier.width(54.dp).clip(RoundedCornerShape(27.dp, 27.dp, 8.dp, 8.dp)).background(tones.tile).padding(top = 9.dp, bottom = 5.dp), horizontalAlignment = Alignment.CenterHorizontally) {
    val p = iso.take(10).split("-")
    Text(num(p.getOrNull(2)?.toIntOrNull() ?: ""), color = MaterialTheme.colorScheme.primary, style = TextStyle(fontFamily = Hind, fontSize = 20.sp, lineHeight = 24.sp, fontWeight = FontWeight.SemiBold))
    Text(monthName(p.getOrNull(1)?.toIntOrNull() ?: 0), color = tones.soft, fontSize = 11.sp, lineHeight = 15.sp, maxLines = 1, softWrap = false)
}
@Composable
fun Picture(url: String, modifier: Modifier = Modifier, label: String? = null, scale: ContentScale = ContentScale.Crop) = AsyncImage(url, label, modifier.background(tones.tile), contentScale = scale)
/** A portrait in a doorway, or the first letter of the name. */
@Composable
fun Portrait(url: String, name: String, width: Dp) = Box(Modifier.size(width, width * 1.18f).clip(Doorway).background(tones.tile), Alignment.Center) {
    Text(name.take(1), color = tones.soft, fontFamily = Tiro, fontSize = (width.value * .36f).sp)
    if (url.isNotEmpty()) AsyncImage(url, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop, alignment = Alignment.TopCenter)
}
@Composable
fun Fact(label: String, value: String, onClick: (() -> Unit)? = null) { if (value.isNotBlank()) Row((if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier).fillMaxWidth().heightIn(min = if (onClick != null) 48.dp else 0.dp).padding(vertical = 6.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
    Text(label, Modifier.weight(.38f), tones.soft, style = MaterialTheme.typography.bodyMedium)
    Text(value, Modifier.weight(.62f), if (onClick != null) MaterialTheme.colorScheme.secondary else Color.Unspecified, style = MaterialTheme.typography.titleSmall)
} }

/** Formatted text with working links. */
@Composable
fun Rich(text: String) = Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
    val link = TextLinkStyles(SpanStyle(MaterialTheme.colorScheme.secondary, textDecoration = TextDecoration.Underline))
    fun line(l: String) = buildAnnotatedString { pieces(l).forEach { p ->
        withStyle(SpanStyle(fontWeight = if (p.bold) FontWeight.SemiBold else null)) { if (p.href.isEmpty()) append(p.text) else withLink(LinkAnnotation.Url(p.href, link)) { append(p.text) } }
    } }
    blocks(text).forEach { b ->
        if (b.list) Column(verticalArrangement = Arrangement.spacedBy(5.dp)) { b.lines.forEach { Row { Text("•", Modifier.width(18.dp), MaterialTheme.colorScheme.secondary, style = MaterialTheme.typography.bodyLarge); Text(line(item(it)), style = MaterialTheme.typography.bodyLarge) } } }
        else Text(buildAnnotatedString { b.lines.forEachIndexed { i, l -> if (i > 0) append("\n"); append(line(l)) } }, style = MaterialTheme.typography.bodyLarge)
    }
}
@Composable
fun EventRow(e: Doc) = Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
    DateBox(e.s("date"))
    Column(Modifier.weight(1f)) { Text(e.local("title"), style = MaterialTheme.typography.titleSmall); if (e.s("place").isNotEmpty()) Text(e.local("place"), color = tones.soft, style = MaterialTheme.typography.bodySmall) }
    val d = Clock.daysUntil(e.s("date")); Tag(if (d == 0L) t("আজ", "Today") else t("${num(d)} দিন বাকি", "$d days left"), MaterialTheme.colorScheme.secondary)
}
@Composable
fun Line(icon: ImageVector, title: String, note: String = "", end: ImageVector? = null, onClick: () -> Unit) = Row(Modifier.fillMaxWidth().clickable(onClick = onClick).heightIn(min = 56.dp).padding(16.dp, 8.dp), Arrangement.spacedBy(16.dp), Alignment.CenterVertically) {
    Icon(icon, null, tint = MaterialTheme.colorScheme.secondary)
    Column(Modifier.weight(1f)) { Text(title, style = MaterialTheme.typography.bodyLarge); if (note.isNotEmpty()) Text(note, color = tones.soft, style = MaterialTheme.typography.bodySmall) }
    if (end != null) Icon(end, null, Modifier.size(20.dp), tones.soft)
}
@Composable
fun Gap(size: Dp) = Spacer(Modifier.size(size))

/** Opens an address, phone number or map in whatever app the phone has for it. */
fun Context.open(address: String, action: String = Intent.ACTION_VIEW) = try { startActivity(Intent(action, Uri.parse(address))) } catch (_: ActivityNotFoundException) { note(t("এটি খোলার মতো কোনো অ্যাপ ফোনে নেই।", "No app on this phone can open this.")) }
fun Context.note(text: String) = Toast.makeText(this, text, Toast.LENGTH_LONG).show()
fun Context.shareText(text: String) = startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null))

/** False in tests, where nothing may turn by itself. */
val LocalMoving = androidx.compose.runtime.staticCompositionLocalOf { true }
fun Modifier.layoutOutside(by: Dp) = this.then(Modifier.layout { m, c -> val e = by.roundToPx(); val p = m.measure(c.copy(minWidth = c.maxWidth + 2 * e, maxWidth = c.maxWidth + 2 * e)); layout(c.maxWidth, p.height) { p.place(-e, 0) } })
/** The time of day, looked at twice a minute. */
@Composable
fun rememberNow() = androidx.compose.runtime.produceState(Clock.time) { while (true) { kotlinx.coroutines.delay(30_000); value = Clock.time } }
