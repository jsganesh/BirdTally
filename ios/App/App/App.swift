import SwiftUI
import Capacitor

@main
struct CapacitorApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate

    var body: some Scene {
        WindowGroup {
            CapacitorView()
                .ignoresSafeArea()
                .onOpenURL { url in
                    SceneDelegateProxy.shared.handle(openURL: IncomingFile.readableCopy(of: url))
                }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    SceneDelegateProxy.shared.handle(userActivity: activity)
                }
        }
    }
}

/// A backup or trip file opened in BirdTally from Files, AirDrop or Mail arrives as a security-scoped URL, which
/// the web layer cannot read. Copy it into the app's temporary folder first; the web app imports the copy and
/// deletes it. Any other URL passes through unchanged.
enum IncomingFile {
    static func readableCopy(of url: URL) -> URL {
        guard url.isFileURL else { return url }
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("Incoming", isDirectory: true)
        let copy = folder.appendingPathComponent("\(UUID().uuidString)-\(url.lastPathComponent)")
        var copied = false
        var coordinatorError: NSError?
        NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &coordinatorError) { readable in
            do {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                try FileManager.default.copyItem(at: readable, to: copy)
                copied = true
            } catch {
                copied = false
            }
        }
        return copied ? copy : url
    }
}
