// Appended only to the staged MainActivity. Observe submitted draws without
// invalidating any view or requesting a redraw on an otherwise idle screen.
@android.annotation.TargetApi(29)
private class PresentationSampler(
    private val root: android.view.View,
    directory: java.io.File
) : android.view.ViewTreeObserver.OnDrawListener {
  private val file = java.io.File(directory, "presentation.tsv")
  private val writer = java.util.concurrent.Executors.newSingleThreadExecutor()
  private val buffer = StringBuilder()
  private val drain = Runnable { flush() }
  private val deadline = Runnable { stop() }
  private val matrix = android.graphics.Matrix()
  private val point = FloatArray(2)
  private val origin = IntArray(2)
  private var grid: android.view.View? = null
  private var host: android.view.View? = null
  private var card: android.view.View? = null
  private var seen = false
  private var stopped = false

  init {
    write("ms\tstate\tscale\tgridX\tgridY\tx\ty\trawX\trawY\ttx\tty\tmodelX\tmodelY\twidth\theight\talpha\thost\tcard\n", true)
    root.viewTreeObserver.addOnDrawListener(this)
    root.postDelayed(deadline, 30_000)
  }

  private fun write(text: String, reset: Boolean = false) {
    writer.execute {
      try {
        if (reset) file.writeText(text) else file.appendText(text)
      } catch (error: java.io.IOException) {
        android.util.Log.e("PresentationSampler", "Cannot save samples", error)
      }
    }
  }

  private fun flush() {
    if (buffer.isNotEmpty()) write(buffer.toString())
    buffer.setLength(0)
  }

  fun stop() {
    if (stopped) return
    stopped = true
    root.removeCallbacks(deadline)
    root.removeCallbacks(drain)
    val observer = root.viewTreeObserver
    if (observer.isAlive) observer.removeOnDrawListener(this)
    flush()
    writer.shutdown()
  }

  private fun project(view: android.view.View) {
    matrix.reset()
    view.transformMatrixToGlobal(matrix)
    point.fill(0f)
    matrix.mapPoints(point)
  }

  override fun onDraw() {
    val g = grid?.takeIf { it.isAttachedToWindow && it.tag == "grid" }
        ?: root.findViewWithTag<android.view.View>("grid")
    val h = host?.takeIf { it.parent === g && it.tag == "grid-0" }
        ?: g?.findViewWithTag<android.view.View>("grid-0")
    val c = card?.takeIf { it.parent === h && it.tag == "card-0" }
        ?: h?.findViewWithTag<android.view.View>("card-0")
    grid = g
    host = h
    card = c
    if (g == null || h == null || c == null) {
      if (seen) record("missing")
      return
    }
    seen = true
    val scale = g.resources.displayMetrics.density
    // Ground the origin in screen coordinates. Matrix deltas retain subpixels.
    g.getLocationOnScreen(origin)
    project(g)
    val dx = origin[0] - point[0]
    val dy = origin[1] - point[1]
    project(c)
    val x = (point[0] + dx) / scale
    val y = (point[1] + dy) / scale
    val alpha = if (c.isShown) g.alpha * h.alpha * c.alpha else 0f
    record("draw\t$scale\t${origin[0] / scale}\t${origin[1] / scale}\t$x\t$y" +
        "\t${h.left / scale}\t${h.top / scale}\t${h.translationX / scale}\t${h.translationY / scale}\t$x\t$y" +
        "\t${h.width / scale}\t${h.height / scale}\t$alpha\t${System.identityHashCode(h)}\t${System.identityHashCode(c)}")
  }

  private fun record(fields: String) {
    if (buffer.isEmpty()) root.postDelayed(drain, 300)
    buffer.append(root.drawingTime).append('\t').append(fields).append('\n')
  }
}
