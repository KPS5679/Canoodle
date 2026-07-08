import SwiftUI
import AuthenticationServices
import CryptoKit

/// Email/password + Sign in with Apple authentication screen.
struct LoginView: View {
    @Environment(AuthViewModel.self) private var auth

    private enum AuthMode {
        case login
        case signup
    }

    @State private var mode: AuthMode = .login
    @State private var email = ""
    @State private var password = ""
    @State private var username = ""
    @State private var showPassword = false
    @State private var isLoading = false
    @State private var alertTitle = ""
    @State private var alertMessage: String?
    @State private var appeared = false
    @State private var currentNonce = ""

    private let theme = AppTheme.pink

    var body: some View {
        ZStack {
            theme.background.ignoresSafeArea()
            ScrollView {
                VStack(spacing: 40) {
                    header
                    form
                }
                .padding(.horizontal, 24)
                .padding(.vertical, 40)
                .frame(maxWidth: .infinity)
            }
            .scrollDismissesKeyboard(.interactively)
        }
        .opacity(appeared ? 1 : 0)
        .offset(y: appeared ? 0 : 30)
        .onAppear {
            withAnimation(.easeOut(duration: 0.6)) {
                appeared = true
            }
        }
        .alert(alertTitle, isPresented: Binding(
            get: { alertMessage != nil },
            set: { if !$0 { alertMessage = nil } }
        )) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(alertMessage ?? "")
        }
    }

    private var header: some View {
        VStack(spacing: 0) {
            Circle()
                .fill(theme.secondary)
                .frame(width: 80, height: 80)
                .overlay {
                    Text("📍").font(.system(size: 36))
                }
                .padding(.bottom, 24)
            Text(mode == .login ? "Welcome Back" : "Create Account")
                .font(.system(size: 32, weight: .heavy))
                .foregroundStyle(theme.text)
                .padding(.bottom, 10)
            Text(mode == .login
                 ? "Sign in to continue tracking your experiences"
                 : "Join and start mapping your adventures")
                .font(.system(size: 16))
                .foregroundStyle(theme.textSecondary)
                .multilineTextAlignment(.center)
                .padding(.horizontal, 16)
        }
    }

    private var form: some View {
        VStack(spacing: 14) {
            if mode == .signup {
                inputRow(icon: "person") {
                    TextField("Username", text: $username)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                }
            }

            inputRow(icon: "envelope") {
                TextField("Email", text: $email)
                    .keyboardType(.emailAddress)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
            }

            inputRow(icon: "lock") {
                Group {
                    if showPassword {
                        TextField("Password", text: $password)
                    } else {
                        SecureField("Password", text: $password)
                    }
                }
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()

                Button {
                    showPassword.toggle()
                } label: {
                    Image(systemName: showPassword ? "eye.slash" : "eye")
                        .foregroundStyle(theme.textSecondary)
                        .frame(width: 32, height: 32)
                }
            }

            Button {
                handleEmailAuth()
            } label: {
                HStack(spacing: 8) {
                    if isLoading {
                        ProgressView().tint(.white)
                    } else {
                        Text(mode == .login ? "Sign In" : "Create Account")
                            .font(.system(size: 17, weight: .bold))
                        Image(systemName: "arrow.right")
                            .font(.system(size: 16, weight: .semibold))
                    }
                }
                .foregroundStyle(.white)
                .frame(maxWidth: .infinity)
                .frame(height: 56)
                .background(theme.primary)
                .clipShape(.rect(cornerRadius: 14))
                .shadow(color: .black.opacity(0.15), radius: 8, y: 4)
            }
            .disabled(isLoading)
            .padding(.top, 6)

            HStack(spacing: 12) {
                theme.border.frame(height: 1)
                Text("or")
                    .font(.system(size: 14, weight: .medium))
                    .foregroundStyle(theme.textSecondary)
                theme.border.frame(height: 1)
            }
            .padding(.vertical, 8)

            SignInWithAppleButton(.signIn) { request in
                currentNonce = Self.randomNonce()
                request.requestedScopes = [.fullName, .email]
                request.nonce = Self.sha256(currentNonce)
            } onCompletion: { result in
                handleAppleResult(result)
            }
            .signInWithAppleButtonStyle(.black)
            .frame(height: 56)
            .clipShape(.rect(cornerRadius: 14))

            Button {
                Haptics.impact(.light)
                mode = mode == .login ? .signup : .login
                password = ""
            } label: {
                HStack(spacing: 0) {
                    Text(mode == .login ? "Don't have an account? " : "Already have an account? ")
                        .font(.system(size: 15))
                        .foregroundStyle(theme.textSecondary)
                    Text(mode == .login ? "Sign Up" : "Sign In")
                        .font(.system(size: 15, weight: .bold))
                        .foregroundStyle(theme.primary)
                }
                .padding(.vertical, 8)
            }
            .padding(.top, 12)
        }
    }

    private func inputRow(icon: String, @ViewBuilder content: () -> some View) -> some View {
        HStack(spacing: 12) {
            Image(systemName: icon)
                .font(.system(size: 18))
                .foregroundStyle(theme.textSecondary)
            content()
                .font(.system(size: 16))
                .foregroundStyle(theme.text)
        }
        .padding(.horizontal, 16)
        .frame(height: 56)
        .background(theme.cardBg)
        .clipShape(.rect(cornerRadius: 14))
        .overlay {
            RoundedRectangle(cornerRadius: 14)
                .stroke(theme.border, lineWidth: 1.5)
        }
    }

    private func handleEmailAuth() {
        let trimmedEmail = email.trimmingCharacters(in: .whitespaces)
        guard !trimmedEmail.isEmpty, !password.isEmpty else {
            Haptics.notify(.error)
            alertTitle = "Missing Fields"
            alertMessage = "Please enter your email and password."
            return
        }
        if mode == .signup && username.trimmingCharacters(in: .whitespaces).isEmpty {
            Haptics.notify(.error)
            alertTitle = "Missing Fields"
            alertMessage = "Please enter a username."
            return
        }

        isLoading = true
        Task {
            defer { isLoading = false }
            do {
                if mode == .login {
                    try await auth.signIn(email: trimmedEmail, password: password)
                } else {
                    try await auth.signUp(
                        username: username.trimmingCharacters(in: .whitespaces),
                        email: trimmedEmail,
                        password: password
                    )
                }
                Haptics.notify(.success)
            } catch {
                Haptics.notify(.error)
                alertTitle = "Authentication Error"
                alertMessage = error.localizedDescription
            }
        }
    }

    private func handleAppleResult(_ result: Result<ASAuthorization, Error>) {
        switch result {
        case .success(let authorization):
            guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
                  let tokenData = credential.identityToken,
                  let identityToken = String(data: tokenData, encoding: .utf8) else {
                Haptics.notify(.error)
                alertTitle = "Sign In Error"
                alertMessage = "No identity token received from Apple."
                return
            }
            let fullName = [credential.fullName?.givenName, credential.fullName?.familyName]
                .compactMap { $0 }
                .joined(separator: " ")
            let nonce = currentNonce
            isLoading = true
            Task {
                defer { isLoading = false }
                do {
                    try await auth.signInWithApple(
                        identityToken: identityToken,
                        rawNonce: nonce,
                        fullName: fullName.isEmpty ? nil : fullName
                    )
                    Haptics.notify(.success)
                } catch {
                    Haptics.notify(.error)
                    alertTitle = "Sign In Error"
                    alertMessage = error.localizedDescription
                }
            }
        case .failure(let error):
            let nsError = error as NSError
            if nsError.code == ASAuthorizationError.canceled.rawValue {
                print("Apple Sign In cancelled by user")
            } else {
                Haptics.notify(.error)
                alertTitle = "Sign In Error"
                alertMessage = "Apple Sign In failed. Please try again."
            }
        }
    }

    private static func randomNonce(length: Int = 32) -> String {
        let charset = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVXYZabcdefghijklmnopqrstuvwxyz-._")
        var result = ""
        for _ in 0..<length {
            result.append(charset[Int.random(in: 0..<charset.count)])
        }
        return result
    }

    private static func sha256(_ input: String) -> String {
        let hashed = SHA256.hash(data: Data(input.utf8))
        return hashed.compactMap { String(format: "%02x", $0) }.joined()
    }
}
