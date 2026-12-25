package com.hkadc.app

import android.app.Activity
import android.app.KeyguardManager
import androidx.activity.ComponentActivity
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** The way phones before Android 10 are asked. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28], application = android.app.Application::class)
class GuardTest {
    @Test fun older() {
        val a = Robolectric.buildActivity(ComponentActivity::class.java).setup().get(); val lock = shadowOf(a.getSystemService(KeyguardManager::class.java)); val finger = Finger()
        assertFalse(finger.able(a)); lock.setIsDeviceSecure(true); assertTrue(finger.able(a))
        for ((code, want) in listOf(Activity.RESULT_CANCELED to false, Activity.RESULT_OK to true)) { var got: Boolean? = null; finger.ask(a) { got = it }; val asked = shadowOf(a).nextStartedActivityForResult; assertNotNull(asked); shadowOf(a).receiveResult(asked.intent, code, null); assertEquals(want, got) }
    }
}
