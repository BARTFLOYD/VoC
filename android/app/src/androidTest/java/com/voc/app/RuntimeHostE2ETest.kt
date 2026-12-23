package com.voc.app

import android.webkit.WebView
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.Until
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

@RunWith(AndroidJUnit4::class)
class RuntimeHostE2ETest {
    private fun webView(activity: MainActivity): WebView {
        val field = MainActivity::class.java.getDeclaredField("web")
        field.isAccessible = true
        return field.get(activity) as WebView
    }

    private fun eval(scenario: ActivityScenario<MainActivity>, script: String): String {
        val latch = CountDownLatch(1)
        var result = "null"
        scenario.onActivity { activity ->
            webView(activity).evaluateJavascript(script) { value -> result = value ?: "null"; latch.countDown() }
        }
        assertTrue("JavaScript evaluation timed out", latch.await(10, TimeUnit.SECONDS))
        return result
    }

    private fun waitForValue(scenario: ActivityScenario<MainActivity>, expression: String, expected: String): Boolean {
        repeat(80) {
            if (eval(scenario, expression) == expected) return true
            Thread.sleep(100)
        }
        return false
    }

    @Test
    fun bundledRuntimeAndOriginScopedNativeBridgeInitialize() {
        ActivityScenario.launch(MainActivity::class.java).use { scenario ->
            assertTrue(waitForValue(scenario, "String(window.VoC?.ready === true)", "\"true\""))
            eval(scenario, "window.VoC.hostStatus().then(x=>window.__vocHostStatus=JSON.stringify(x)); 'started'")
            assertTrue(waitForValue(scenario, "String(!!window.__vocHostStatus)", "\"true\""))
            val status = eval(scenario, "window.__vocHostStatus")
            assertTrue(status.contains("android-webview"))
            assertTrue(status.contains("origin-scoped"))
            assertEquals("\"false\"", eval(scenario, "String('runtime' in window.VoC)"))
        }
    }

    @Test
    fun providerCredentialAndConversationStateSurviveActivityRestart() {
        ActivityScenario.launch(MainActivity::class.java).use { scenario ->
            assertTrue(waitForValue(scenario, "String(window.VoC?.ready === true)", "\"true\""))
            eval(scenario, """
                (function(){
                  window.__vocE2E = "pending";
                  window.VoC.configureProvider({
                    id:"e2e-provider",label:"E2E Provider",
                    endpoint:"https://api.example.test/v1/chat/completions",
                    model:"e2e-model",priority:1
                  },"e2e-secret-not-for-storage").then(()=>{
                    const id=window.VoC.createConversation("E2E persistence");
                    return window.VoC.sendMessage(id,"persist this input","provider-does-not-exist");
                  }).catch(()=>{}).then(()=>{window.__vocE2E="saved";});
                  return "started";
                })()
            """.trimIndent())
            assertTrue(waitForValue(scenario, "window.__vocE2E", "\"saved\""))
        }
        ActivityScenario.launch(MainActivity::class.java).use { scenario ->
            assertTrue(waitForValue(scenario, "String(window.VoC?.ready === true)", "\"true\""))
            val persisted = eval(scenario, """
                String(window.VoC.providers().some(p=>p.id==="e2e-provider") &&
                  window.VoC.conversations().some(c=>c.title==="persist this input" && c.messages.some(m=>m.content==="persist this input")))
            """.trimIndent())
            assertEquals("\"true\"", persisted)
        }
    }

    @Test
    fun pluginTrustCancellationDoesNotEnableUntrustedPlugin() {
        ActivityScenario.launch(MainActivity::class.java).use { scenario ->
            assertTrue(waitForValue(scenario, "String(window.VoC?.ready === true)", "\"true\""))
            eval(scenario, """
                (async()=>{
                  const source="return 'sandbox-e2e';";
                  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(source));
                  const sha=[...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,"0")).join("");
                  await window.VoC.installPlugin({id:"approval-e2e",name:"Approval E2E",version:"1",capabilities:[],allowedTools:[],sha256:sha},source);
                  window.__vocTrust="pending";
                  window.VoC.trustPlugin("approval-e2e").then(()=>window.__vocTrust="trusted").catch(()=>window.__vocTrust="denied");
                  return "started";
                })()
            """.trimIndent())
            val device = UiDevice.getInstance(InstrumentationRegistry.getInstrumentation())
            assertTrue("Native owner confirmation dialog did not appear", device.wait(Until.hasObject(By.text("Cancel")), 10_000))
            device.findObject(By.text("Cancel")).click()
            assertTrue(waitForValue(scenario, "window.__vocTrust", "\"denied\""))
            assertEquals("\"false\"", eval(scenario, "String(window.VoC.plugins().find(p=>p.id==='approval-e2e').trusted)"))
        }
    }
}
