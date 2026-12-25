package com.hkadc.app.data

import java.time.LocalDate
import java.time.LocalDateTime
import java.time.temporal.ChronoUnit

private const val BN = "০১২৩৪৫৬৭৮৯"
fun bnNum(v: Any) = v.toString().map { if (it in '0'..'9') BN[it - '0'] else it }.joinToString("")
/** People type Bangla digits; phone numbers, rolls and GPAs are stored in English ones. */
fun en(v: String) = v.map { c -> BN.indexOf(c).let { if (it < 0) c else '0' + it } }.joinToString("").trim()

val english get() = Prefs.lang == "en"
/** Words of the app itself, in the chosen language. */
fun t(bn: String, eng: String) = if (english) eng else bn
/** Digits in the chosen language. */
fun num(v: Any) = if (english) v.toString() else bnNum(v)
/** A known word that came as data. */
fun tr(text: String) = if (english) WORDS[text] ?: en(text) else text

private val MONTHS = listOf("জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর")
private val MONTHS_EN = listOf("January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December")
fun monthName(m: Int) = (if (english) MONTHS_EN else MONTHS).getOrElse(m - 1) { "" }
/** Dates are kept as 2026-12-31; a month alone as 2026-12. */
fun fmtDate(iso: String): String {
    val p = iso.take(10).split("-")
    if (p.size < 2) return num(iso)
    return listOfNotNull(p.getOrNull(2)?.toIntOrNull()?.let(::num), monthName(p[1].toIntOrNull() ?: 0), num(p[0])).joinToString(" ")
}
/** For papers that are always in Bangla. */
fun bnDate(iso: String): String {
    val p = iso.split("-")
    return if (p.size < 3) bnNum(iso) else "${bnNum(p[2].toIntOrNull() ?: p[2])} ${MONTHS.getOrElse((p[1].toIntOrNull() ?: 0) - 1) { "" }} ${bnNum(p[0])}"
}

/** The college's days, Friday being the day off. */
val DAYS = listOf("শনিবার", "রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার")
private val WEEK = listOf("সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার", "রবিবার")

/** The present moment; fixed in tests. */
object Clock {
    var fixed: LocalDateTime? = null
    val now: LocalDateTime get() = fixed ?: LocalDateTime.now()
    val today get() = now.toLocalDate().toString()
    val weekday get() = WEEK[now.dayOfWeek.value - 1]
    val time get() = now.toLocalTime().toString().take(5)
    fun daysUntil(iso: String) = runCatching { ChronoUnit.DAYS.between(now.toLocalDate(), LocalDate.parse(iso.take(10))) }.getOrDefault(-1)
}

private val WORDS = mapOf(
    "একাডেমিক" to "Academic", "ক্রীড়া" to "Sports", "সংস্কৃতি" to "Culture", "অর্জন" to "Achievement", "সাধারণ" to "General",
    "এইচএসসি" to "HSC", "এইচএসসি (বিএমটি)" to "HSC (BMT)", "ডিগ্রী (পাস)" to "Degree (Pass)", "উপাধ্যক্ষ" to "Vice Principal", "সহযোগী অধ্যাপক" to "Associate Professor",
    "সহকারী অধ্যাপক" to "Assistant Professor", "প্রভাষক" to "Lecturer", "অফিস সহকারী" to "Office Assistant", "বাংলা" to "Bangla", "ইংরেজি" to "English",
    "আইসিটি" to "ICT", "গণিত" to "Mathematics", "হিসাববিজ্ঞান" to "Accounting", "পদার্থবিজ্ঞান" to "Physics", "রসায়ন" to "Chemistry",
    "জীববিজ্ঞান" to "Biology", "রাষ্ট্রবিজ্ঞান" to "Political Science", "অর্থনীতি" to "Economics", "ইতিহাস" to "History", "দর্শন" to "Philosophy",
    "সমাজবিজ্ঞান" to "Sociology", "ব্যবস্থাপনা" to "Management", "শনিবার" to "Saturday", "রবিবার" to "Sunday", "সোমবার" to "Monday",
    "মঙ্গলবার" to "Tuesday", "বুধবার" to "Wednesday", "বৃহস্পতিবার" to "Thursday", "শুক্রবার" to "Friday", "অপেক্ষমাণ" to "Pending",
    "অনুমোদিত" to "Approved", "বাতিল" to "Rejected", "ঢাকা" to "Dhaka", "বরিশাল" to "Barishal", "চট্টগ্রাম" to "Chattogram",
    "কুমিল্লা" to "Cumilla", "দিনাজপুর" to "Dinajpur", "যশোর" to "Jashore", "ময়মনসিংহ" to "Mymensingh", "রাজশাহী" to "Rajshahi",
    "সিলেট" to "Sylhet", "মাদ্রাসা" to "Madrasah", "কারিগরি" to "Technical", "উন্মুক্ত" to "Open University", "আমার ফলাফল" to "My Results",
    "ভর্তির তথ্য" to "Admission", "কলেজে ভর্তির আবেদন" to "Apply to the college", "একাদশে ভর্তির বোর্ড আবেদন" to "Class XI board application", "জাতীয় বিশ্ববিদ্যালয়ে ভর্তি" to "National University admission", "সব কোর্সের ক্লাস রুটিন" to "Class routine for all courses",
    "সিলেবাস ডাউনলোড" to "Download syllabus", "পরীক্ষার সময়সূচী" to "Exam schedule", "পরীক্ষার নোটিশ" to "Exam notices", "অভ্যন্তরীণ ফলাফল (লগইন)" to "Internal results (log in)", "প্রকাশিত ফলাফল" to "Published results",
    "বোর্ড পরীক্ষার ফলাফল" to "Board exam results", "সব ফর্ম ও ফাইল" to "All forms & files", "বাংলাদেশ জাতীয় তথ্য বাতায়ন" to "Bangladesh National Portal", "শিক্ষা মন্ত্রণালয়" to "Ministry of Education", "মাধ্যমিক ও উচ্চ শিক্ষা বিভাগ" to "Secondary & Higher Education Division",
    "মাধ্যমিক ও উচ্চ শিক্ষা অধিদপ্তর" to "Directorate of Secondary & Higher Education", "ব্যানবেইস" to "BANBEIS", "জাতীয় বিশ্ববিদ্যালয়" to "National University", "শিক্ষা বোর্ডসমূহ" to "Education Boards", "বাংলাদেশ কারিগরি শিক্ষা বোর্ড" to "Bangladesh Technical Education Board",
    "বাংলাদেশ উন্মুক্ত বিশ্ববিদ্যালয়" to "Bangladesh Open University", "শিক্ষক বাতায়ন" to "Shikkhok Batayon", "মুক্তপাঠ" to "Muktopaath", "নমুনা শিক্ষার্থী" to "Sample Student", "অর্ধ-বার্ষিক পরীক্ষা" to "Half-yearly Exam",
    "ডিসেম্বর মাসের বেতন" to "December tuition fee", "নভেম্বর মাসের বেতন" to "November tuition fee",
)
