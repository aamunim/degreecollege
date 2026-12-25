package com.hkadc.app.ui

import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.LocalActivity
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.hkadc.app.R
import com.hkadc.app.data.Prefs

val Hind = FontFamily(Font(R.font.hind_regular), Font(R.font.hind_medium, FontWeight.Medium), Font(R.font.hind_semibold, FontWeight.SemiBold), Font(R.font.hind_semibold, FontWeight.Bold))
val Tiro = FontFamily(Font(R.font.tiro))

/** Colours Material has no name for. */
class Tones(val band: Color, val onBand: Color, val soft: Color, val tile: Color, val good: Color, val bad: Color, val gold: Color)
private val DayTones = Tones(Color(0xFF0F2F57), Color.White, Color(0xFF526477), Color(0xFFE3EEF7), Color(0xFF19693F), Color(0xFFB3222E), Color(0xFFF2A91E))
private val NightTones = Tones(Color(0xFF17375C), Color(0xFFE9F1FA), Color(0xFFA3B5C7), Color(0xFF1C3350), Color(0xFF7FD6A4), Color(0xFFFF9A94), Color(0xFFF2B53C))
val LocalTones = staticCompositionLocalOf { DayTones }
val tones: Tones @Composable get() = LocalTones.current

private val Day = lightColorScheme(
    primary = Color(0xFF0F2F57), onPrimary = Color.White, primaryContainer = Color(0xFFD8E7F5), onPrimaryContainer = Color(0xFF0F2F57), secondary = Color(0xFF1F5FA8), onSecondary = Color.White,
    secondaryContainer = Color(0xFFD8E7F5), onSecondaryContainer = Color(0xFF0F2F57), background = Color(0xFFF4F7FA), onBackground = Color(0xFF1A2738), surface = Color(0xFFF4F7FA), onSurface = Color(0xFF1A2738),
    onSurfaceVariant = Color(0xFF526477), surfaceContainerLowest = Color.White, surfaceContainerLow = Color.White, surfaceContainer = Color.White, surfaceContainerHigh = Color(0xFFE9F1F8), surfaceContainerHighest = Color(0xFFE1ECF5),
    outline = Color(0xFF7D93A8), outlineVariant = Color(0xFFD5E1EB), error = Color(0xFFB3222E),
)
private val Night = darkColorScheme(
    primary = Color(0xFF9CC7F5), onPrimary = Color(0xFF082140), primaryContainer = Color(0xFF1C3B60), onPrimaryContainer = Color(0xFFD5E7FA), secondary = Color(0xFF9CC7F5), onSecondary = Color(0xFF082140),
    secondaryContainer = Color(0xFF234468), onSecondaryContainer = Color(0xFFD5E7FA), background = Color(0xFF0D1A2A), onBackground = Color(0xFFE3EBF3), surface = Color(0xFF0D1A2A), onSurface = Color(0xFFE3EBF3),
    onSurfaceVariant = Color(0xFFA3B5C7), surfaceContainerLowest = Color(0xFF14243A), surfaceContainerLow = Color(0xFF14243A), surfaceContainer = Color(0xFF14243A), surfaceContainerHigh = Color(0xFF1A2F49), surfaceContainerHighest = Color(0xFF223A57),
    outline = Color(0xFF6C87A3), outlineVariant = Color(0xFF2A3F57), error = Color(0xFFFF9A94),
)
// Bangla letters reach higher and lower than Latin ones, hence the generous line heights.
private fun hind(size: Int, line: Int, weight: FontWeight = FontWeight.Normal) = TextStyle(fontFamily = Hind, fontSize = size.sp, lineHeight = line.sp, fontWeight = weight)
private val Type = Typography(
    headlineMedium = TextStyle(fontFamily = Tiro, fontSize = 25.sp, lineHeight = 37.sp), headlineSmall = TextStyle(fontFamily = Tiro, fontSize = 21.sp, lineHeight = 32.sp), titleLarge = TextStyle(fontFamily = Tiro, fontSize = 20.sp, lineHeight = 30.sp),
    titleMedium = hind(16, 25, FontWeight.SemiBold), titleSmall = hind(15, 23, FontWeight.SemiBold), bodyLarge = hind(17, 28), bodyMedium = hind(15, 24), bodySmall = hind(13, 20),
    labelLarge = hind(15, 22, FontWeight.SemiBold), labelMedium = hind(13, 18, FontWeight.Medium), labelSmall = hind(12, 17, FontWeight.Medium),
)

@Composable
fun CollegeTheme(content: @Composable () -> Unit) {
    val dark = when (Prefs.theme) { "dark" -> true; "light" -> false; else -> isSystemInDarkTheme() }
    val activity = LocalActivity.current as? ComponentActivity
    // The top is navy in both themes, so its icons are always light.
    LaunchedEffect(dark) { activity?.enableEdgeToEdge(SystemBarStyle.dark(android.graphics.Color.TRANSPARENT), if (dark) SystemBarStyle.dark(android.graphics.Color.TRANSPARENT) else SystemBarStyle.light(android.graphics.Color.TRANSPARENT, 0x66000000)) }
    val density = LocalDensity.current
    CompositionLocalProvider(LocalTones provides if (dark) NightTones else DayTones, LocalDensity provides Density(density.density, density.fontScale * Prefs.scale)) {
        MaterialTheme(if (dark) Night else Day, shapes = Shapes(small = RoundedCornerShape(8.dp), medium = RoundedCornerShape(14.dp), large = RoundedCornerShape(20.dp)), typography = Type, content = content)
    }
}
