package com.pavan.novacosmos

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.pavan.novacosmos.network.ConnectivityMonitor
import com.pavan.novacosmos.ui.NovaScreen
import com.pavan.novacosmos.ui.theme.NovaCosmosTheme

class MainActivity : ComponentActivity() {

    private lateinit var connectivityMonitor: ConnectivityMonitor
    private var webView: WebView? = null
    private var lastBackPressedAt: Long = 0L

    private var pendingPermissionRequest: PermissionRequest? = null
    private var pendingFileCallback: ValueCallback<Array<Uri>>? = null

    private val mediaPermissionsLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val req = pendingPermissionRequest
        pendingPermissionRequest = null
        if (req == null) return@registerForActivityResult

        val allowedResources = mutableListOf<String>()
        req.resources.forEach { res ->
            when (res) {
                PermissionRequest.RESOURCE_AUDIO_CAPTURE -> {
                    if (grants[Manifest.permission.RECORD_AUDIO] == true ||
                        hasPermission(Manifest.permission.RECORD_AUDIO)
                    ) {
                        allowedResources.add(res)
                    }
                }
                PermissionRequest.RESOURCE_VIDEO_CAPTURE -> {
                    if (grants[Manifest.permission.CAMERA] == true ||
                        hasPermission(Manifest.permission.CAMERA)
                    ) {
                        allowedResources.add(res)
                    }
                }
                else -> allowedResources.add(res)
            }
        }

        if (allowedResources.isNotEmpty()) {
            req.grant(allowedResources.toTypedArray())
        } else {
            req.deny()
            Toast.makeText(
                this,
                "Microphone or camera permission is required for that feature.",
                Toast.LENGTH_SHORT
            ).show()
        }
    }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = pendingFileCallback
        pendingFileCallback = null
        if (callback == null) return@registerForActivityResult

        if (result.resultCode != Activity.RESULT_OK || result.data == null) {
            callback.onReceiveValue(null)
            return@registerForActivityResult
        }

        val data = result.data
        val uris = mutableListOf<Uri>()
        val clipData = data?.clipData
        if (clipData != null && clipData.itemCount > 0) {
            for (i in 0 until clipData.itemCount) {
                clipData.getItemAt(i)?.uri?.let { uris.add(it) }
            }
        } else {
            data?.data?.let { uris.add(it) }
        }
        callback.onReceiveValue(if (uris.isEmpty()) null else uris.toTypedArray())
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)

        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.parseColor("#07090F")),
            navigationBarStyle = SystemBarStyle.dark(Color.parseColor("#07090F"))
        )

        connectivityMonitor = ConnectivityMonitor(this)
        setupBackNavigation()

        val initialUrl = loadSavedServerUrl()

        setContent {
            NovaCosmosTheme {
                val isOnline by connectivityMonitor.isOnline.collectAsState()

                NovaScreen(
                    initialUrl = initialUrl,
                    isOnline = isOnline,
                    onWebViewReady = { wv -> webView = wv },
                    onSaveCustomUrl = { url -> saveServerUrl(url) },
                    onRequestMediaPermissions = { req -> handleWebPermissionRequest(req) },
                    onOpenFileChooser = { cb, params -> launchFileChooser(cb, params) }
                )
            }
        }
    }

    override fun onStart() {
        super.onStart()
        connectivityMonitor.start()
    }

    override fun onResume() {
        super.onResume()
        webView?.onResume()
        webView?.resumeTimers()
    }

    override fun onPause() {
        webView?.onPause()
        webView?.pauseTimers()
        super.onPause()
    }

    override fun onStop() {
        connectivityMonitor.stop()
        super.onStop()
    }

    override fun onDestroy() {
        pendingFileCallback?.onReceiveValue(null)
        pendingFileCallback = null
        pendingPermissionRequest?.deny()
        pendingPermissionRequest = null
        webView?.apply {
            stopLoading()
            destroy()
        }
        webView = null
        super.onDestroy()
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val wv = webView
                if (wv != null && wv.canGoBack()) {
                    wv.goBack()
                    return
                }
                val now = System.currentTimeMillis()
                if (now - lastBackPressedAt < 2000L) {
                    finish()
                } else {
                    lastBackPressedAt = now
                    Toast.makeText(
                        this@MainActivity,
                        "Press back again to exit Nova",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        })
    }

    private fun handleWebPermissionRequest(request: PermissionRequest) {
        val needed = mutableListOf<String>()
        request.resources.forEach { res ->
            if (res == PermissionRequest.RESOURCE_AUDIO_CAPTURE &&
                !hasPermission(Manifest.permission.RECORD_AUDIO)
            ) {
                needed.add(Manifest.permission.RECORD_AUDIO)
            }
            if (res == PermissionRequest.RESOURCE_VIDEO_CAPTURE &&
                !hasPermission(Manifest.permission.CAMERA)
            ) {
                needed.add(Manifest.permission.CAMERA)
            }
        }

        if (needed.isEmpty()) {
            request.grant(request.resources)
        } else {
            pendingPermissionRequest?.deny()
            pendingPermissionRequest = request
            mediaPermissionsLauncher.launch(needed.toTypedArray())
        }
    }

    private fun launchFileChooser(
        filePathCallback: ValueCallback<Array<Uri>>,
        fileChooserParams: WebChromeClient.FileChooserParams
    ): Boolean {
        pendingFileCallback?.onReceiveValue(null)
        pendingFileCallback = filePathCallback

        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            putExtra(
                Intent.EXTRA_ALLOW_MULTIPLE,
                fileChooserParams.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE
            )
        }

        return runCatching {
            fileChooserLauncher.launch(Intent.createChooser(intent, "Select file for Nova"))
            true
        }.getOrElse {
            pendingFileCallback?.onReceiveValue(null)
            pendingFileCallback = null
            false
        }
    }

    private fun hasPermission(permission: String): Boolean {
        return ContextCompat.checkSelfPermission(this, permission) ==
            PackageManager.PERMISSION_GRANTED
    }

    private fun loadSavedServerUrl(): String {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val saved = prefs.getString(KEY_SERVER_URL, null)
        return if (!saved.isNullOrBlank()) saved else BuildConfig.NOVA_APP_URL
    }

    private fun saveServerUrl(url: String) {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putString(KEY_SERVER_URL, url).apply()
    }

    companion object {
        private const val PREFS_NAME = "nova_cosmos_android_prefs"
        private const val KEY_SERVER_URL = "server_url"
    }
}
