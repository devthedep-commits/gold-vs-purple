import UIKit
import Capacitor

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Override point for customization after application launch.
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ application: UIApplication,
                     configurationForConnecting connectingSceneSession: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "Default Configuration",
                                          sessionRole: connectingSceneSession.role)
        config.delegateClass = SceneDelegate.self
        return config
    }
}

// MARK: - CHECK ATTACK: Game Center
// Eigen kleine koppeling met Game Center. Werkt pas als de app in App Store Connect
// de ranglijsten "checkattack.score" en "checkattack.daily" heeft.
import GameKit

@objc(GameCenterPlugin)
public class GameCenterPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GameCenterPlugin"
    public let jsName = "GameCenter"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "login", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "submit", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "show", returnType: CAPPluginReturnPromise)
    ]

    @objc func login(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let player = GKLocalPlayer.local
            if player.isAuthenticated { call.resolve(["ok": true]); return }
            var done = false
            player.authenticateHandler = { [weak self] vc, error in
                if let vc = vc {
                    self?.bridge?.viewController?.present(vc, animated: true)
                    return
                }
                if done { return }
                done = true
                call.resolve(["ok": player.isAuthenticated, "error": error?.localizedDescription ?? ""])
            }
        }
    }

    @objc func submit(_ call: CAPPluginCall) {
        guard let board = call.getString("board"), let value = call.getInt("value") else {
            call.reject("board and value needed"); return
        }
        guard GKLocalPlayer.local.isAuthenticated else { call.resolve(["ok": false]); return }
        GKLeaderboard.submitScore(value, context: 0, player: GKLocalPlayer.local, leaderboardIDs: [board]) { error in
            call.resolve(["ok": error == nil])
        }
    }

    @objc func show(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let vc = GKGameCenterViewController(state: .leaderboards)
            vc.gameCenterDelegate = GameCenterCloser.shared
            self.bridge?.viewController?.present(vc, animated: true)
            call.resolve()
        }
    }
}

final class GameCenterCloser: NSObject, GKGameCenterControllerDelegate {
    static let shared = GameCenterCloser()
    func gameCenterViewControllerDidFinish(_ vc: GKGameCenterViewController) { vc.dismiss(animated: true) }
}

/// Hoofdscherm van de app: zoals Capacitor, plus de eigen Game Center-koppeling.
class GameViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(GameCenterPlugin())
        bridge?.registerPluginInstance(FeelPlugin())
    }
}

// MARK: - CHECK ATTACK: trilpatronen (Core Haptics)
// Elk moment in het spel heeft een eigen ritme dat met het geluid meeloopt.
// Zonder Core Haptics (oude iPhones) valt het terug op een gewone tik.
import CoreHaptics

@objc(FeelPlugin)
public class FeelPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FeelPlugin"
    public let jsName = "Feel"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "play", returnType: CAPPluginReturnPromise)
    ]

    private var engine: CHHapticEngine?
    private let canFeel = CHHapticEngine.capabilitiesForHardware().supportsHaptics

    private func tap(_ t: Double, _ i: Float, _ s: Float) -> CHHapticEvent {
        CHHapticEvent(eventType: .hapticTransient, parameters: [
            CHHapticEventParameter(parameterID: .hapticIntensity, value: i),
            CHHapticEventParameter(parameterID: .hapticSharpness, value: s)], relativeTime: t)
    }
    private func hum(_ t: Double, _ d: Double, _ i: Float, _ s: Float) -> CHHapticEvent {
        CHHapticEvent(eventType: .hapticContinuous, parameters: [
            CHHapticEventParameter(parameterID: .hapticIntensity, value: i),
            CHHapticEventParameter(parameterID: .hapticSharpness, value: s)], relativeTime: t, duration: d)
    }
    /// Uitsterven van een brom: sterkte van 1 naar 0 over de duur.
    private func fade(_ t: Double, _ d: Double) -> CHHapticParameterCurve {
        CHHapticParameterCurve(parameterID: .hapticIntensityControl, controlPoints: [
            .init(relativeTime: t, value: 1), .init(relativeTime: t + d * 0.35, value: 0.55), .init(relativeTime: t + d, value: 0)], relativeTime: 0)
    }

    private func pattern(_ name: String) -> ([CHHapticEvent], [CHHapticParameterCurve])? {
        switch name {
        case "sel":    return ([tap(0, 0.35, 0.7)], [])
        case "move":   return ([tap(0, 0.55, 0.35)], [])
        case "cap":    return ([tap(0, 1, 0.55), hum(0.01, 0.16, 0.7, 0.15)], [fade(0.01, 0.16)])
        case "chk":    return ([tap(0, 0.8, 0.9), tap(0.1, 0.6, 0.9), tap(0.2, 0.9, 1)], [])
        case "castle": return ([tap(0, 0.6, 0.4), tap(0.13, 0.8, 0.5)], [])
        case "coin":   return ([tap(0, 0.55, 1), tap(0.08, 0.8, 1)], [])
        case "start":  return ([tap(0, 0.7, 0.6), tap(0.09, 0.85, 0.7), tap(0.18, 1, 0.8)], [])
        case "promo":  return ([tap(0, 0.5, 0.6), tap(0.08, 0.75, 0.8), tap(0.16, 1, 1)], [])
        case "brill":
            let ev = (0..<6).map { k in tap(Double(k) * 0.07, 0.4 + Float(k) * 0.12, 0.5 + Float(k) * 0.1) }
            return (ev + [hum(0.38, 0.3, 0.5, 0.9)], [fade(0.38, 0.3)])
        case "bad":    return ([hum(0, 0.17, 0.8, 0.25), hum(0.19, 0.3, 0.65, 0.1)], [])
        case "ko":     return ([tap(0, 1, 0.8), hum(0.02, 0.9, 1, 0.1)], [fade(0.02, 0.9)])
        case "gong", "crater":
                       return ([tap(0, 1, 0.3), hum(0.01, 0.7, 0.9, 0.05)], [fade(0.01, 0.7)])
        case "combo":  return ([tap(0, 0.7, 0.8), tap(0.06, 0.8, 0.9), tap(0.12, 1, 1)], [])
        default:       return nil
        }
    }

    private func startEngine() -> CHHapticEngine? {
        if let e = engine { return e }
        guard canFeel, let e = try? CHHapticEngine() else { return nil }
        e.isAutoShutdownEnabled = true
        e.resetHandler = { [weak self] in try? self?.engine?.start() }
        e.stoppedHandler = { [weak self] _ in self?.engine = nil }
        try? e.start()
        engine = e
        return e
    }

    @objc func play(_ call: CAPPluginCall) {
        let name = call.getString("name") ?? ""
        guard let (events, curves) = pattern(name) else { call.resolve(["ok": false]); return }
        DispatchQueue.main.async {
            if let e = self.startEngine(),
               let p = try? CHHapticPattern(events: events, parameterCurves: curves),
               let player = try? e.makePlayer(with: p) {
                try? e.start()
                try? player.start(atTime: CHHapticTimeImmediate)
                call.resolve(["ok": true])
            } else {
                UIImpactFeedbackGenerator(style: name == "ko" || name == "cap" ? .heavy : .light).impactOccurred()
                call.resolve(["ok": true])
            }
        }
    }
}
