import SwiftUI

/// Root view: shows a loading state until auth is restored, then routes
/// to the login screen or the main tab experience.
struct ContentView: View {
    @Environment(AuthViewModel.self) private var auth

    var body: some View {
        Group {
            if !auth.isAuthReady {
                ZStack {
                    AppTheme.pink.background.ignoresSafeArea()
                    ProgressView()
                        .controlSize(.large)
                        .tint(AppTheme.pink.primary)
                }
            } else if auth.isAuthenticated {
                MainTabView()
            } else {
                LoginView()
            }
        }
        .animation(.easeInOut(duration: 0.25), value: auth.isAuthenticated)
    }
}
