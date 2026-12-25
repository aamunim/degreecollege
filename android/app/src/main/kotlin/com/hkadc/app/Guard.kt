package com.hkadc.app

import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_WEAK
import androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import com.hkadc.app.data.t

interface Prover { fun able(activity: FragmentActivity): Boolean; fun ask(activity: FragmentActivity, done: (Boolean) -> Unit) }
/** A finger or face, or the phone's own PIN or pattern. */
class Finger : Prover {
    private val ways = BIOMETRIC_WEAK or DEVICE_CREDENTIAL
    override fun able(activity: FragmentActivity) = BiometricManager.from(activity).canAuthenticate(ways) == BiometricManager.BIOMETRIC_SUCCESS
    override fun ask(activity: FragmentActivity, done: (Boolean) -> Unit) {
        val prompt = BiometricPrompt(activity, ContextCompat.getMainExecutor(activity), object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) = done(true)
            override fun onAuthenticationError(code: Int, words: CharSequence) = done(false)
        })
        prompt.authenticate(BiometricPrompt.PromptInfo.Builder().setTitle(t("My HKADC খুলুন", "Open My HKADC")).setSubtitle(t("আঙুলের ছাপ বা ফোনের লক দিন", "Use your finger or the phone's lock")).setAllowedAuthenticators(ways).build())
    }
}
