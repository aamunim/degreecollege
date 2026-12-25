package com.hkadc.app

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.net.Uri
import android.provider.OpenableColumns
import android.util.Base64
import androidx.core.content.FileProvider
import androidx.exifinterface.media.ExifInterface
import com.hkadc.app.data.num
import com.hkadc.app.data.t
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File

private const val MAX_FILE = 3 * 1024 * 1024
/** A file that will not do, with the reason to show. */
class Refused(val why: String) : Exception(why)

/** Pictures and files from the camera or the phone, made small enough for the database. */
class Media(private val app: Context) {
    /** A fresh place for the camera to put a photo. */
    fun shot(): Uri { val dir = File(app.cacheDir, "shots").apply { mkdirs() }; dir.listFiles()?.filter { System.currentTimeMillis() - it.lastModified() > 86_400_000 }?.forEach { it.delete() }; return FileProvider.getUriForFile(app, "${app.packageName}.files", File(dir, "photo-${System.currentTimeMillis()}.jpg")) }
    private fun bytes(uri: Uri) = app.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: throw Refused(t("ফাইলটি পড়া যায়নি।", "The file could not be read."))

    private fun open(data: ByteArray, side: Int): Bitmap {
        val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }; BitmapFactory.decodeByteArray(data, 0, data.size, size)
        if (size.outWidth <= 0) throw Refused(t("ছবিটি খোলা যায়নি। অন্য একটি দিন।", "That picture could not be opened. Try another."))
        val raw = BitmapFactory.decodeByteArray(data, 0, data.size, BitmapFactory.Options().apply { inSampleSize = Integer.highestOneBit(maxOf(1, maxOf(size.outWidth, size.outHeight) / side)) }) ?: throw Refused(t("ছবিটি খোলা যায়নি। অন্য একটি দিন।", "That picture could not be opened. Try another."))
        val turn = runCatching { ExifInterface(data.inputStream()).rotationDegrees }.getOrDefault(0)
        return if (turn == 0) raw else Bitmap.createBitmap(raw, 0, 0, raw.width, raw.height, Matrix().apply { postRotate(turn.toFloat()) }, true)
    }
    /** As a JPEG data URL of at most [max] characters. */
    private fun small(from: Bitmap, side: Int, max: Int): String {
        var k = minOf(1f, side.toFloat() / maxOf(from.width, from.height))
        while (true) {
            val to = Bitmap.createBitmap(maxOf(1, (from.width * k).toInt()), maxOf(1, (from.height * k).toInt()), Bitmap.Config.ARGB_8888)
            Canvas(to).apply { drawColor(Color.WHITE); drawBitmap(from, null, android.graphics.Rect(0, 0, to.width, to.height), Paint(Paint.FILTER_BITMAP_FLAG)) }
            val url = jpeg(to, 78); if (url.length <= max) return url
            k *= .8f
        }
    }
    /** The small copy for lists, and the large one when it is wanted. */
    suspend fun picture(uri: Uri, side: Int, max: Int, full: Boolean): Pair<String, String> = picture(withContext(Dispatchers.IO) { bytes(uri) }, side, max, full)
    suspend fun picture(data: ByteArray, side: Int, max: Int, full: Boolean): Pair<String, String> = withContext(Dispatchers.Default) { val b = open(data, if (full) 1600 else side); small(b, side, max) to if (full) small(b, 1600, 300_000) else "" }
    suspend fun large(uri: Uri) = withContext(Dispatchers.Default) { small(open(bytes(uri), 1600), 1600, 300_000) }

    /** An attachment as the website keeps it, with its contents still in `data`. */
    suspend fun file(uri: Uri): JSONObject = withContext(Dispatchers.IO) {
        var name = if (uri.scheme == "file") uri.lastPathSegment.orEmpty() else ""
        runCatching { app.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) name = it.getString(0).orEmpty() } }
        name = name.replace(Regex("\\.(pdf|jpe?g|png|webp|heic)$", RegexOption.IGNORE_CASE), "").replace(Regex("[\\\\/:*?\"<>|\\n]+"), " ").trim().take(60)
        if (Regex("^(photo-|IMG|PXL|DSC|\\d)").containsMatchIn(name)) name = "" // what cameras call things says nothing to a reader
        val data = bytes(uri)
        if (String(data, 0, minOf(1024, data.size), Charsets.ISO_8859_1).contains("%PDF-")) {
            if (data.size > MAX_FILE) throw Refused(t("PDF-টি ${num(3)} MB-এর বড়। গুগল ড্রাইভে রেখে লিংক দিন।", "The PDF is larger than 3 MB. Put it on Google Drive and add the link."))
            JSONObject().put("name", name).put("url", "").put("kind", "pdf").put("size", data.size).put("data", "data:application/pdf;base64," + Base64.encodeToString(data, Base64.NO_WRAP))
        } else {
            val url = try { small(open(data, 2000), 2000, 880_000) } catch (_: Refused) { throw Refused(t("শুধু PDF বা ছবি দেওয়া যায়।", "Only a PDF or a picture will do.")) }
            JSONObject().put("name", name).put("url", "").put("kind", "image").put("size", url.length * 3 / 4).put("data", url)
        }
    }
    companion object { fun jpeg(b: Bitmap, quality: Int): String { val out = ByteArrayOutputStream(); b.compress(Bitmap.CompressFormat.JPEG, quality, out); return "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP) } }
}
