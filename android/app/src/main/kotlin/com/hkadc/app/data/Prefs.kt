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
    /** The course whose classes are shown first. */
    var course by mutableStateOf(""); private set
    var saved by mutableStateOf(emptySet<String>()); private set
    var read by mutableStateOf(emptySet<String>()); private set

    fun open(context: Context) {
        store = context.getSharedPreferences("choices", Context.MODE_PRIVATE)
        lang = store.getString("lang", "bn")!!
        theme = store.getString("theme", "")!!
        scale = store.getFloat("scale", 1f)
        course = store.getString("course", "")!!
        saved = store.getStringSet("saved", emptySet())!!.toSet()
        read = store.getStringSet("read", emptySet())!!.toSet()
    }
    fun chooseLang(v: String) { lang = v; store.edit().putString("lang", v).apply() }
    fun chooseTheme(v: String) { theme = v; store.edit().putString("theme", v).apply() }
    fun chooseScale(v: Float) { scale = v; store.edit().putFloat("scale", v).apply() }
    fun chooseCourse(v: String) { course = v; store.edit().putString("course", v).apply() }
    fun toggleSaved(id: String) { saved = if (id in saved) saved - id else saved + id; store.edit().putStringSet("saved", saved).apply() }
    fun markRead(id: String) { if (id !in read) { read = read + id; store.edit().putStringSet("read", read).apply() } }
}
