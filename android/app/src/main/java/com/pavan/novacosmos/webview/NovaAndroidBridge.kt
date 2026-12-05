package com.pavan.novacosmos.webview

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.util.Base64
import android.webkit.JavascriptInterface
import android.widget.Toast
import com.pavan.novacosmos.BuildConfig
import java.io.File
import java.io.FileOutputStream

/**
 * Native JavaScript bridge enabling Nova web exports (PNG, Markdown, JSON, source code)
 * and native Android sharing from inside WebView.
 */
class NovaAndroidBridge(private val context: Context) {

    private val mainHandler = Handler(Looper.getMainLooper())

    @JavascriptInterface
    fun isAndroidApp(): Boolean = true

    @JavascriptInterface
    fun getAppVersion(): String = BuildConfig.VERSION_NAME

    @JavascriptInterface
    fun shareText(title: String, text: String) {
        if (text.isBlank()) return
        mainHandler.post {
            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_SUBJECT, title.ifBlank { "Nova Cosmos" })
                putExtra(Intent.EXTRA_TEXT, text)
            }
            val chooser = Intent.createChooser(sendIntent, "Share via")
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            runCatching { context.startActivity(chooser) }
        }
    }

    /**
     * Saves a base64-encoded file (from blob:/data: downloads in Creative Studio, Code Lab, or Chat Export)
     * directly into the user's Android Downloads folder.
     */
    @JavascriptInterface
    fun saveBase64File(base64Payload: String, rawFilename: String, rawMimeType: String) {
        val cleanName = rawFilename
            .replace(Regex("[^A-Za-z0-9._\\- ]"), "_")
            .ifBlank { "nova-export-${System.currentTimeMillis()}.bin" }
        val mime = rawMimeType.ifBlank { "application/octet-stream" }

        val pureBase64 = base64Payload.substringAfter(",", base64Payload)
        val bytes = runCatching { Base64.decode(pureBase64, Base64.DEFAULT) }.getOrNull()
        if (bytes == null || bytes.isEmpty()) {
            showToast("Download failed: invalid file data.")
            return
        }

        val savedOk = runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, cleanName)
                    put(MediaStore.Downloads.MIME_TYPE, mime)
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                    put(MediaStore.Downloads.IS_PENDING, 1)
                }
                val resolver = context.contentResolver
                val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    ?: return@runCatching false
                resolver.openOutputStream(uri)?.use { out ->
                    out.write(bytes)
                } ?: return@runCatching false
                values.clear()
                values.put(MediaStore.Downloads.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
                true
            } else {
                @Suppress("DEPRECATION")
                val dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                if (!dir.exists()) dir.mkdirs()
                val outFile = File(dir, cleanName)
                FileOutputStream(outFile).use { it.write(bytes) }
                true
            }
        }.getOrDefault(false)

        showToast(if (savedOk) "Saved to Downloads: $cleanName" else "Could not save $cleanName")
    }

    private fun showToast(message: String) {
        mainHandler.post {
            Toast.makeText(context, message, Toast.LENGTH_SHORT).show()
        }
    }
}
