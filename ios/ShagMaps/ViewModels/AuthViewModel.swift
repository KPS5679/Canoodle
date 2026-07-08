import Foundation
import Observation

/// Owns the Firebase auth session and the current user's Firestore profile.
@Observable
final class AuthViewModel {
    private(set) var session: AuthSession?
    private(set) var user: UserProfile?
    private(set) var isAuthReady = false

    private let authService = FirebaseAuthService()
    private let usersService = FirestoreUsersService()
    private let sessionKey = "authSession"

    var isAuthenticated: Bool { session != nil }

    /// Restores a persisted session on launch and loads the Firestore profile.
    func bootstrap() async {
        defer { isAuthReady = true }
        guard let stored = KeychainHelper.load(AuthSession.self, key: sessionKey) else { return }
        session = stored
        if stored.expiresAt <= Date() {
            await refreshSession()
            if session == nil { return }
        }
        await loadOrCreateProfile()
    }

    func signIn(email: String, password: String) async throws {
        let newSession = try await authService.signIn(email: email, password: password)
        setSession(newSession)
        await loadOrCreateProfile()
    }

    func signUp(username: String, email: String, password: String) async throws {
        var newSession = try await authService.signUp(email: email, password: password)
        do {
            try await authService.updateDisplayName(username, idToken: newSession.idToken)
            newSession.displayName = username
        } catch {
            print("Failed to set display name: \(error.localizedDescription)")
            newSession.displayName = username
        }
        setSession(newSession)
        await loadOrCreateProfile()
    }

    func signInWithApple(identityToken: String, rawNonce: String, fullName: String?) async throws {
        var newSession = try await authService.signInWithApple(identityToken: identityToken, rawNonce: rawNonce)
        if newSession.displayName.isEmpty, let fullName, !fullName.isEmpty {
            try? await authService.updateDisplayName(fullName, idToken: newSession.idToken)
            newSession.displayName = fullName
        }
        setSession(newSession)
        await loadOrCreateProfile()
    }

    func signOut() {
        print("Signing out")
        session = nil
        user = nil
        KeychainHelper.delete(key: sessionKey)
    }

    /// Applies a local profile mutation and persists it to Firestore.
    func updateProfile(_ mutate: (inout UserProfile) -> Void) {
        guard var current = user else { return }
        mutate(&current)
        user = current
        let snapshot = current
        Task {
            do {
                try await usersService.saveUserProfile(snapshot, idToken: await validIdToken())
            } catch {
                print("Failed to save profile to Firestore: \(error.localizedDescription)")
            }
        }
    }

    /// Returns a non-expired ID token, refreshing if needed.
    func validIdToken() async -> String? {
        guard let current = session else { return nil }
        if current.expiresAt > Date().addingTimeInterval(60) { return current.idToken }
        await refreshSession()
        return session?.idToken
    }

    private func refreshSession() async {
        guard let current = session else { return }
        do {
            let refreshed = try await authService.refresh(refreshToken: current.refreshToken)
            var updated = current
            updated.idToken = refreshed.idToken
            updated.refreshToken = refreshed.refreshToken
            updated.expiresAt = refreshed.expiresAt
            setSession(updated)
        } catch {
            print("Token refresh failed, signing out: \(error.localizedDescription)")
            signOut()
        }
    }

    private func setSession(_ newSession: AuthSession) {
        session = newSession
        KeychainHelper.save(newSession, key: sessionKey)
    }

    private func fallbackProfile(for currentSession: AuthSession) -> UserProfile {
        let usernameFromEmail = currentSession.email.split(separator: "@").first.map(String.init) ?? "User"
        return UserProfile(
            id: currentSession.uid,
            username: currentSession.displayName.isEmpty ? usernameFromEmail : currentSession.displayName,
            email: currentSession.email,
            bio: "",
            profileImage: nil,
            shagsCount: 0,
            singlePlayerCount: 0,
            starRatings: StarRatings(),
            isPrivate: false
        )
    }

    private func loadOrCreateProfile() async {
        guard let currentSession = session else { return }
        do {
            let token = await validIdToken()
            if let existing = try await usersService.getUserProfile(uid: currentSession.uid, idToken: token),
               !existing.username.isEmpty || !existing.email.isEmpty {
                print("Loaded Firestore profile for \(existing.username)")
                user = existing
            } else {
                let fresh = fallbackProfile(for: currentSession)
                user = fresh
                print("No Firestore profile found, creating one for \(fresh.username)")
                try await usersService.saveUserProfile(fresh, idToken: token)
            }
        } catch {
            print("Failed to load Firestore profile: \(error.localizedDescription)")
            if user == nil {
                user = fallbackProfile(for: currentSession)
            }
        }
    }
}
