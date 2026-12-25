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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.hkadc.app.data.Cloud
import com.hkadc.app.data.Desk
import com.hkadc.app.data.Prefs
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.IOException
import java.util.concurrent.TimeUnit

class App : Application(), SingletonImageLoader.Factory {
    /** Work that should finish even when its screen is left. */
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val http by lazy { OkHttpClient.Builder().callTimeout(90, TimeUnit.SECONDS).build() }
    lateinit var cloud: Cloud
    lateinit var desk: Desk
    /** Proves that the person holding the phone may use it; replaced in tests. */
    var prover: Prover = Finger()
    /** Proven since the app was last away for long. Lost with the app itself, so a fresh start asks again. */
    var unlocked by mutableStateOf(false)
    var leftAt = 0L
    /** The opening screen has been shown since the app started. */
    var opened by mutableStateOf(false)
    val media by lazy { Media(this) }

    override fun onCreate() {
        super.onCreate()
        Prefs.open(this)
        cloud = Cloud(getSharedPreferences("login", MODE_PRIVATE), http, BuildConfig.API_KEY, BuildConfig.PROJECT)
        if (BuildConfig.FIRE.isNotEmpty()) cloud = Cloud(getSharedPreferences("login", MODE_PRIVATE), http, "k", BuildConfig.PROJECT, "${BuildConfig.FIRE}:9099/identitytoolkit.googleapis.com", "${BuildConfig.FIRE}:9099/securetoken.googleapis.com", "${BuildConfig.FIRE}:8080")
        desk = Desk(cloud, BuildConfig.SITE)
    }
    val papers by lazy { Papers(this) }
    /** A file from the web, as it is. */
    suspend fun fetch(url: String): ByteArray = withContext(Dispatchers.IO) { http.newCall(Request.Builder().url(url).build()).execute().use { r -> if (!r.isSuccessful) throw IOException("http ${r.code}"); r.body.bytes() } }
    override fun newImageLoader(context: PlatformContext) = ImageLoader.Builder(context)
        .components { add(OkHttpNetworkFetcherFactory(callFactory = { http })); add(SvgDecoder.Factory()) }
        .diskCache { DiskCache.Builder().directory(cacheDir.resolve("pictures")).maxSizeBytes(80L * 1024 * 1024).build() }
        .crossfade(true).build()
}
val Context.app get() = applicationContext as App
