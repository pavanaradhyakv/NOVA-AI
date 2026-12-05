# Keep JavaScript Bridge methods exposed to Nova WebView
-keepclassmembers class com.pavan.novacosmos.webview.NovaAndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
-keepattributes *Annotation*

# Preserve WebView & WebKit asset loader classes
-keep class androidx.webkit.** { *; }
