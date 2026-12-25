package com.hkadc.app

import android.app.Activity
import android.app.KeyguardManager
import android.hardware.biometrics.BiometricManager.Authenticators
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.CancellationSignal
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts.StartActivityForResult
import com.hkadc.app.data.t

interface Prover { fun able(activity: ComponentActivity): Boolean; fun ask(activity: ComponentActivity, done: (Boolean) -> Unit) }
/** A finger or face, or the phone's own PIN or pattern. Uses what the phone itself has; the library for this would add half a megabyte. */
class Finger : Prover {
    private val title get() = t("My HKADC খুলুন", "Open My HKADC")
    private val note get() = t("আঙুলের ছাপ বা ফোনের লক দিন", "Use your finger or the phone's lock")
    private fun keyguard(activity: Activity) = activity.getSystemService(KeyguardManager::class.java)
    override fun able(activity: ComponentActivity) = keyguard(activity).isDeviceSecure
    @Suppress("DEPRECATION")
    override fun ask(activity: ComponentActivity, done: (Boolean) -> Unit) {
        if (Build.VERSION.SDK_INT < 29) return screen(activity, done)
        val prompt = BiometricPrompt.Builder(activity).setTitle(title).setSubtitle(note).apply { if (Build.VERSION.SDK_INT >= 30) setAllowedAuthenticators(Authenticators.BIOMETRIC_WEAK or Authenticators.DEVICE_CREDENTIAL) else setDeviceCredentialAllowed(true) }.build()
        prompt.authenticate(CancellationSignal(), activity.mainExecutor, object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) = done(true)
            override fun onAuthenticationError(code: Int, words: CharSequence) = done(false)
        })
    }
    /** Before Android 10: the phone's own unlock screen, which also takes the finger. */
    @Suppress("DEPRECATION")
    private fun screen(activity: ComponentActivity, done: (Boolean) -> Unit) {
        val ask = keyguard(activity).createConfirmDeviceCredentialIntent(title, note) ?: return done(false)
        var launcher: ActivityResultLauncher<android.content.Intent>? = null
        launcher = activity.activityResultRegistry.register("lock", StartActivityForResult()) { launcher?.unregister(); done(it.resultCode == Activity.RESULT_OK) }
        launcher.launch(ask)
    }
}
