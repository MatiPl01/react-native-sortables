// Appended only to the staged scene delegate. The run loop retains the
// display link and its target until the capture deadline or window teardown.
@MainActor
private final class PresentationSampler: NSObject {
  private weak var window: UIWindow?
  private weak var grid: UIView?
  private weak var host: UIView?
  private weak var card: UIView?
  private let file = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    .appendingPathComponent("presentation.tsv")
  private let writer = DispatchQueue(label: "presentation.tsv", qos: .utility)
  private let deadline = CACurrentMediaTime() + 30
  private var lastFlush = 0.0
  private var buffer = ""
  private var seen = false

  init(_ window: UIWindow) {
    self.window = window
    super.init()
    write("ms\tstate\tscale\tgridX\tgridY\tx\ty\trawX\trawY\ttx\tty\tmodelX\tmodelY\twidth\theight\talpha\thost\tcard\n", reset: true)
    CADisplayLink(target: self, selector: #selector(sample(_:))).add(to: .main, forMode: .common)
  }

  private func write(_ text: String, reset: Bool = false) {
    let url = file
    writer.async {
      do {
        let data = Data(text.utf8)
        if reset { try data.write(to: url); return }
        let output = try FileHandle(forWritingTo: url)
        defer { try? output.close() }
        try output.seekToEnd()
        try output.write(contentsOf: data)
      } catch {
        NSLog("PresentationSampler: %@", String(describing: error))
      }
    }
  }

  private func flush() {
    if !buffer.isEmpty { write(buffer); buffer = "" }
  }

  private func find(_ id: String, in root: UIView, cached: UIView? = nil) -> UIView? {
    if let cached = cached, cached.accessibilityIdentifier == id, cached.isDescendant(of: root) {
      return cached
    }
    if root.accessibilityIdentifier == id { return root }
    for child in root.subviews {
      if let view = find(id, in: child) { return view }
    }
    return nil
  }

  @objc private func sample(_ link: CADisplayLink) {
    let time = link.timestamp
    guard time < deadline, let window = window, let screen = window.windowScene?.screen else {
      link.invalidate()
      flush()
      return
    }
    if time - lastFlush > 0.3 {
      flush()
      lastFlush = time
    }
    guard let g = find("grid", in: window, cached: grid),
          let h = find("grid-0", in: g, cached: host),
          let c = find("card-0", in: h, cached: card) else {
      if seen { buffer += "\(time * 1000)\tmissing\n" }
      return
    }
    grid = g
    host = h
    card = c
    seen = true
    // Never mix presentation nodes with a model layer or silently substitute
    // the model when Core Animation has no presentation tree for this frame.
    guard let root = window.layer.presentation(), let gp = g.layer.presentation(),
          let hp = h.layer.presentation(), let cp = c.layer.presentation() else {
      buffer += "\(time * 1000)\tunavailable\n"
      return
    }
    func project(_ layer: CALayer, to root: CALayer) -> CGPoint {
      let point = layer.convert(layer.bounds.origin, to: root)
      return screen.coordinateSpace.convert(point, from: window)
    }
    let origin = project(gp, to: root)
    let p = project(cp, to: root)
    let model = project(c.layer, to: window.layer)
    let layer = h.layer
    let x = layer.position.x - layer.bounds.width * layer.anchorPoint.x
    let y = layer.position.y - layer.bounds.height * layer.anchorPoint.y
    let alpha = (gp.isHidden || hp.isHidden || cp.isHidden) ? 0 : gp.opacity * hp.opacity * cp.opacity
    buffer += "\(time * 1000)\tpresent\t\(screen.scale)\t\(origin.x)\t\(origin.y)\t\(p.x)\t\(p.y)" +
      "\t\(x)\t\(y)\t\(layer.transform.m41)\t\(layer.transform.m42)\t\(model.x)\t\(model.y)" +
      "\t\(layer.bounds.width)\t\(layer.bounds.height)\t\(alpha)\t\(ObjectIdentifier(h).hashValue)\t\(ObjectIdentifier(c).hashValue)\n"
  }
}
