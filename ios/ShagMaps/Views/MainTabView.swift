import SwiftUI

/// The four-tab root: Map, Social, Rankings, Profile.
struct MainTabView: View {
    @Environment(AppViewModel.self) private var app

    enum Tab: Hashable {
        case map
        case social
        case rankings
        case profile
    }

    @State private var selectedTab: Tab = .map

    var body: some View {
        TabView(selection: $selectedTab) {
            MapScreen()
                .tabItem { Label("Map", systemImage: "mappin.and.ellipse") }
                .tag(Tab.map)

            NavigationStack {
                SocialFeedView()
                    .appDestinations()
            }
            .tabItem { Label("Social", systemImage: "person.2.fill") }
            .tag(Tab.social)

            NavigationStack {
                RankingsView()
                    .appDestinations()
            }
            .tabItem { Label("Rankings", systemImage: "trophy.fill") }
            .tag(Tab.rankings)

            NavigationStack {
                ProfileView(selectedTab: $selectedTab)
                    .appDestinations()
            }
            .tabItem { Label("Profile", systemImage: "person.fill") }
            .tag(Tab.profile)
        }
        .tint(app.theme.primary)
    }
}

extension View {
    /// Registers all shared navigation destinations for a tab's stack.
    func appDestinations() -> some View {
        navigationDestination(for: Route.self) { route in
            switch route {
            case .friends:
                FriendsView()
            case .user(let userId):
                UserProfileView(userId: userId)
            case .chat(let userId):
                ChatView(userId: userId)
            case .userMap(let userId, let username):
                UserMapView(userId: userId, username: username)
            case .post(let postId):
                PostDetailView(postId: postId)
            case .messages:
                MessagesListView()
            }
        }
    }
}
