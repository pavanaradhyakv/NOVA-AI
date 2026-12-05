package com.pavan.novacosmos.webview

import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.os.Environment
import android.webkit.CookieManager
import android.webkit.PermissionRequest
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.webkit.WebViewAssetLoader
import com.pavan.novacosmos.BuildConfig

data class WebViewCallbacks(
    val onProgressChanged: (Int) -> Unit,
    val onPageStarted: () -> Unit,
    val onPageFinished: () -> Unit,
    val onError: (String) -> Unit,
    val onRequestMediaPermissions: (PermissionRequest) -> Unit,
    val onOpenFileChooser: (
        filePathCallback: ValueCallback<Array<Uri>>,
        fileChooserParams: WebChromeClient.FileChooserParams
    ) -> Boolean
)

object NovaWebViewFactory {

    const val OFFLINE_ASSETS_URL = "https://appassets.androidplatform.net/assets/www/index.html"

    /**
     * Intercepts client-side blob:/data: anchor downloads (PNGs from Creative Studio,
     * Markdown chat exports, Code Lab files) and routes them cleanly to NovaAndroidBridge.
     */
    private val BLOB_DOWNLOAD_SHIM = """
        (function() {
          if (window.__novaAndroidDownloadShim) return;
          window.__novaAndroidDownloadShim = true;
          document.addEventListener('click', function(e) {
            var a = e.target && e.target.closest ? e.target.closest('a[download]') : null;
            if (!a || !window.NovaAndroid) return;
            var href = a.getAttribute('href') || '';
            var filename = a.getAttribute('download') || 'nova-export.bin';
            if (href.indexOf('data:') === 0) {
              e.preventDefault();
              var mimeMatch = href.match(/^data:([^;]+);/);
              window.NovaAndroid.saveBase64File(href, filename, mimeMatch ? mimeMatch[1] : 'application/octet-stream');
            } else if (href.indexOf('blob:') === 0) {
              e.preventDefault();
              fetch(href).then(function(r) { return r.blob(); }).then(function(blob) {
                var reader = new FileReader();
                reader.onloadend = function() {
                  if (typeof reader.result === 'string') {
                    window.NovaAndroid.saveBase64File(reader.result, filename, blob.type || 'application/octet-stream');
                  }
                };
                reader.readAsDataURL(blob);
              }).catch(function() {});
            }
          }, true);
        })();
    """.trimIndent()

    fun hasBundledOfflineAssets(context: Context): Boolean {
        return runCatching {
            context.assets.open("www/index.html").use { true }
        }.getOrDefault(false)
    }

    @SuppressLint("SetJavaScriptEnabled")
    fun create(
        context: Context,
        getPrimaryBaseUrl: () -> String,
        callbacks: WebViewCallbacks
    ): WebView {
        if (BuildConfig.DEBUG) {
            WebView.setWebContentsDebuggingEnabled(true)
        }

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context))
            .build()

        return WebView(context).apply {
            setBackgroundColor(Color.parseColor("#07090F"))

            CookieManager.getInstance().setAcceptCookie(true)
            CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                mediaPlaybackRequiresUserGesture = false
                allowFileAccess = false
                allowContentAccess = true
                javaScriptCanOpenWindowsAutomatically = false
                setSupportMultipleWindows(false)
                useWideViewPort = true
                loadWithOverviewMode = true
                builtInZoomControls = false
                displayZoomControls = false
                cacheMode = WebSettings.LOAD_DEFAULT
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                userAgentString = "$userAgentString NovaCosmosAndroid/${BuildConfig.VERSION_NAME}"
            }

            addJavascriptInterface(NovaAndroidBridge(context), "NovaAndroid")

            setDownloadListener { url, userAgent, contentDisposition, mimetype, _ ->
                if (url.startsWith("http://") || url.startsWith("https://")) {
                    runCatching {
                        val filename = URLUtil.guessFileName(url, contentDisposition, mimetype)
                        val request = DownloadManager.Request(Uri.parse(url)).apply {
                            setMimeType(mimetype)
                            addRequestHeader("User-Agent", userAgent)
                            val cookies = CookieManager.getInstance().getCookie(url)
                            if (!cookies.isNullOrEmpty()) {
                                addRequestHeader("Cookie", cookies)
                            }
                            setTitle(filename)
                            setDescription("Downloading via Nova Cosmos")
                            setNotificationVisibility(
                                DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED
                            )
                            setDestinationInExternalPublicDir(
                                Environment.DIRECTORY_DOWNLOADS,
                                filename
                            )
                        }
                        val dm = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
                        dm.enqueue(request)
                        Toast.makeText(context, "Downloading $filename…", Toast.LENGTH_SHORT).show()
                    }.onFailure {
                        Toast.makeText(context, "Unable to start download.", Toast.LENGTH_SHORT).show()
                    }
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onProgressChanged(view: WebView?, newProgress: Int) {
                    callbacks.onProgressChanged(newProgress)
                }

                override fun onPermissionRequest(request: PermissionRequest?) {
                    if (request == null) return
                    callbacks.onRequestMediaPermissions(request)
                }

                override fun onShowFileChooser(
                    webView: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    if (filePathCallback == null || fileChooserParams == null) return false
                    return callbacks.onOpenFileChooser(filePathCallback, fileChooserParams)
                }
            }

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView?,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    if (request.url.host == "appassets.androidplatform.net") {
                        return assetLoader.shouldInterceptRequest(request.url)
                    }
                    return super.shouldInterceptRequest(view, request)
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest
                ): Boolean {
                    val uri = request.url
                    val scheme = uri.scheme?.lowercase().orEmpty()
                    if (scheme == "http" || scheme == "https") {
                        val primaryHost = runCatching {
                            Uri.parse(getPrimaryBaseUrl()).host.orEmpty()
                        }.getOrDefault("")
                        val host = uri.host.orEmpty()
                        val isInternal =
                            (primaryHost.isNotEmpty() && host == primaryHost) ||
                                host == "appassets.androidplatform.net" ||
                                host == "localhost" ||
                                host == "10.0.2.2" ||
                                host == "127.0.0.1"
                        if (isInternal) {
                            return false
                        }
                    }
                    // Open external websites, mailto:, tel:, Play Store links cleanly in Android system apps
                    runCatching {
                        val externalIntent = Intent(Intent.ACTION_VIEW, uri).apply {
                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        }
                        context.startActivity(externalIntent)
                    }
                    return true
                }

                override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                    callbacks.onPageStarted()
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    view?.evaluateJavascript(BLOB_DOWNLOAD_SHIM, null)
                    callbacks.onPageFinished()
                }

                override fun onReceivedError(
                    view: WebView?,
                    request: WebResourceRequest?,
                    error: WebResourceError?
                ) {
                    if (request?.isForMainFrame == true) {
                        val description = error?.description?.toString()
                            ?: "Unable to reach Nova server. Check your internet connection."
                        callbacks.onError(description)
                    }
                }
            }
        }
    }
}
