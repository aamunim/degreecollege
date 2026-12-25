package com.hkadc.app

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.Drawable
import android.graphics.pdf.PdfDocument
import android.util.Base64
import androidx.core.content.res.ResourcesCompat
import androidx.core.graphics.drawable.toDrawable
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter
import com.hkadc.app.data.Attached
import com.hkadc.app.data.Doc
import com.hkadc.app.data.bnDate
import com.hkadc.app.data.bnNum
import com.hkadc.app.data.onPaper
import com.hkadc.app.data.real
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException

/** Files made or fetched for reading. They live in the cache, where the phone may clear them. */
class Papers(private val app: App) {
    private val dir get() = File(app.cacheDir, "papers").apply { mkdirs() }
    private fun named(title: String, id: String, end: String) = File(File(dir, id.filter { it.isLetterOrDigit() }.ifEmpty { "x" }).apply { mkdirs() }, "${title.replace(Regex("[\\\\/:*?\"<>|\\n%#]+"), " ").trim().take(60).trim().ifEmpty { "file" }}.$end")
    private suspend fun photo(id: String, col: String = "photos") = app.cloud.get(col, id)?.s("image")?.ifEmpty { null } ?: throw IOException("piece missing")
    private fun bytes(data: String) = Base64.decode(data.substringAfter(','), Base64.DEFAULT)

    /** A file kept with the site: its pieces put together again. */
    suspend fun attached(f: Attached, title: String): File {
        val file = named(f.name.replace(Regex("\\.(pdf|jpe?g|png|webp)$", RegexOption.IGNORE_CASE), "").ifEmpty { title }, f.ids.first(), if (f.image) "jpg" else "pdf")
        if (file.length() > 0) return file
        val data = buildString { f.ids.forEach { append(photo(it)) } }
        return withContext(Dispatchers.IO) { store(file) { it.writeBytes(bytes(data)) } }
    }
    private fun store(file: File, write: (File) -> Unit): File { val aside = File(file.path + ".new"); write(aside); if (!aside.renameTo(file)) throw IOException("not saved"); return file }

    /** The notice on the college's letterhead. An approved one is made of the finished, signed pages. */
    suspend fun letter(n: Doc): File {
        val signed = n.strings("signed"); val file = named(n.s("title"), if (signed.isEmpty()) "${n.id}${(n.json.toString() + app.desk.settings().json).hashCode()}" else signed.first(), "pdf")
        if (file.length() > 0) return file
        if (signed.isNotEmpty()) { val list = signed.map { photo(it, "letters") }; return withContext(Dispatchers.Default) { store(file) { out -> pictures(list.map(::bytes), out) } } }
        val pad = pad(n)
        return withContext(Dispatchers.Default) { store(file) { out -> pages(pad.pages, out) { canvas, i -> pad.draw(canvas, i) } } }
    }
    /** The same pages as pictures, for the Facebook post. */
    suspend fun sheets(n: Doc): List<String> {
        val signed = n.strings("signed"); if (signed.isNotEmpty()) return signed.take(4).map { photo(it, "letters") }
        val pad = pad(n)
        return withContext(Dispatchers.Default) { List(minOf(4, pad.pages)) { i -> val b = Bitmap.createBitmap(1190, 1684, Bitmap.Config.ARGB_8888); pad.draw(Canvas(b).apply { scale(2f, 2f) }, i); Media.jpeg(b, 82).also { b.recycle() } } }
    }
    private suspend fun pad(n: Doc): Pad {
        val s = app.desk.settings()
        val paper = s.s("padPaper").takeIf { s.s("padStyle") == "own" && it.isNotEmpty() }?.let { photo(it) }
        return withContext(Dispatchers.Default) { Pad(app, n, s, app.desk.site, s.s("logo").takeIf { it.startsWith("data:") }?.let { picture(bytes(it)) } ?: ResourcesCompat.getDrawable(app.resources, R.drawable.logo, null)!!, paper?.let { picture(bytes(it)) }) }
    }
    private fun picture(data: ByteArray): Drawable? = BitmapFactory.decodeByteArray(data, 0, data.size)?.toDrawable(app.resources)
    private fun pictures(list: List<ByteArray>, out: File) = pages(list.size, out) { canvas, i ->
        val bitmap = BitmapFactory.decodeByteArray(list[i], 0, list[i].size) ?: throw IOException("page damaged")
        canvas.drawBitmap(bitmap, null, RectF(0f, 0f, 595f, 842f), Paint(Paint.FILTER_BITMAP_FLAG))
    }
    /** An A4 document; [draw] gets each page 595 by 842. */
    private fun pages(count: Int, out: File, draw: (Canvas, Int) -> Unit) {
        val pdf = PdfDocument()
        try {
            repeat(count) { i -> val page = pdf.startPage(PdfDocument.PageInfo.Builder(595, 842, i + 1).create()); draw(page.canvas, i); pdf.finishPage(page) }
            out.outputStream().use(pdf::writeTo)
        } finally { pdf.close() }
    }
}

/** Draws a notice on the letterhead: the same three designs, sizes and places as src/lib/pad.ts on the website. */
internal class Pad(context: Context, val n: Doc, val s: Doc, site: String, val logo: Drawable, val sheet: Drawable?) {
    private val w = 1240f; private val h = 1754f; private val side = 130f; private val right = w - side
    private val navy = 0xFF0F2F57.toInt(); private val gold = 0xFFC98A12.toInt(); private val ink = 0xFF16202C.toInt(); private val soft = 0xFF4B5C6E.toInt(); private val white = -1
    private val tiro = ResourcesCompat.getFont(context, R.font.tiro)!!; private val hind = ResourcesCompat.getFont(context, R.font.hind_regular)!!; private val bold = ResourcesCompat.getFont(context, R.font.hind_semibold)!!
    // The college's own paper without its picture would be a blank sheet with no name on it.
    private val style = s.s("padStyle").let { if (it == "own" && sheet == null || it.isEmpty()) "formal" else it }
    private val own = style == "own"
    private val name = s.s("name").ifEmpty { "হাজী কেরামত আলী ডিগ্রী কলেজ" }
    private val host = site.substringAfter("://"); private val link = if (n.id.isEmpty()) "" else "$site/notices/${n.id}"
    private val facts = listOfNotNull(real(s.s("established")).ifEmpty { null }?.let { "স্থাপিত: ${bnNum(it)}" }, real(s.s("eiin")).ifEmpty { null }?.let { "EIIN: ${bnNum(it)}" }).joinToString("   |   ")
    private val reach = listOfNotNull(real(s.s("phone")).ifEmpty { null }?.let { "ফোন: $it" }, real(s.s("email")).ifEmpty { null }, host).joinToString("   |   ")
    private val floor = if (own) h * (1 - (if (s.json.has("padBottom")) s.n("padBottom").toFloat() else 8f) / 100) - 20 else h - 190
    private val pen = Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG)
    private var sheets = mutableListOf<android.graphics.Picture>(); private lateinit var c: Canvas; private var y = 0f

    private class Line(val words: List<String>, val last: Boolean, val indent: Float)
    private fun font(face: Typeface, size: Float, color: Int = pen.color) { pen.typeface = face; pen.textSize = size; pen.color = color }
    private fun text(v: String, x: Float, at: Float, align: Paint.Align = Paint.Align.LEFT) { pen.textAlign = align; c.drawText(v, x, at, pen); pen.textAlign = Paint.Align.LEFT }
    private fun center(v: String, at: Float, color: Int) { pen.color = color; text(v, w / 2, at, Paint.Align.CENTER) }
    /** Largest size at which the text still fits on one line. */
    private fun fit(v: String, face: Typeface, size: Float, room: Float) { var z = size; font(face, z); while (pen.measureText(v) > room && z > 16) { z -= 1; pen.textSize = z } }
    private fun contain(d: Drawable, x: Float, at: Float, bw: Float, bh: Float) {
        val iw = d.intrinsicWidth.toFloat(); val ih = d.intrinsicHeight.toFloat(); val k = minOf(bw / iw, bh / ih); val l = x + (bw - iw * k) / 2; val t = at + (bh - ih * k) / 2
        d.setBounds(l.toInt(), t.toInt(), (l + iw * k).toInt(), (t + ih * k).toInt()); d.draw(c)
    }
    private fun box(x: Float, at: Float, bw: Float, bh: Float, color: Int) { pen.color = color; c.drawRect(x, at, x + bw, at + bh, pen) }
    private fun rule(at: Float) { box(92f, at, w - 184, 4f, navy); box(92f, at + 7, w - 184, 2f, gold) }

    private fun wrap(all: String, width: Float): List<Line> = all.split("\n").flatMap { raw ->
        val line = raw.trim()
        if (line.isEmpty()) return@flatMap listOf(Line(emptyList(), true, 0f))
        // Lines such as "১।", "(ক)" or "•" hang under their own first word.
        val indent = Regex("""^(?:[০-৯\d]{1,2}[।.)]|\(?[ক-হ]\)|[•*-])\s+""").find(line)?.let { pen.measureText(it.value.trim() + "  ") } ?: 0f
        val out = mutableListOf<Line>(); var words = mutableListOf<String>()
        fun left() = if (out.isEmpty()) 0f else indent
        for (whole in line.split(Regex("\\s+"))) {
            var word = whole
            if (words.isNotEmpty() && pen.measureText((words + word).joinToString(" ")) > width - left()) { out += Line(words, false, left()); words = mutableListOf() }
            while (pen.measureText(word) > width - indent) { // a long web address is cut rather than running off the paper
                val fits = pen.breakText(word, true, width - indent, null).coerceAtLeast(1)
                out += Line(listOf(word.take(fits)), true, left()); word = word.drop(fits)
            }
            words += word
        }
        out += Line(words, true, left()); out
    }
    private fun write(l: Line, x: Float, width: Float) {
        val line = l.words.joinToString(" "); val left = x + l.indent
        val gap = if (l.last || l.words.size < 3) 0f else (width - l.indent - pen.measureText(line)) / (l.words.size - 1)
        if (gap <= 0f || gap > 26) return text(line, left, y)
        var at = left; val space = pen.measureText(" ")
        for (word in l.words) { text(word, at, y); at += pen.measureText(word) + space + gap }
    }

    private fun page() {
        if (sheets.isNotEmpty()) sheets.last().endRecording()
        val p = android.graphics.Picture(); c = p.beginRecording(w.toInt(), h.toInt()); sheets += p
        box(0f, 0f, w, h, white)
        if (own) { sheet!!.setBounds(0, 0, w.toInt(), h.toInt()); sheet.draw(c); y = h * (if (s.json.has("padTop")) s.n("padTop").toFloat() else 18f) / 100 + 50; return }
        logo.alpha = 13; contain(logo, 370f, 640f, 500f, 500f); logo.alpha = 255
        if (style == "arch") arch(sheets.size == 1) else formal(sheets.size == 1)
    }
    private fun formal(first: Boolean) {
        pen.style = Paint.Style.STROKE; pen.color = navy; pen.strokeWidth = 3f; c.drawRect(38f, 38f, w - 38, h - 38, pen); pen.strokeWidth = 1f; c.drawRect(47f, 47f, w - 47, h - 47, pen); pen.style = Paint.Style.FILL
        if (!first) { font(tiro, 30f); center(name, 118f, navy); rule(142f); y = 215f; return }
        contain(logo, 92f, 92f, 150f, 150f)
        val room = w - 510; fit(name, tiro, 60f, room); center(name, 142f, navy)
        real(s.s("nameEn")).let { if (it.isNotEmpty()) { fit(it, bold, 27f, room); center(it, 184f, gold) } }
        real(s.s("address")).let { if (it.isNotEmpty()) { fit(it, hind, 25f, room); center(it, 220f, ink) } }
        font(hind, 23f); center(facts, 254f, soft); rule(280f); y = 350f
    }
    private fun arch(first: Boolean) {
        val top = if (first) 250f else 96f
        box(0f, 0f, w, top, navy)
        val veranda = Path(); var x = 0f
        while (x < w) { veranda.apply { moveTo(x, top - 2); lineTo(x + 62, top - 2); lineTo(x + 62, top + 44); lineTo(x + 56, top + 44); lineTo(x + 56, top + 32); arcTo(RectF(x + 6, top + 7, x + 56, top + 57), 0f, -180f); lineTo(x + 6, top + 44); lineTo(x, top + 44); close() }; x += 62 }
        c.drawPath(veranda, pen)
        if (!first) { font(tiro, 34f); center(name, 62f, white); y = 225f; return }
        pen.color = white; c.drawPath(Path().apply { moveTo(side - 20, 226f); lineTo(side - 20, 118f); arcTo(RectF(side - 20, 30f, side + 156, 206f), 180f, 180f); lineTo(side + 156, 226f); close() }, pen)
        contain(logo, side - 4, 56f, 144f, 144f)
        val left = side + 200; val room = w - left - 90
        fit(name, tiro, 60f, room); pen.color = white; text(name, left, 100f)
        real(s.s("nameEn")).let { if (it.isNotEmpty()) { fit(it, bold, 27f, room); pen.color = 0xFFFFD681.toInt(); text(it, left, 142f) } }
        font(hind, 24f, 0xFFDBE8F3.toInt()); text(real(s.s("address")), left, 179f); text(facts, left, 212f); y = 372f
    }

    val pages get() = sheets.size
    init { compose() }
    private fun compose() {
        val width = w - side * 2
        page(); font(hind, 27f, ink)
        n.s("memo").let { if (it.isNotEmpty()) text("স্মারক নং: $it", side, y) }; text("তারিখ: ${bnDate(n.s("date"))}", right, y, Paint.Align.RIGHT); y += 92
        val urgent = n.b("urgent"); val head = (if (urgent) "জরুরি " else "") + n.s("head").ifEmpty { "নোটিশ" }
        font(tiro, 48f); center(head, y, if (urgent) 0xFFA3231F.toInt() else navy); val half = pen.measureText(head) / 2 + 14; c.drawRect(w / 2 - half, y + 20, w / 2 + half, y + 23, pen); y += 92
        font(bold, 31f, ink); val label = "বিষয়: "; val gap = pen.measureText(label) + 8
        wrap(n.s("title"), width - gap).forEachIndexed { i, l -> if (i == 0) text(label, side, y); write(Line(l.words, true, l.indent), side + gap, width - gap); y += 48 }
        y += 26; font(hind, 30f, ink)
        for (l in wrap(onPaper(n.s("body")).trim(), width)) {
            if (l.words.isEmpty()) { y += 24; continue }
            if (y > floor) { page(); font(hind, 30f, ink) }
            write(l, side, width); y += 49
        }
        if (y + 330 > floor + 60) page() // the closing never stands without room for all of it
        y += 180; val mid = right - 170
        font(hind, 25f, soft); text("কলেজ কর্তৃপক্ষ", mid, y + 34, Paint.Align.CENTER); fit(name, hind, 25f, 380f); text(name, mid, y + 68, Paint.Align.CENTER)
        if (link.isNotEmpty()) code()
        sheets.last().endRecording()
    }
    /** Anyone holding a printed copy can check it against the website. Only for notices that are there. */
    private fun code() {
        val code = QRCodeWriter().encode(link, BarcodeFormat.QR_CODE, 0, 0, mapOf(EncodeHintType.MARGIN to 0)); val cell = (128 / code.width).toFloat(); val top = y - 30
        box(side - 12, top - 12, cell * code.width + 24, cell * code.width + 24, white); for (r in 0 until code.width) for (k in 0 until code.width) if (code.get(k, r)) box(side + k * cell, top + r * cell, cell, cell, 0xFF000000.toInt())
        font(hind, 21f, soft); listOf("স্ক্যান করে ওয়েবসাইটে", "আসল নোটিশটি মিলিয়ে নিন").forEachIndexed { i, l -> text(l, side + cell * code.width + 22, top + 50 + i * 30) }
    }
    /** One finished page. The foot comes last, when the number of pages is known. */
    fun draw(canvas: Canvas, i: Int) {
        c = canvas; c.scale(595f / w, 842f / h); c.drawPicture(sheets[i])
        if (style == "arch") { box(0f, h - 74, w, 74f, navy); box(0f, h - 80, w, 6f, gold); fit(reach, hind, 24f, w - 160); center(reach, h - 29, white) }
        else if (!own) { rule(h - 126); fit(reach, hind, 23f, w - 200); center(reach, h - 82, soft) }
        if (sheets.size > 1) { font(hind, 21f, soft); text("পাতা ${bnNum(i + 1)}/${bnNum(sheets.size)}", right, if (own) floor + 40 else h - 142, Paint.Align.RIGHT) }
    }
}
