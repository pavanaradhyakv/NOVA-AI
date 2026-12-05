package com.pavan.novacosmos.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val NovaDarkColorScheme = darkColorScheme(
    primary = Color(0xFF5B6BFF),
    onPrimary = Color.White,
    secondary = Color(0xFF38BDF8),
    onSecondary = Color(0xFF07090F),
    background = Color(0xFF07090F),
    onBackground = Color(0xFFF0F2F8),
    surface = Color(0xFF0F1526),
    onSurface = Color(0xFFF0F2F8),
    surfaceVariant = Color(0xFF161E35),
    onSurfaceVariant = Color(0xFF9AA6C4),
    error = Color(0xFFF43F5E),
    onError = Color.White
)

@Composable
fun NovaCosmosTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = NovaDarkColorScheme,
        content = content
    )
}
