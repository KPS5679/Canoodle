//
//  ShagMapsApp.swift
//  ShagMaps
//

import SwiftUI

@main
struct ShagMapsApp: App {
    @State private var auth: AuthViewModel
    @State private var app: AppViewModel

    init() {
        let authViewModel = AuthViewModel()
        _auth = State(initialValue: authViewModel)
        _app = State(initialValue: AppViewModel(auth: authViewModel))
    }

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environment(auth)
                .environment(app)
                .task {
                    await auth.bootstrap()
                }
        }
    }
}
