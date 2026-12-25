package com.hkadc.app.ui

import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import coil3.compose.AsyncImage
import com.hkadc.app.data.num
import com.hkadc.app.data.t
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

/** Pinch or double tap to look closer. While not enlarged, swipes and scrolls go to what is outside. */
@Composable
private fun Zoom(modifier: Modifier, content: @Composable () -> Unit) {
    var scale by remember { mutableStateOf(1f) }; var move by remember { mutableStateOf(Offset.Zero) }
    Box(modifier.clipToBounds().pointerInput(Unit) { detectTapGestures(onDoubleTap = { if (scale > 1f) { scale = 1f; move = Offset.Zero } else scale = 2.5f }) }.pointerInput(Unit) {
        awaitEachGesture {
            awaitFirstDown(requireUnconsumed = false)
            do {
                val e = awaitPointerEvent()
                if (e.changes.count { it.pressed } > 1 || scale > 1f) {
                    scale = (scale * e.calculateZoom()).coerceIn(1f, 5f)
                    val x = size.width * (scale - 1) / 2; val y = size.height * (scale - 1) / 2; val to = move + e.calculatePan()
                    move = Offset(to.x.coerceIn(-x, x), to.y.coerceIn(-y, y))
                    if (scale > 1f) e.changes.forEach { it.consume() }
                }
            } while (e.changes.any { it.pressed })
        }
    }.graphicsLayer { scaleX = scale; scaleY = scale; translationX = move.x; translationY = move.y }, Alignment.Center) { content() }
}

@Composable
fun PhotoViewer(photos: List<String>, start: Int, close: () -> Unit) {
    BackHandler(onBack = close)
    val pager = rememberPagerState(start) { photos.size }
    Box(Modifier.fillMaxSize().background(Color(0xFF050B14)).pointerInput(Unit) { detectTapGestures {} }) {
        HorizontalPager(pager, Modifier.fillMaxSize(), key = { it }) { Zoom(Modifier.fillMaxSize()) { AsyncImage(photos[it], t("ছবি ${num(it + 1)}", "Photo ${it + 1}"), Modifier.fillMaxSize(), contentScale = ContentScale.Fit) } }
        Row(Modifier.fillMaxWidth().statusBarsPadding().padding(8.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) {
            Text(if (photos.size > 1) "${num(pager.currentPage + 1)} / ${num(photos.size)}" else "", Modifier.padding(12.dp), Color.White)
            IconButton(close) { Icon(Icons.Rounded.Close, t("বন্ধ করুন", "Close"), tint = Color.White) }
        }
    }
}

private fun pagesOf(file: File, image: Boolean): List<Bitmap> {
    if (image) return listOf(BitmapFactory.decodeFile(file.path) ?: error("not a picture"))
    PdfRenderer(ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)).use { r ->
        // Long documents are read in the phone's own PDF app; here the first pages are enough.
        return (0 until minOf(r.pageCount, 12)).map { i -> r.openPage(i).use { p -> val k = 1240f / p.width; Bitmap.createBitmap(1240, (p.height * k).toInt(), Bitmap.Config.ARGB_8888).also { it.eraseColor(-1); p.render(it, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY) } } }
    }
}
@Composable
fun PaperViewer(paper: Paper, close: () -> Unit) {
    BackHandler(onBack = close)
    val context = LocalContext.current; val scope = rememberCoroutineScope()
    var file by remember(paper) { mutableStateOf<File?>(null) }; var pages by remember(paper) { mutableStateOf<List<Bitmap>>(emptyList()) }
    var failed by remember(paper) { mutableStateOf(false) }; var tries by remember(paper) { mutableIntStateOf(0) }
    val type = if (paper.image) "image/jpeg" else "application/pdf"
    val save = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument(type)) { to -> val from = file; if (to != null && from != null) scope.launch {
        val done = withContext(Dispatchers.IO) { runCatching { context.contentResolver.openOutputStream(to)!!.use { out -> from.inputStream().use { it.copyTo(out) } } }.isSuccess }
        context.note(if (done) t("ফোনে জমা হয়েছে।", "Saved on the phone.") else t("জমা হয়নি। আবার চেষ্টা করুন।", "Not saved. Try again."))
    } }
    LaunchedEffect(paper, tries) {
        failed = false
        try { val f = paper.load(); file = f; pages = withContext(Dispatchers.IO) { pagesOf(f, paper.image) } } catch (e: CancellationException) { throw e } catch (_: Exception) { failed = true }
    }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.surfaceContainerHighest).pointerInput(Unit) { detectTapGestures {} }) {
        Row(Modifier.fillMaxWidth().background(tones.band).statusBarsPadding().padding(4.dp, 6.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(close) { Icon(Icons.Rounded.Close, t("বন্ধ করুন", "Close"), tint = tones.onBand) }
            Text(paper.title, Modifier.weight(1f), tones.onBand, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
            file?.let { f ->
                IconButton({ runCatching { save.launch(f.name) }.onFailure { context.note(t("এই ফোনে জমা করার ব্যবস্থা নেই। শেয়ার করুন।", "This phone cannot save files. Use share.")) } }) { Icon(Icons.Rounded.Download, t("ফোনে জমা করুন", "Save on the phone"), tint = tones.onBand) }
                IconButton({ val uri = FileProvider.getUriForFile(context, "${context.packageName}.files", f); context.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), null)) }) { Icon(Icons.Rounded.Share, t("শেয়ার করুন", "Share"), tint = tones.onBand) }
            }
        }
        when {
            failed -> Failed { tries++ }
            pages.isEmpty() -> Box(Modifier.fillMaxSize(), Alignment.Center) { CircularProgressIndicator(strokeWidth = 3.dp) }
            else -> Zoom(Modifier.fillMaxSize()) { LazyColumn(Modifier.fillMaxSize().navigationBarsPadding(), contentPadding = PaddingValues(12.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                items(pages) { Image(it.asImageBitmap(), paper.title, Modifier.fillMaxWidth().background(Color.White), contentScale = ContentScale.FillWidth) }
            } }
        }
    }
}
