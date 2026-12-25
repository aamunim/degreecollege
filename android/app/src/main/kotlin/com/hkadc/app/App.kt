package com.hkadc.app

import android.app.Application
import android.content.Context
import coil3.ImageLoader
import coil3.PlatformContext
import coil3.SingletonImageLoader
import coil3.disk.DiskCache
import coil3.disk.directory
import coil3.network.okhttp.OkHttpNetworkFetcherFactory
import coil3.request.crossfade
import coil3.svg.SvgDecoder
import com.hkadc.app.data.Cloud
import com.hkadc.app.data.Prefs
import com.hkadc.app.data.Repo
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.IOException
import java.util.concurrent.TimeUnit

class App : Application(), SingletonImageLoader.Factory {
    /** Work that should finish even when its screen is left. */
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val http by lazy { OkHttpClient.Builder().callTimeout(40, TimeUnit.SECONDS).build() }
    lateinit var repo: Repo
    lateinit var cloud: Cloud

    override fun onCreate() {
        super.onCreate()
        Prefs.open(this)
        repo = Repo(filesDir, http, BuildConfig.SITE).apply { openSaved() }
        cloud = Cloud(getSharedPreferences("login", MODE_PRIVATE), filesDir, http, BuildConfig.API_KEY, BuildConfig.PROJECT)
    }
    private val counted = HashSet<String>()
    /** One view for each opening of the app. A failed count must never get in the way of reading. */
    fun countOnce(col: String, id: String) { if (counted.add(id)) scope.launch { runCatching { cloud.countView(col, id) } } }
    val papers by lazy { Papers(this) }
    /** A small file from the website, as it is. */
    suspend fun fetch(url: String): ByteArray = withContext(Dispatchers.IO) { http.newCall(Request.Builder().url(url).build()).execute().use { r -> if (!r.isSuccessful) throw IOException("http ${r.code}"); r.body.bytes() } }
    override fun newImageLoader(context: PlatformContext) = ImageLoader.Builder(context)
        .components { add(OkHttpNetworkFetcherFactory(callFactory = { http })); add(SvgDecoder.Factory()) }
        .diskCache { DiskCache.Builder().directory(cacheDir.resolve("pictures")).maxSizeBytes(80L * 1024 * 1024).build() }
        .crossfade(true).build()
}
val Context.app get() = applicationContext as App
