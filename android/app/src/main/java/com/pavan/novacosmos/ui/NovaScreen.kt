package com.pavan.novacosmos.ui

import android.net.Uri
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.WifiOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.pavan.novacosmos.webview.NovaWebViewFactory
import com.pavan.novacosmos.webview.WebViewCallbacks

@Composable
fun NovaScreen(
    initialUrl: String,
    isOnline: Boolean,
    onWebViewReady: (WebView) -> Unit,
    onSaveCustomUrl: (String) -> Unit,
    onRequestMediaPermissions: (PermissionRequest) -> Unit,
    onOpenFileChooser: (
        filePathCallback: ValueCallback<Array<Uri>>,
        fileChooserParams: WebChromeClient.FileChooserParams
    ) -> Boolean
) {
    val context = LocalContext.current
    val hasOfflineBundle = remember { NovaWebViewFactory.hasBundledOfflineAssets(context) }

    var webViewRef by remember { mutableStateOf<WebView?>(null) }
    var loadProgress by remember { mutableIntStateOf(0) }
    var isLoading by remember { mutableStateOf(true) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var isOfflineMode by remember { mutableStateOf(false) }
    var serverUrlInput by remember(initialUrl) { mutableStateOf(initialUrl) }
    var activeUrl by remember(initialUrl) { mutableStateOf(initialUrl) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .systemBarsPadding()
            .imePadding()
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // Non-intrusive connectivity banner when smartphone goes offline or returns online during Offline Mode
            AnimatedVisibility(visible = !isOnline || isOfflineMode) {
                Surface(
                    color = Color(0xFF1A1F38),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(
                                imageVector = if (isOnline) Icons.Rounded.Refresh else Icons.Rounded.WifiOff,
                                contentDescription = if (isOnline) "Online" else "Offline",
                                tint = Color(0xFF38BDF8),
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = when {
                                    isOfflineMode && isOnline -> "Connection restored · Viewing Offline Mode"
                                    isOfflineMode -> "Offline Mode · Local tools & cached AI Edge"
                                    else -> "No internet connection"
                                },
                                color = Color(0xFFE2E8F0),
                                fontSize = 12.sp,
                                maxLines = 1
                            )
                        }

                        if (!isOfflineMode && hasOfflineBundle) {
                            OutlinedButton(
                                onClick = {
                                    isOfflineMode = true
                                    errorMessage = null
                                    webViewRef?.loadUrl(NovaWebViewFactory.OFFLINE_ASSETS_URL)
                                },
                                shape = RoundedCornerShape(10.dp)
                            ) {
                                Text("Offline Mode", fontSize = 11.sp)
                            }
                        } else if (isOfflineMode && isOnline) {
                            OutlinedButton(
                                onClick = {
                                    isOfflineMode = false
                                    errorMessage = null
                                    isLoading = true
                                    webViewRef?.loadUrl(activeUrl)
                                },
                                shape = RoundedCornerShape(10.dp)
                            ) {
                                Text("Go Online", fontSize = 11.sp)
                            }
                        }
                    }
                }
            }

            // Smooth top loading bar while page or navigation loads
            if (isLoading && loadProgress in 1..99) {
                LinearProgressIndicator(
                    progress = { loadProgress / 100f },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(3.dp),
                    color = MaterialTheme.colorScheme.primary,
                    trackColor = Color(0xFF161E35)
                )
            }

            // Full-featured Nova WebView preserving 100% of existing features & UI
            Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                AndroidView(
                    modifier = Modifier.fillMaxSize(),
                    factory = { ctx ->
                        NovaWebViewFactory.create(
                            context = ctx,
                            getPrimaryBaseUrl = { activeUrl },
                            callbacks = WebViewCallbacks(
                                onProgressChanged = { p -> loadProgress = p },
                                onPageStarted = {
                                    isLoading = true
                                    errorMessage = null
                                },
                                onPageFinished = {
                                    isLoading = false
                                    loadProgress = 100
                                },
                                onError = { msg ->
                                    isLoading = false
                                    errorMessage = msg
                                },
                                onRequestMediaPermissions = onRequestMediaPermissions,
                                onOpenFileChooser = onOpenFileChooser
                            )
                        ).also { wv ->
                            webViewRef = wv
                            onWebViewReady(wv)
                            if (!isOnline && hasOfflineBundle) {
                                isOfflineMode = true
                                wv.loadUrl(NovaWebViewFactory.OFFLINE_ASSETS_URL)
                            } else {
                                isOfflineMode = false
                                wv.loadUrl(activeUrl)
                            }
                        }
                    }
                )

                // Clean native error & recovery overlay (replaces raw WebView error pages)
                if (errorMessage != null) {
                    Surface(
                        color = MaterialTheme.colorScheme.background,
                        modifier = Modifier.fillMaxSize()
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(24.dp),
                            verticalArrangement = Arrangement.Center,
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.CloudOff,
                                contentDescription = "Connection Error",
                                tint = MaterialTheme.colorScheme.secondary,
                                modifier = Modifier.size(56.dp)
                            )
                            Spacer(modifier = Modifier.height(16.dp))
                            Text(
                                text = "Unable to connect to Nova",
                                fontSize = 20.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White,
                                textAlign = TextAlign.Center
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            Text(
                                text = errorMessage.orEmpty(),
                                fontSize = 13.sp,
                                color = Color(0xFF9AA6C4),
                                textAlign = TextAlign.Center
                            )

                            Spacer(modifier = Modifier.height(20.dp))

                            OutlinedTextField(
                                value = serverUrlInput,
                                onValueChange = { serverUrlInput = it },
                                label = { Text("Nova Server URL") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )

                            Spacer(modifier = Modifier.height(16.dp))

                            Row(
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Button(
                                    onClick = {
                                        val cleaned = serverUrlInput.trim()
                                        if (cleaned.startsWith("http://") || cleaned.startsWith("https://")) {
                                            activeUrl = cleaned
                                            onSaveCustomUrl(cleaned)
                                        }
                                        isOfflineMode = false
                                        errorMessage = null
                                        isLoading = true
                                        webViewRef?.loadUrl(activeUrl)
                                    },
                                    modifier = Modifier.weight(1f),
                                    shape = RoundedCornerShape(12.dp),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = MaterialTheme.colorScheme.primary
                                    )
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Refresh,
                                        contentDescription = null,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(modifier = Modifier.size(6.dp))
                                    Text("Retry Online")
                                }

                                if (hasOfflineBundle) {
                                    OutlinedButton(
                                        onClick = {
                                            isOfflineMode = true
                                            errorMessage = null
                                            isLoading = true
                                            webViewRef?.loadUrl(NovaWebViewFactory.OFFLINE_ASSETS_URL)
                                        },
                                        modifier = Modifier.weight(1f),
                                        shape = RoundedCornerShape(12.dp)
                                    ) {
                                        Text("Offline Mode")
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
