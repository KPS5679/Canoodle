import Foundation

/// A lightweight user row returned from search.
nonisolated struct UserSearchResult: Identifiable, Equatable {
    let id: String
    let username: String
    let profileImage: String?
    let bio: String
}

nonisolated enum FirestoreError: LocalizedError {
    case invalidResponse
    case server(Int)

    var errorDescription: String? {
        switch self {
        case .invalidResponse: return "Unexpected response from the server."
        case .server(let code): return "Server error (\(code)). Please try again."
        }
    }
}

/// Typed Firestore REST value.
nonisolated indirect enum FirestoreValue: Codable {
    case string(String)
    case integer(String)
    case double(Double)
    case boolean(Bool)
    case null
    case map([String: FirestoreValue])

    private enum CodingKeys: String, CodingKey {
        case stringValue, integerValue, doubleValue, booleanValue, nullValue, mapValue
    }

    private enum MapKeys: String, CodingKey {
        case fields
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        if let value = try container.decodeIfPresent(String.self, forKey: .stringValue) {
            self = .string(value)
        } else if let value = try container.decodeIfPresent(String.self, forKey: .integerValue) {
            self = .integer(value)
        } else if let value = try container.decodeIfPresent(Double.self, forKey: .doubleValue) {
            self = .double(value)
        } else if let value = try container.decodeIfPresent(Bool.self, forKey: .booleanValue) {
            self = .boolean(value)
        } else if let nested = try? container.nestedContainer(keyedBy: MapKeys.self, forKey: .mapValue) {
            let fields = try nested.decodeIfPresent([String: FirestoreValue].self, forKey: .fields) ?? [:]
            self = .map(fields)
        } else {
            self = .null
        }
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        switch self {
        case .string(let value): try container.encode(value, forKey: .stringValue)
        case .integer(let value): try container.encode(value, forKey: .integerValue)
        case .double(let value): try container.encode(value, forKey: .doubleValue)
        case .boolean(let value): try container.encode(value, forKey: .booleanValue)
        case .null: try container.encodeNil(forKey: .nullValue)
        case .map(let fields):
            var nested = container.nestedContainer(keyedBy: MapKeys.self, forKey: .mapValue)
            try nested.encode(fields, forKey: .fields)
        }
    }

    var stringValue: String? {
        if case .string(let value) = self { return value }
        return nil
    }

    var intValue: Int? {
        switch self {
        case .integer(let value): return Int(value)
        case .double(let value): return Int(value)
        default: return nil
        }
    }

    var boolValue: Bool? {
        if case .boolean(let value) = self { return value }
        return nil
    }

    var mapValue: [String: FirestoreValue]? {
        if case .map(let fields) = self { return fields }
        return nil
    }
}

private nonisolated struct FirestoreDocument: Codable {
    let name: String?
    let fields: [String: FirestoreValue]?
}

private nonisolated struct FirestoreListResponse: Codable {
    let documents: [FirestoreDocument]?
    let nextPageToken: String?
}

/// User profiles in the Firestore `users` collection via the REST API.
final class FirestoreUsersService {
    private let projectId = Config.EXPO_PUBLIC_FIREBASE_PROJECT_ID

    private var baseURL: String {
        "https://firestore.googleapis.com/v1/projects/\(projectId)/databases/(default)/documents"
    }

    func getUserProfile(uid: String, idToken: String?) async throws -> UserProfile? {
        guard let url = URL(string: "\(baseURL)/users/\(uid)") else { throw FirestoreError.invalidResponse }
        var request = URLRequest(url: url)
        applyAuth(&request, idToken: idToken)

        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw FirestoreError.invalidResponse }
        if http.statusCode == 404 { return nil }
        guard http.statusCode == 200 else { throw FirestoreError.server(http.statusCode) }

        let document = try JSONDecoder().decode(FirestoreDocument.self, from: data)
        return profile(uid: uid, fields: document.fields ?? [:])
    }

    func saveUserProfile(_ user: UserProfile, idToken: String?) async throws {
        let fieldNames = [
            "username", "email", "bio", "profileImage",
            "shagsCount", "singlePlayerCount", "starRatings", "isPrivate", "lastUpdated",
        ]
        let mask = fieldNames.map { "updateMask.fieldPaths=\($0)" }.joined(separator: "&")
        guard let url = URL(string: "\(baseURL)/users/\(user.id)?\(mask)") else { throw FirestoreError.invalidResponse }

        var request = URLRequest(url: url)
        request.httpMethod = "PATCH"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        applyAuth(&request, idToken: idToken)
        let document = FirestoreDocument(name: nil, fields: fields(from: user))
        request.httpBody = try JSONEncoder().encode(document)

        let (_, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, http.statusCode == 200 else {
            throw FirestoreError.server((response as? HTTPURLResponse)?.statusCode ?? -1)
        }
        print("Firestore: saved profile for uid \(user.id)")
    }

    /// Fetches up to 100 users and filters by username/email locally
    /// (case-insensitive partial match), excluding the given IDs.
    func searchUsers(query: String, excludeIds: [String], idToken: String?) async throws -> [UserSearchResult] {
        let normalized = query.lowercased().trimmingCharacters(in: .whitespacesAndNewlines)
        guard !normalized.isEmpty else { return [] }
        guard let url = URL(string: "\(baseURL)/users?pageSize=100") else { throw FirestoreError.invalidResponse }

        var request = URLRequest(url: url)
        applyAuth(&request, idToken: idToken)
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, http.statusCode == 200 else {
            throw FirestoreError.server((response as? HTTPURLResponse)?.statusCode ?? -1)
        }

        let list = try JSONDecoder().decode(FirestoreListResponse.self, from: data)
        let excluded = Set(excludeIds)
        var results: [UserSearchResult] = []

        for document in list.documents ?? [] {
            guard let name = document.name, let uid = name.split(separator: "/").last.map(String.init) else { continue }
            guard !excluded.contains(uid) else { continue }
            let fields = document.fields ?? [:]
            let username = fields["username"]?.stringValue ?? ""
            let email = fields["email"]?.stringValue ?? ""
            if username.lowercased().contains(normalized) || email.lowercased().contains(normalized) {
                results.append(UserSearchResult(
                    id: uid,
                    username: username,
                    profileImage: fields["profileImage"]?.stringValue,
                    bio: fields["bio"]?.stringValue ?? ""
                ))
            }
        }
        print("Firestore: search '\(normalized)' returned \(results.count) results")
        return Array(results.prefix(20))
    }

    private func applyAuth(_ request: inout URLRequest, idToken: String?) {
        if let idToken {
            request.setValue("Bearer \(idToken)", forHTTPHeaderField: "Authorization")
        }
    }

    private func fields(from user: UserProfile) -> [String: FirestoreValue] {
        var fields: [String: FirestoreValue] = [
            "username": .string(user.username),
            "email": .string(user.email),
            "bio": .string(user.bio),
            "shagsCount": .integer(String(user.shagsCount)),
            "singlePlayerCount": .integer(String(user.singlePlayerCount)),
            "isPrivate": .boolean(user.isPrivate),
            "lastUpdated": .string(ISO8601DateFormatter().string(from: Date())),
            "starRatings": .map([
                "one": .integer(String(user.starRatings.one)),
                "two": .integer(String(user.starRatings.two)),
                "three": .integer(String(user.starRatings.three)),
                "four": .integer(String(user.starRatings.four)),
                "five": .integer(String(user.starRatings.five)),
            ]),
        ]
        if let image = user.profileImage, !ImageStore.isLocal(image) {
            fields["profileImage"] = .string(image)
        } else {
            fields["profileImage"] = .null
        }
        return fields
    }

    private func profile(uid: String, fields: [String: FirestoreValue]) -> UserProfile {
        let ratings = fields["starRatings"]?.mapValue ?? [:]
        return UserProfile(
            id: uid,
            username: fields["username"]?.stringValue ?? "",
            email: fields["email"]?.stringValue ?? "",
            bio: fields["bio"]?.stringValue ?? "",
            profileImage: fields["profileImage"]?.stringValue,
            shagsCount: fields["shagsCount"]?.intValue ?? 0,
            singlePlayerCount: fields["singlePlayerCount"]?.intValue ?? 0,
            starRatings: StarRatings(
                one: ratings["one"]?.intValue ?? 0,
                two: ratings["two"]?.intValue ?? 0,
                three: ratings["three"]?.intValue ?? 0,
                four: ratings["four"]?.intValue ?? 0,
                five: ratings["five"]?.intValue ?? 0
            ),
            isPrivate: fields["isPrivate"]?.boolValue ?? false
        )
    }
}
