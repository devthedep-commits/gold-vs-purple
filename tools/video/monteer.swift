// Zet lagen op elkaar en maakt er een MP4 van. monteer SPEC.json
// Lagen: beeld (png of jpg, met in- en uitfaden en schuiven), film (map met jpg's in een vak), klok (stopwatch uit cijferplaatjes), balk (gekleurd vlak dat meegroeit)
import AVFoundation
import AppKit
let spec = try! JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))) as! [String: Any]
let W = spec["w"] as! Int, H = spec["h"] as! Int, FPS = spec["fps"] as! Int, uit = spec["uit"] as! String
let delen = spec["delen"] as! [[String: Any]]
func D(_ v: Any?, _ d: Double = 0) -> Double { (v as? NSNumber)?.doubleValue ?? d }
func lees(_ p: String) -> CGImage? { guard let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: p) as CFURL, nil) else { return nil }; return CGImageSourceCreateImageAtIndex(s, 0, [kCGImageSourceShouldCacheImmediately: true] as CFDictionary) }
var vast: [String: CGImage] = [:]; let slot = NSLock()
func plaat(_ p: String) -> CGImage? { slot.lock(); defer { slot.unlock() }; if let v = vast[p] { return v }; guard let i = lees(p) else { return nil }; if vast.count > 60 { vast.removeAll() }; vast[p] = i; return i }
let space = CGColorSpace(name: CGColorSpace.sRGB)!
func ease(_ u: Double) -> Double { let x = max(0, min(1, u)); return 1 - pow(1 - x, 3) }
func teken(_ c: CGContext, _ deel: [String: Any], _ i: Int, _ n: Int) {
  c.setFillColor(CGColor(srgbRed: 0.027, green: 0.012, blue: 0.06, alpha: 1)); c.fill(CGRect(x: 0, y: 0, width: W, height: H))
  for l in deel["lagen"] as! [[String: Any]] {
    let soort = l["soort"] as! String, van = Int(D(l["vanaf"])), tot = Int(D(l["tot"], Double(n))); if i < van || i >= tot { continue }
    let k = i - van, inn = D(l["in"]), out = D(l["uit"]); var a = D(l["dek"], 1); if inn > 0 { a *= min(1, Double(k + 1) / inn) }; if out > 0 { a *= min(1, Double(tot - i) / out) }
    var v = (l["vak"] as? [NSNumber])?.map { $0.doubleValue } ?? [0, 0, Double(W), Double(H)]
    if let s = l["schuif"] as? [NSNumber] { let u = 1 - ease(Double(k) / max(1, D(l["duur"], 18))); v[0] += s[0].doubleValue * u; v[1] += s[1].doubleValue * u }
    c.saveGState(); c.setAlpha(a)
    let r = CGRect(x: v[0], y: Double(H) - v[1] - v[3], width: v[2], height: v[3])
    if soort == "beeld" { if let im = plaat(l["bron"] as! String) { c.interpolationQuality = .high; c.draw(im, in: r) } else { print("MIST", l["bron"]!) } }
    else if soort == "film" {
      let m = Int(D(l["n"], 1)), sn = D(l["snel"], 1), s0 = D(l["start"]), f = min(m - 1, max(0, Int(s0 + Double(k) * sn)))
      if let im = lees("\(l["map"] as! String)/\(String(format: "%05d", f)).jpg") {
        let R = D(l["rond"]); if R > 0 { c.addPath(CGPath(roundedRect: r, cornerWidth: R, cornerHeight: R, transform: nil)); c.clip() } else { c.clip(to: r) }
        c.interpolationQuality = .high
        if let q = (l["uitsnede"] as? [NSNumber])?.map({ $0.doubleValue }) { /* deel van het beeld, 0..1 */ let w = r.width / q[2], h = r.height / q[3]; c.draw(im, in: CGRect(x: r.minX - q[0] * w, y: r.maxY - h + q[1] * h, width: w, height: h)) } else { c.draw(im, in: r) }
      } else { print("MIST", l["map"]!, f) } }
    else if soort == "klok" { /* cijfers 0-9 . naast elkaar in een plaatje */ let st = D(l["stop"], 1e9), kk = D(l["start"]) + Double(k) * D(l["snel"], 1), t = max(0, min(kk, st)) / Double(FPS) + D(l["begin"]), s = String(format: "%.1f", t), done = kk >= st
      if let im = plaat((done ? l["klaar"] : l["bron"]) as! String) { let cw = im.width / 11; var x = v[0]; let h = v[3], w = h * Double(cw) / Double(im.height); if l["rechts"] != nil { x -= w * (Double(s.count) - 0.5) }; for ch in s { let j = ch == "." ? 10 : Int(String(ch))!; if let g = im.cropping(to: CGRect(x: j * cw, y: 0, width: cw, height: im.height)) { c.draw(g, in: CGRect(x: ch == "." ? x - w * 0.28 : x, y: Double(H) - v[1] - h, width: w, height: h)) }; x += ch == "." ? w * 0.46 : w } } }
    else if soort == "balk" { let u = l["recht"] != nil ? min(1, Double(k + 1) / max(1, D(l["duur"], 40))) : ease(Double(k) / max(1, D(l["duur"], 40))), K = (l["kleur"] as! [NSNumber]).map { CGFloat($0.doubleValue) }; c.setFillColor(CGColor(srgbRed: K[0], green: K[1], blue: K[2], alpha: 1)); c.fill(l["staand"] != nil ? CGRect(x: r.minX, y: r.minY, width: r.width, height: r.height * u) : CGRect(x: r.minX, y: r.minY, width: r.width * u, height: r.height)) }
    c.restoreGState()
  }
}
try? FileManager.default.removeItem(atPath: uit)
let w = try! AVAssetWriter(outputURL: URL(fileURLWithPath: uit), fileType: .mp4); w.shouldOptimizeForNetworkUse = true
let vi = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: W, AVVideoHeightKey: H,
  AVVideoColorPropertiesKey: [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2, AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2],
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: Int(D(spec["bits"], 14_000_000)), AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoMaxKeyFrameIntervalKey: FPS, AVVideoExpectedSourceFrameRateKey: FPS]])
vi.expectsMediaDataInRealTime = false
let ad = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: vi, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: W, kCVPixelBufferHeightKey as String: H])
let ai = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 44100, AVNumberOfChannelsKey: 2, AVEncoderBitRateKey: 192000])
w.add(vi); w.add(ai); w.startWriting(); w.startSession(atSourceTime: .zero)
var lijst: [(Int, Int, Int)] = []; for (d, q) in delen.enumerated() { let n = q["n"] as! Int; for i in 0..<n { lijst.append((d, i, n)) } }
let van = Int(D(spec["van"])), tot = min(lijst.count, Int(D(spec["tot"], 1e9))); lijst = Array(lijst[van..<tot])
let pcm = try! Data(contentsOf: URL(fileURLWithPath: spec["pcm"] as! String)), totaal = min(pcm.count / 4, lijst.count * 44100 / FPS)
var asbd = AudioStreamBasicDescription(mSampleRate: 44100, mFormatID: kAudioFormatLinearPCM, mFormatFlags: kAudioFormatFlagIsSignedInteger | kAudioFormatFlagIsPacked, mBytesPerPacket: 4, mFramesPerPacket: 1, mBytesPerFrame: 4, mChannelsPerFrame: 2, mBitsPerChannel: 16, mReserved: 0)
var fd: CMAudioFormatDescription?; CMAudioFormatDescriptionCreate(allocator: nil, asbd: &asbd, layoutSize: 0, layout: nil, magicCookieSize: 0, magicCookie: nil, extensions: nil, formatDescriptionOut: &fd)
let t0 = Date(), g = DispatchGroup()
/* twaalf beelden tegelijk tekenen, daarna op volgorde wegschrijven */
func maak(_ i: Int) -> [CVPixelBuffer] { let m = min(12, lijst.count - i); var bufs = [CVPixelBuffer?](repeating: nil, count: m)
  for j in 0..<m { CVPixelBufferPoolCreatePixelBuffer(nil, ad.pixelBufferPool!, &bufs[j]) }; let B = bufs.map { $0! }
  DispatchQueue.concurrentPerform(iterations: m) { j in autoreleasepool { let b = B[j], (d, k, n) = lijst[i + j]; CVPixelBufferLockBaseAddress(b, [])
    let c = CGContext(data: CVPixelBufferGetBaseAddress(b), width: W, height: H, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(b), space: space, bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
    teken(c, delen[d], k, n); CVPixelBufferUnlockBaseAddress(b, []) } }
  return B }
var i = 0, klaar: [CVPixelBuffer] = [], kI = 0; g.enter()
vi.requestMediaDataWhenReady(on: DispatchQueue(label: "beeld")) { while vi.isReadyForMoreMediaData { if i >= lijst.count { vi.markAsFinished(); g.leave(); return }
  if kI >= klaar.count { klaar = maak(i); kI = 0 }; if !ad.append(klaar[kI], withPresentationTime: CMTime(value: CMTimeValue(i), timescale: CMTimeScale(FPS))) { print("beeld mislukt", w.error as Any); exit(1) }; kI += 1; i += 1 } }
var p = 0; g.enter()
ai.requestMediaDataWhenReady(on: DispatchQueue(label: "geluid")) { while ai.isReadyForMoreMediaData { if p >= totaal { ai.markAsFinished(); g.leave(); return }; let n = min(4096, totaal - p); var bb: CMBlockBuffer?
  CMBlockBufferCreateWithMemoryBlock(allocator: nil, memoryBlock: nil, blockLength: n * 4, blockAllocator: nil, customBlockSource: nil, offsetToData: 0, dataLength: n * 4, flags: kCMBlockBufferAssureMemoryNowFlag, blockBufferOut: &bb)
  pcm.subdata(in: p * 4 ..< (p + n) * 4).withUnsafeBytes { _ = CMBlockBufferReplaceDataBytes(with: $0.baseAddress!, blockBuffer: bb!, offsetIntoDestination: 0, dataLength: n * 4) }
  var sb: CMSampleBuffer?; CMAudioSampleBufferCreateReadyWithPacketDescriptions(allocator: nil, dataBuffer: bb!, formatDescription: fd!, sampleCount: n, presentationTimeStamp: CMTime(value: CMTimeValue(p), timescale: 44100), packetDescriptions: nil, sampleBufferOut: &sb)
  if !ai.append(sb!) { print("geluid mislukt", w.error as Any); exit(1) }; p += n } }
g.wait(); let s = DispatchSemaphore(value: 0); w.finishWriting { s.signal() }; s.wait()
print(w.status == .completed ? "ok" : "MISLUKT \(String(describing: w.error))", lijst.count, "beelden,", String(format: "%.1f s werk", Date().timeIntervalSince(t0)))
