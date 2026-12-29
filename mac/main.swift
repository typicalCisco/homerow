// Homerow Typing for Mac: one window that shows the same app folder as Windows and Linux, using the
// web engine that comes with macOS. No other browser is needed.
import Cocoa
import UniformTypeIdentifiers
import WebKit

/// Serves the app's files at homerow://app/. A fixed address keeps your results findable wherever the app is moved.
final class Files: NSObject, WKURLSchemeHandler {
    let root = Bundle.main.resourceURL!.appendingPathComponent("app").standardizedFileURL

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let url = task.request.url!, file = root.appendingPathComponent(url.path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            return task.didFailWithError(URLError(.fileDoesNotExist))
        }
        let type = UTType(filenameExtension: file.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        let text = type.hasPrefix("text/") || type.hasSuffix("javascript")
        task.didReceive(URLResponse(url: url, mimeType: type, expectedContentLength: data.count, textEncodingName: text ? "utf-8" : nil))
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

final class App: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKDownloadDelegate {
    /// Scroll bars follow the window, which is dark or light to match the theme. Menus get a plain arrow in place of the system's glossy button.
    static let look = """
        :root { color-scheme: light dark; }
        select { appearance: none; padding-right: 26px !important; background-repeat: no-repeat !important; background-size: 5px 5px !important;
          background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%) !important;
          background-position: calc(100% - 14px) 55%, calc(100% - 9px) 55% !important; }
        """
    static let home = URL(string: "homerow://app/index.html")!
    var window: NSWindow!, web: WKWebView!
    var panel: NSSavePanel? // the open or save panel on screen, if any
    private var pageColor: NSKeyValueObservation?
    private var saved: [WKDownload: (file: URL, name: String)] = [:]

    func applicationDidFinishLaunching(_ note: Notification) {
        // A typing test needs exactly the keys you press: no accent menu on a held key, and no smart punctuation.
        for key in ["ApplePressAndHoldEnabled", "WebAutomaticQuoteSubstitutionEnabled", "WebAutomaticDashSubstitutionEnabled",
                    "WebAutomaticTextReplacementEnabled", "WebAutomaticSpellingCorrectionEnabled", "WebContinuousSpellCheckingEnabled",
                    "NSAutomaticPeriodSubstitutionEnabled", "NSAutomaticCapitalizationEnabled"] {
            UserDefaults.standard.set(false, forKey: key)
        }
        NSWindow.allowsAutomaticWindowTabbing = false
        NSApp.mainMenu = menu()

        let setup = WKWebViewConfiguration()
        setup.setURLSchemeHandler(Files(), forURLScheme: "homerow")
        setup.userContentController.addUserScript(WKUserScript(source: "document.documentElement.append(Object.assign(document.createElement('style'), { textContent: `\(App.look)` }))",
                                                               injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1180, height: 800), configuration: setup)
        web.uiDelegate = self
        web.navigationDelegate = self
        web.isHidden = true // until the page is there, so the window doesn't flash white

        window = NSWindow(contentRect: web.frame, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = "Homerow Typing"
        window.backgroundColor = NSColor(red: 0x32 / 255, green: 0x34 / 255, blue: 0x37 / 255, alpha: 1)
        window.contentView = NSView(frame: web.frame)
        window.contentView!.addSubview(web)
        web.autoresizingMask = [.width, .height]
        window.contentMinSize = NSSize(width: 480, height: 400)
        window.isReleasedWhenClosed = false
        window.titlebarAppearsTransparent = true
        window.appearance = NSAppearance(named: .darkAqua)
        pageColor = web.observe(\.underPageBackgroundColor) { [unowned self] web, _ in // the theme's background
            guard !web.isHidden, let color = web.underPageBackgroundColor.usingColorSpace(.sRGB) else { return }
            let light = 0.3 * color.redComponent + 0.6 * color.greenComponent + 0.1 * color.blueComponent > 0.5
            window.backgroundColor = color
            window.appearance = NSAppearance(named: light ? .aqua : .darkAqua)
        }
        window.center()
        window.setFrameAutosaveName("main")
        window.makeKeyAndOrderFront(nil)
        web.load(URLRequest(url: App.home))
        NSApp.activate(ignoringOtherApps: true)
        #if TESTING
        Bridge.start(self)
        #endif
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { true }
    func applicationSupportsSecureRestorableState(_ app: NSApplication) -> Bool { true }

    private func menu() -> NSMenu {
        let bar = NSMenu(), name = "Homerow Typing"
        func add(_ title: String, _ items: [(String, Selector, String, NSEvent.ModifierFlags)?]) -> NSMenu {
            let menu = NSMenu(title: title), holder = NSMenuItem()
            for item in items {
                guard let (label, action, key, flags) = item else { menu.addItem(.separator()); continue }
                menu.addItem(withTitle: label, action: action, keyEquivalent: key).keyEquivalentModifierMask = flags
            }
            holder.submenu = menu
            bar.addItem(holder)
            return menu
        }
        _ = add(name, [
            ("About \(name)", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), "", []), nil,
            ("Hide \(name)", #selector(NSApplication.hide(_:)), "h", .command),
            ("Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]), nil,
            ("Quit \(name)", #selector(NSApplication.terminate(_:)), "q", .command)])
        _ = add("Edit", [
            ("Undo", Selector(("undo:")), "z", .command), ("Redo", Selector(("redo:")), "z", [.command, .shift]), nil,
            ("Cut", #selector(NSText.cut(_:)), "x", .command), ("Copy", #selector(NSText.copy(_:)), "c", .command),
            ("Paste", #selector(NSText.paste(_:)), "v", .command), ("Select All", #selector(NSText.selectAll(_:)), "a", .command)])
        _ = add("View", [("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control])])
        NSApp.windowsMenu = add("Window", [
            ("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m", .command), ("Close", #selector(NSWindow.performClose(_:)), "w", .command)])
        return bar
    }

    // --- the page -------------------------------------------------------------
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        web.isHidden = false
        window.makeFirstResponder(web)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { web.load(URLRequest(url: App.home)) }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let url = action.request.url
        if action.shouldPerformDownload { return decisionHandler(.download) }
        if url?.scheme == "homerow" { return decisionHandler(.allow) }
        if let url, url.scheme == "https", action.navigationType == .linkActivated { NSWorkspace.shared.open(url) }
        decisionHandler(.cancel)
    }

    // --- questions from the page --------------------------------------------------
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = NSAlert()
        alert.messageText = message
        alert.addButton(withTitle: "OK")
        alert.addButton(withTitle: "Cancel")
        alert.beginSheetModal(for: window) { completionHandler($0 == .alertFirstButtonReturn) }
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let open = NSOpenPanel()
        panel = open
        open.beginSheetModal(for: window) { [self] answer in
            panel = nil
            completionHandler(answer == .OK ? open.urls : nil)
        }
    }

    // --- Save backup and Export CSV: write the file first, then ask where to put it ----------
    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename name: String, completionHandler: @escaping (URL?) -> Void) {
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        saved[download] = (file, name)
        completionHandler(file)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let (file, name) = saved.removeValue(forKey: download) else { return }
        let save = NSSavePanel()
        save.nameFieldStringValue = name
        panel = save
        save.beginSheetModal(for: window) { [self] answer in
            panel = nil
            defer { try? FileManager.default.removeItem(at: file) }
            guard answer == .OK, let target = save.url else { return }
            // The panel has already asked before replacing a file.
            do { try Data(contentsOf: file).write(to: target, options: .atomic) } catch { NSAlert(error: error).beginSheetModal(for: window) }
        }
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        saved[download] = nil
        NSAlert(error: error).beginSheetModal(for: window)
    }
}

let app = App()
NSApplication.shared.setActivationPolicy(.regular)
NSApp.delegate = app
NSApp.run()
