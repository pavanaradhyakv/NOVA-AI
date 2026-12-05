package com.pavan.novacosmos

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.MediaStore
import android.util.Base64
import android.webkit.JavascriptInterface
import android.widget.Toast
import java.io.File
import java.io.FileOutputStream

/**
 * Native Android bridge exposed to Nova WebView as `window.NovaAndroid`.
 * Supports native Android Share Sheet, saving exported PNG/Markdown/JSON files to Downloads,
 * and subtle haptic feedback.
 */
class NovaAndroidBridge(private val context: Context) {
    private val mainHandler = Handler(Looper.getMainLooper())

    @JavascriptInterface
    fun isAndroidApp(): Boolean = true

    @JavascriptInterface
    fun getAppVersion(): String = BuildConfig.VERSION_NAME

    @JavascriptInterface
    fun shareText(title: String, text: String) {
        val safeText = text.take(24_000)
        if (safeText.isBlank()) return
        mainHandler.post {
            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_SUBJECT, title.ifBlank { "Nova · Cosmos Space Touch" })
                putExtra(Intent.EXTRA_TEXT, safeText)
            }
            val chooser = Intent.createChooser(sendIntent, "Share via")
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(chooser)
        }
    }

    @JavascriptInterface
    fun saveBase64File(filename: String, mimeType: String, base64Data: String): Boolean {
        val cleanName = filename.replace(Regex("[^A-Za-z0-9._-]"), "_").ifBlank { "nova-export.txt" }
        val cleanBase64 = base64Data.substringAfter(",", base64Data)
        return try {
            val bytes = Base64.decode(cleanBase64, Base64.DEFAULT)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, cleanName)
                    put(MediaStore.Downloads.MIME_TYPE, mimeType.ifBlank { "application/octet-stream" })
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/NovaCosmos")
                }
                val resolver = context.contentResolver
                val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    ?: return false
                resolver.openOutputStream(uri)?.use { out ->
                    out.write(bytes)
                }
            } else {
                @Suppress("DEPRECATION")
                val dir = File(
                    Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
                    "NovaCosmos"
                )
                if (!dir.exists()) dir.mkdirs()
                FileOutputStream(File(dir, cleanName)).use { out ->
                    out.write(bytes)
                }
            }
            mainHandler.post {
                Toast.makeText(context, "Saved $cleanName to Downloads/NovaCosmos", Toast.LENGTH_SHORT).show()
            }
            true
        } catch (_: Exception) {
            mainHandler.post {
                Toast.makeText(context, "Could not save $cleanName", Toast.LENGTH_SHORT).show()
            }
            false
        }
    }

    @JavascriptInterface
    fun hapticTick() {
        mainHandler.post {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    val manager = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
                    manager.defaultVibrator.vibrate(
                        VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK)
                    )
                } else {
                    @Suppress("DEPRECATION")
                    val vibrator = context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
                    vibrator.vibrate(VibrationEffect.createOneShot(18, VibrationEffect.DEFAULT_AMPLITUDE))
                }
            } catch (_: Exception) {
                // ignore if device has no vibrator
            }
        }
    }
}
