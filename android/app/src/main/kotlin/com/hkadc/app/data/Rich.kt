package com.hkadc.app.data

/** Formatted text is plain text with **bold**, "- " list lines and [words](https://link), as on the website. */
data class Piece(val text: String, val bold: Boolean = false, val href: String = "")
class Block(val list: Boolean, val lines: MutableList<String>)

private val INLINE = Regex("""\*\*(.+?)\*\*|\[([^\]\n]+)\]\((https?://[^\s)]+)\)|(https?://[^\s<>)]+)""")
fun pieces(line: String): List<Piece> {
    val out = mutableListOf<Piece>()
    var at = 0
    for (m in INLINE.findAll(line)) {
        if (m.range.first > at) out += Piece(line.substring(at, m.range.first))
        val (bold, words, link, bare) = m.destructured
        if (bold.isNotEmpty()) out += pieces(bold).map { it.copy(bold = true) } else out += Piece(words.ifEmpty { bare }, href = link.ifEmpty { bare })
        at = m.range.last + 1
    }
    if (at < line.length) out += Piece(line.substring(at))
    return out
}
private val BULLET = Regex("""^\s*[-•]\s+""")
fun bullet(line: String) = BULLET.containsMatchIn(line)
fun item(line: String) = BULLET.replace(line, "")
fun blocks(text: String): List<Block> {
    val out = mutableListOf<Block>()
    var fresh = true
    for (line in text.replace("\r", "").split("\n")) {
        if (line.isBlank()) { fresh = true; continue }
        val list = bullet(line); val last = out.lastOrNull()
        if (last != null && last.list == list && (list || !fresh)) last.lines += line else out += Block(list, mutableListOf(line))
        fresh = false
    }
    return out
}
/** The words alone, for previews. */
fun plain(text: String) = text.split("\n").map { l -> pieces(item(l)).joinToString("") { it.text } }.filter { it.isNotBlank() }.joinToString(" ")
/** The words with their line breaks, for paper: list lines keep a dot and links are written out. */
fun onPaper(text: String) = text.replace("\r", "").split("\n").joinToString("\n") { l -> (if (bullet(l)) "• " else "") + pieces(item(l)).joinToString("") { if (it.href.isNotEmpty() && it.href != it.text) "${it.text} (${it.href})" else it.text } }
