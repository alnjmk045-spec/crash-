# Keep the JavaScript bridge methods reachable from the WebView.
-keepclassmembers class com.fortress.app.MainActivity$AdsBridge {
    public *;
}
-keepattributes JavascriptInterface
