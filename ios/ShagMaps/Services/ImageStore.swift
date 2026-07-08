import UIKit

/// Saves picked photos into the app's Documents directory and resolves
/// `local://` references back into images. Remote (https) refs are left as-is.
nonisolated enum ImageStore {
    private static let scheme = "local://"

    private static var directory: URL {
        let base = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        let dir = base.appendingPathComponent("Images", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }

    static func isLocal(_ ref: String) -> Bool {
        ref.hasPrefix(scheme)
    }

    /// Saves JPEG data and returns a stable `local://<name>.jpg` reference.
    static func saveJPEG(_ image: UIImage, quality: CGFloat = 0.8) -> String? {
        guard let data = image.jpegData(compressionQuality: quality) else { return nil }
        let name = UUID().uuidString + ".jpg"
        let url = directory.appendingPathComponent(name)
        do {
            try data.write(to: url)
            return scheme + name
        } catch {
            print("ImageStore: failed to write image - \(error.localizedDescription)")
            return nil
        }
    }

    static func image(for ref: String) -> UIImage? {
        guard isLocal(ref) else { return nil }
        let name = String(ref.dropFirst(scheme.count))
        let url = directory.appendingPathComponent(name)
        return UIImage(contentsOfFile: url.path)
    }
}
