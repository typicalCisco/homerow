// Only in the copy that the tests build, never in the download: lets test/mac-driver.mjs press keys and
// read the page. One JSON command per line on standard input, one JSON answer per line on standard output.
import Cocoa
import WebKit

enum Bridge {
    static func start(_ app: App) {
        Thread.detachNewThread {
            while let line = readLine() {
                let m = try! JSONSerialization.jsonObject(with: Data(line.utf8)) as! [String: Any]
                DispatchQueue.main.async { handle(app, m["do"] as! String, m["text"] as? String ?? "") { answer(m["id"]!, $0, $1) } }
            }
            DispatchQueue.main.async { NSApp.terminate(nil) }
        }
    }

    private static func answer(_ id: Any, _ value: Any?, _ error: String?) {
        let data = try! JSONSerialization.data(withJSONObject: ["id": id, "value": value ?? NSNull(), "error": error ?? NSNull()])
        FileHandle.standardOutput.write(data + Data("\n".utf8))
    }

    private static func handle(_ app: App, _ what: String, _ text: String, _ done: @escaping (Any?, String?) -> Void) {
        switch what {
        case "run": // the answer comes back as JSON text
            app.web.callAsyncJavaScript(text, in: nil, in: .page) {
                switch $0 {
                case .success(let value): done(value is NSNull ? nil : value, nil)
                case .failure(let error as NSError): done(nil, "\(error.userInfo["WKJavaScriptExceptionMessage"] ?? error)")
                }
            }
        case "key": press(app, text); done(nil, nil)
        case "reload": app.web.reload(); done(nil, nil)
        case "shot":
            app.web.takeSnapshot(with: nil) { image, error in
                let png = image.flatMap { $0.tiffRepresentation }.flatMap { NSBitmapImageRep(data: $0) }?.representation(using: .png, properties: [:])
                done(png?.base64EncodedString(), png == nil ? "no picture: \(String(describing: error))" : nil)
            }
        case "sheet": // what is asked: "panel" for open or save, or an alert's text
            done(app.panel != nil ? "panel" : app.window.attachedSheet.map { words($0.contentView!) }, nil)
        case "folder": app.panel?.directoryURL = URL(fileURLWithPath: text); done(nil, nil)
        case "ok": app.panel?.ok(nil); done(nil, nil)
        case "click": button(app.window.attachedSheet!.contentView!, text)!.performClick(nil); done(nil, nil)
        default: done(nil, "unknown command \(what)")
        }
    }

    private static func words(_ view: NSView) -> String {
        ([(view as? NSTextField)?.stringValue ?? ""] + view.subviews.map(words)).filter { !$0.isEmpty }.joined(separator: " ")
    }

    private static func button(_ view: NSView, _ title: String) -> NSButton? {
        if let b = view as? NSButton, b.title == title { return b }
        return view.subviews.lazy.compactMap { button($0, title) }.first
    }

    // Real key events, as from a US keyboard, so they take the same way in as yours do.
    private static let rows: [(plain: String, shifted: String, codes: [UInt16])] = [
        ("`1234567890-=", "~!@#$%^&*()_+", [50, 18, 19, 20, 21, 23, 22, 26, 28, 25, 29, 27, 24]),
        ("qwertyuiop[]\\", "QWERTYUIOP{}|", [12, 13, 14, 15, 17, 16, 32, 34, 31, 35, 33, 30, 42]),
        ("asdfghjkl;'", "ASDFGHJKL:\"", [0, 1, 2, 3, 5, 4, 38, 40, 37, 41, 39]),
        ("zxcvbnm,./ ", "ZXCVBNM<>? ", [6, 7, 8, 9, 11, 45, 46, 43, 47, 44, 49]),
        ("\t\u{1b}\r\u{7f}", "", [48, 53, 36, 51]),
    ]

    private static func press(_ app: App, _ key: String) {
        var found: (code: UInt16, shift: Bool)?
        for row in rows {
            if let i = Array(row.plain).firstIndex(of: Character(key)) { found = (row.codes[i], false) }
            else if let i = Array(row.shifted).firstIndex(of: Character(key)) { found = (row.codes[i], true) }
        }
        guard let found else { fatalError("no key for \(key)") }
        for type in [NSEvent.EventType.keyDown, .keyUp] {
            app.window.sendEvent(NSEvent.keyEvent(with: type, location: .zero, modifierFlags: found.shift ? .shift : [], timestamp: ProcessInfo.processInfo.systemUptime,
                windowNumber: app.window.windowNumber, context: nil, characters: key, charactersIgnoringModifiers: key, isARepeat: false, keyCode: found.code)!)
        }
    }
}
