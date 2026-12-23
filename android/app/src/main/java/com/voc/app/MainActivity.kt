package com.voc.app

import android.app.Activity
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient

internal object VocNative {
    val available: Boolean = try {
        System.loadLibrary("voc_android_bridge")
        true
    } catch (_: UnsatisfiedLinkError) {
        false
    }

    external fun policyCheck(approved: Int, criticalRisk: Int): Int
}

private class VocHostBridge {
    @JavascriptInterface
    fun getRuntimeStatus(): String {
        val native = if (VocNative.available) "available" else "unavailable"
        return """{"host":"android-webview","nativePolicy":"$native","bridge":"ready"}"""
    }

    @JavascriptInterface
    fun checkPolicy(approved: Int, criticalRisk: Int): Int {
        if (approved !in 0..1 || criticalRisk !in 0..1) return -1
        if (!VocNative.available) return -2
        return VocNative.policyCheck(approved, criticalRisk)
    }
}

class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)

        val web = WebView(this)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            allowFileAccessFromFileURLs = false
            allowUniversalAccessFromFileURLs = false
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(false)
            mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW
            blockNetworkLoads = true
        }
        web.addJavascriptInterface(VocHostBridge(), "VocHost")
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val uri = request?.url ?: return true
                return uri.scheme != "https" || uri.host != "voc.local"
            }
        }
        web.webChromeClient = WebChromeClient()

        val html = assets.open("index.html").bufferedReader().use { it.readText() }
        web.loadDataWithBaseURL("https://voc.local/", html, "text/html", "UTF-8", null)
        setContentView(web)
    }
}
