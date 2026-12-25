package com.hkadc.app.data

import android.content.Context
import android.content.SharedPreferences
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/** Choices kept on this phone. Screens that read them redraw when they change. */
object Prefs {
    private lateinit var store: SharedPreferences
    var lang by mutableStateOf("bn"); private set
    /** "", "light" or "dark"; empty follows the phone. */
    var theme by mutableStateOf(""); private set
    var scale by mutableStateOf(1f); private set

    fun open(context: Context) {
        store = context.getSharedPreferences("choices", Context.MODE_PRIVATE)
        lang = store.getString("lang", "bn")!!
        theme = store.getString("theme", "")!!
        scale = store.getFloat("scale", 1f)
    }
    fun chooseLang(v: String) { lang = v; store.edit().putString("lang", v).apply() }
    fun chooseTheme(v: String) { theme = v; store.edit().putString("theme", v).apply() }
    fun chooseScale(v: Float) { scale = v; store.edit().putFloat("scale", v).apply() }
}
