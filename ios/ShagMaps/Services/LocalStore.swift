import Foundation

/// Local persistence for pins, posts, friends, requests, and messages
/// (mirrors the AsyncStorage keys used by the companion app).
nonisolated enum LocalStore {
    static func load<T: Decodable>(_ type: T.Type, key: String) -> T? {
        guard let data = UserDefaults.standard.data(forKey: key) else { return nil }
        do {
            return try JSONDecoder().decode(type, from: data)
        } catch {
            print("LocalStore: failed to decode \(key), resetting - \(error.localizedDescription)")
            UserDefaults.standard.removeObject(forKey: key)
            return nil
        }
    }

    static func save<T: Encodable>(_ value: T, key: String) {
        do {
            let data = try JSONEncoder().encode(value)
            UserDefaults.standard.set(data, forKey: key)
        } catch {
            print("LocalStore: failed to encode \(key) - \(error.localizedDescription)")
        }
    }
}
