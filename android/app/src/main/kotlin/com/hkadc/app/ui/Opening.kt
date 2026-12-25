package com.hkadc.app.ui

import android.provider.Settings
import androidx.compose.animation.core.*
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.*
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.hkadc.app.App
import com.hkadc.app.R
import kotlin.math.PI
import kotlin.math.sin
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** The college seal from its parts; [part] may move each one. */
@Composable
fun Seal(size: Dp, modifier: Modifier = Modifier, part: (Int) -> Modifier = { Modifier }) = Box(modifier.size(size)) {
    PARTS.forEach { Image(painterResource(it), null, Modifier.fillMaxSize().then(part(it))) }
}
private val PARTS = listOf(R.drawable.seal_disc, R.drawable.seal_door, R.drawable.seal_sun, R.drawable.seal_rays, R.drawable.seal_left, R.drawable.seal_right, R.drawable.seal_waves, R.drawable.seal_top, R.drawable.seal_bottom, R.drawable.seal_stars)
private val Pop = CubicBezierEasing(.3f, 1.4f, .5f, 1f)

/** Once per start: the book opens, the sun rises behind it, and the name comes round the ring. A tap skips it. */
@Composable
fun Opening(app: App) {
    var over by remember { mutableStateOf(app.opened) }; if (over) return
    val context = LocalContext.current; val time = remember { Animatable(0f) }; val leave = remember { Animatable(1f) }; val scope = rememberCoroutineScope()
    suspend fun finish() { app.opened = true; leave.animateTo(0f, tween(260)); over = true }
    LaunchedEffect(Unit) {
        // People who turned animations off in the phone go straight in.
        if (Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f) { app.opened = true; over = true; return@LaunchedEffect }
        time.animateTo(1f, tween(1900, easing = LinearEasing)); delay(350); finish()
    }
    /** How far the piece between these moments has come. */
    fun at(from: Float, to: Float, easing: Easing = FastOutSlowInEasing) = easing.transform(((time.value - from) / (to - from)).coerceIn(0f, 1f))
    fun shown(from: Float) = ((time.value - from) / .08f).coerceIn(0f, 1f)
    Column(Modifier.fillMaxSize().graphicsLayer { alpha = leave.value }.background(Color(0xFF0F2F57)).pointerInput(Unit) { detectTapGestures { scope.launch { finish() } } }, Arrangement.Center, Alignment.CenterHorizontally) {
        Seal(264.dp) { id -> Modifier.graphicsLayer { when (id) {
            R.drawable.seal_disc -> { alpha = shown(0f); val s = .6f + .4f * at(0f, .24f, Pop); scaleX = s; scaleY = s }
            R.drawable.seal_door -> { alpha = shown(.12f); transformOrigin = TransformOrigin(.5f, .63f); scaleY = at(.12f, .32f) }
            R.drawable.seal_left, R.drawable.seal_right -> { alpha = shown(.24f); scaleX = at(.24f, .48f, Pop) }
            R.drawable.seal_sun -> { alpha = shown(.4f); translationY = size.height * .11f * (1 - at(.4f, .64f)) }
            R.drawable.seal_rays -> { alpha = shown(.6f); transformOrigin = TransformOrigin(.5f, .512f); val s = .5f + .5f * at(.6f, .78f, Pop); scaleX = s; scaleY = s }
            R.drawable.seal_waves -> { alpha = shown(.34f); translationX = size.width * .014f * sin(time.value * 5 * PI.toFloat()) * (1 - time.value) }
            R.drawable.seal_top -> { alpha = at(.36f, .6f); rotationZ = -70 * (1 - at(.36f, .8f)) }
            R.drawable.seal_bottom -> { alpha = at(.42f, .66f); rotationZ = -70 * (1 - at(.42f, .84f)) }
            else -> { alpha = shown(.8f) }
        } } }
        Text("My HKADC", Modifier.padding(top = 26.dp).graphicsLayer { alpha = at(.72f, .92f); translationY = 18.dp.toPx() * (1 - at(.72f, .95f)) }, Color.White, fontFamily = Tiro, fontSize = 30.sp)
    }
}
