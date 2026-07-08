import Foundation

/// Persisted Firebase authentication session.
nonisolated struct AuthSession: Codable, Equatable {
    var uid: String
    var email: String
    var displayName: String
    var idToken: String
    var refreshToken: String
    var expiresAt: Date
}

nonisolated struct RefreshedToken {
    let idToken: String
    let refreshToken: String
    let expiresAt: Date
}

nonisolated enum AuthServiceError: LocalizedError {
    case server(String)
    case invalidResponse

    var errorDescription: String? {
        switch self {
        case .server(let code):
            switch true {
            case code.hasPrefix("EMAIL_NOT_FOUND"): return "No account found with this email."
            case code.hasPrefix("INVALID_PASSWORD"): return "Incorrect password."
            case code.hasPrefix("INVALID_LOGIN_CREDENTIALS"): return "Invalid email or password."
            case code.hasPrefix("EMAIL_EXISTS"): return "An account with this email already exists."
            case code.hasPrefix("WEAK_PASSWORD"): return "Password should be at least 6 characters."
            case code.hasPrefix("INVALID_EMAIL"): return "Please enter a valid email address."
            case code.hasPrefix("TOO_MANY_ATTEMPTS_TRY_LATER"): return "Too many attempts. Please try again later."
            default: return "Something went wrong. Please try again."
            }
        case .invalidResponse:
            return "Something went wrong. Please try again."
        }
    }
}

private nonisolated struct IdentityResponse: Codable {
    let localId: String
    let email: String?
    let displayName: String?
    let idToken: String
    let refreshToken: String
    let expiresIn: String?
}

private nonisolated struct TokenResponse: Codable {
    let idToken: String
    let refreshToken: String
    let userId: String
    let expiresIn: String

    enum CodingKeys: String, CodingKey {
        case idToken = "id_token"
        case refreshToken = "refresh_token"
        case userId = "user_id"
        case expiresIn = "expires_in"
    }
}

private nonisolated struct APIErrorResponse: Codable {
    nonisolated struct Detail: Codable {
        let message: String
    }
    let error: Detail
}

/// Firebase Authentication over the Identity Toolkit REST API.
final class FirebaseAuthService {
    private let apiKey = Config.EXPO_PUBLIC_FIREBASE_API_KEY
    private let authDomain = Config.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN

    func signIn(email: String, password: String) async throws -> AuthSession {
        let body: [String: Any] = ["email": email, "password": password, "returnSecureToken": true]
        let response: IdentityResponse = try await post(endpoint: "accounts:signInWithPassword", body: body)
        return session(from: response)
    }

    func signUp(email: String, password: String) async throws -> AuthSession {
        let body: [String: Any] = ["email": email, "password": password, "returnSecureToken": true]
        let response: IdentityResponse = try await post(endpoint: "accounts:signUp", body: body)
        return session(from: response)
    }

    func updateDisplayName(_ displayName: String, idToken: String) async throws {
        let body: [String: Any] = ["idToken": idToken, "displayName": displayName, "returnSecureToken": false]
        let _: IdentityResponse = try await post(endpoint: "accounts:update", body: body)
    }

    func signInWithApple(identityToken: String, rawNonce: String) async throws -> AuthSession {
        let postBody = "id_token=\(identityToken)&providerId=apple.com&nonce=\(rawNonce)"
        let body: [String: Any] = [
            "postBody": postBody,
            "requestUri": "https://\(authDomain)",
            "returnSecureToken": true,
        ]
        let response: IdentityResponse = try await post(endpoint: "accounts:signInWithIdp", body: body)
        return session(from: response)
    }

    func refresh(refreshToken: String) async throws -> RefreshedToken {
        guard let url = URL(string: "https://securetoken.googleapis.com/v1/token?key=\(apiKey)") else {
            throw AuthServiceError.invalidResponse
        }
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        request.httpBody = "grant_type=refresh_token&refresh_token=\(refreshToken)".data(using: .utf8)

        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw AuthServiceError.invalidResponse }
        guard http.statusCode == 200 else {
            throw AuthServiceError.server(errorCode(from: data))
        }
        let token = try JSONDecoder().decode(TokenResponse.self, from: data)
        let seconds = TimeInterval(token.expiresIn) ?? 3600
        return RefreshedToken(
            idToken: token.idToken,
            refreshToken: token.refreshToken,
            expiresAt: Date().addingTimeInterval(seconds)
        )
    }

    private func session(from response: IdentityResponse) -> AuthSession {
        let seconds = TimeInterval(response.expiresIn ?? "3600") ?? 3600
        return AuthSession(
            uid: response.localId,
            email: response.email ?? "",
            displayName: response.displayName ?? "",
            idToken: response.idToken,
            refreshToken: response.refreshToken,
            expiresAt: Date().addingTimeInterval(seconds)
        )
    }

    private func post<T: Decodable>(endpoint: String, body: [String: Any]) async throws -> T {
        guard let url = URL(string: "https://identitytoolkit.googleapis.com/v1/\(endpoint)?key=\(apiKey)") else {
            throw AuthServiceError.invalidResponse
        }
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: body)

        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw AuthServiceError.invalidResponse }
        guard http.statusCode == 200 else {
            let code = errorCode(from: data)
            print("Auth error: \(code)")
            throw AuthServiceError.server(code)
        }
        return try JSONDecoder().decode(T.self, from: data)
    }

    private func errorCode(from data: Data) -> String {
        (try? JSONDecoder().decode(APIErrorResponse.self, from: data))?.error.message ?? "UNKNOWN"
    }
}
