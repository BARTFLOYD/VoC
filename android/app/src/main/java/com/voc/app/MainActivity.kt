package com.voc.app

import android.os.Bundle
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.net.Uri
import android.util.Base64
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.app.AlertDialog
import android.content.Context
import android.content.SharedPreferences
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.fragment.app.FragmentActivity
import androidx.core.content.ContextCompat
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal object VocNative {
    val available: Boolean = try {
        System.loadLibrary("voc_android_bridge")
        true
    } catch (_: UnsatisfiedLinkError) { false }
    external fun policyCheck(approved: Int, criticalRisk: Int): Int
}

class MainActivity : FragmentActivity() {
    private val keyAlias = "voc.provider.secrets.v1"
    private val appAssetsHost = "appassets.androidplatform.net"
    private lateinit var secrets: SharedPreferences
    private lateinit var web: WebView
    private lateinit var assetLoader: WebViewAssetLoader

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        secrets = getSharedPreferences("voc_keystore_secrets", Context.MODE_PRIVATE)
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
        web = WebView(this)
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
            blockNetworkLoads = false
        }
        check(WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) { "Secure origin-scoped WebMessageListener is unavailable." }
        WebViewCompat.addWebMessageListener(web, "VocHost", setOf("https://$appAssetsHost")) { _, message: WebMessageCompat, sourceOrigin: Uri, isMainFrame: Boolean, replyProxy: JavaScriptReplyProxy ->
            if (!isMainFrame || sourceOrigin.scheme != "https" || sourceOrigin.host != appAssetsHost) return@addWebMessageListener
            handleHostMessage(message.data ?: "", replyProxy)
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
                val uri = request?.url ?: return null
                return assetLoader.shouldInterceptRequest(uri) ?: super.shouldInterceptRequest(view, request)
            }
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val uri = request?.url ?: return true
                return uri.scheme != "https" || uri.host != appAssetsHost
            }
        }
        web.loadUrl("https://$appAssetsHost/assets/index.html")
        setContentView(web)
    }

    private fun handleHostMessage(raw: String, reply: JavaScriptReplyProxy) {
        val request = try { JSONObject(raw) } catch (_: Exception) { return }
        val id = request.optString("id")
        val method = request.optString("method")
        val args = request.optJSONObject("args") ?: JSONObject()
        if (id.isBlank() || id.length > 80) return
        when (method) {
            "getRuntimeStatus" -> respond(reply, id, true, JSONObject()
                .put("host", "android-webview").put("nativePolicy", if (VocNative.available) "available" else "unavailable")
                .put("bridge", "origin-scoped").put("keystore", "android-keystore"))
            "putProviderSecret" -> {
                val providerId = args.optString("providerId")
                val secret = args.optString("secret")
                if (secret.isBlank()) { deleteSecret(providerId); respond(reply, id, true, true) }
                else try { putSecret(providerId, secret); respond(reply, id, true, true) }
                catch (_: Exception) { respond(reply, id, false, error = "Provider secret could not be stored securely.") }
            }
            "getProviderSecret" -> try {
                val value = getSecret(args.optString("providerId"))
                if (value == null) respond(reply, id, false, error = "No provider credential is stored.")
                else respond(reply, id, true, value)
            } catch (_: Exception) { respond(reply, id, false, error = "Provider credential could not be decrypted.") }
            "deleteProviderSecret" -> { deleteSecret(args.optString("providerId")); respond(reply, id, true, true) }
            "requestOwnerApproval" -> requestOwnerApproval(id, args, reply)
            "checkNativePolicy" -> {
                val approved = args.optInt("approved", -1)
                val critical = args.optInt("criticalRisk", -1)
                val result = if (!VocNative.available) -2 else VocNative.policyCheck(approved, critical)
                respond(reply, id, true, result)
            }
            else -> respond(reply, id, false, error = "Unsupported host operation.")
        }
    }

    private fun requestOwnerApproval(id: String, args: JSONObject, reply: JavaScriptReplyProxy) {
        val capability = args.optString("capability").take(80)
        val resource = args.optString("resource").take(180)
        val summary = args.optString("summary").take(500)
        if (capability.isBlank() || resource.isBlank() || summary.isBlank()) {
            respond(reply, id, false, error = "Approval request is incomplete."); return
        }
        AlertDialog.Builder(this)
            .setTitle("Confirm privileged action")
            .setMessage("Capability: $capability\nResource: $resource\n\nAction: $summary\n\nContinue to owner authentication?")
            .setNegativeButton("Cancel") { _, _ -> respond(reply, id, true, false) }
            .setPositiveButton("Authenticate") { _, _ -> authenticateOwner(id, reply, capability, resource) }
            .setOnCancelListener { respond(reply, id, true, false) }
            .show()
    }

    private fun authenticateOwner(id: String, reply: JavaScriptReplyProxy, capability: String, resource: String) {
        val authenticators = BiometricManager.Authenticators.BIOMETRIC_STRONG or BiometricManager.Authenticators.DEVICE_CREDENTIAL
        if (BiometricManager.from(this).canAuthenticate(authenticators) != BiometricManager.BIOMETRIC_SUCCESS) {
            respond(reply, id, false, error = "No enrolled biometric or device credential is available."); return
        }
        val prompt = BiometricPrompt(this, ContextCompat.getMainExecutor(this), object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                respond(reply, id, true, true)
            }
            override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                respond(reply, id, true, false)
            }
            override fun onAuthenticationFailed() { }
        })
        val info = BiometricPrompt.PromptInfo.Builder()
            .setTitle("Authorize VoC action")
            .setSubtitle("$capability · $resource")
            .setAllowedAuthenticators(authenticators)
            .build()
        prompt.authenticate(info)
    }

    private fun respond(reply: JavaScriptReplyProxy, id: String, ok: Boolean, value: Any? = null, error: String? = null) {
        val response = JSONObject().put("id", id).put("ok", ok)
        if (ok) response.put("value", value) else response.put("error", error ?: "Request failed.")
        runOnUiThread { try { reply.postMessage(response.toString()) } catch (_: Exception) { } }
    }

    private fun validProviderId(id: String): Boolean = Regex("^[A-Za-z0-9._-]{1,64}$").matches(id)
    private fun secretKey(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = store.getKey(keyAlias, null) as? SecretKey
        if (existing != null) return existing
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(KeyGenParameterSpec.Builder(keyAlias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)
            .build())
        return generator.generateKey()
    }
    private fun putSecret(id: String, secret: String) {
        require(validProviderId(id) && secret.length <= 16_384)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, secretKey())
        val encrypted = cipher.iv + cipher.doFinal(secret.toByteArray(StandardCharsets.UTF_8))
        check(secrets.edit().putString("provider.$id", Base64.encodeToString(encrypted, Base64.NO_WRAP)).commit())
    }
    private fun getSecret(id: String): String? {
        require(validProviderId(id))
        val encoded = secrets.getString("provider.$id", null) ?: return null
        val bytes = Base64.decode(encoded, Base64.NO_WRAP)
        require(bytes.size > 12)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, secretKey(), GCMParameterSpec(128, bytes.copyOfRange(0, 12)))
        return String(cipher.doFinal(bytes.copyOfRange(12, bytes.size)), StandardCharsets.UTF_8)
    }
    private fun deleteSecret(id: String) {
        if (validProviderId(id)) secrets.edit().remove("provider.$id").apply()
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }
}
