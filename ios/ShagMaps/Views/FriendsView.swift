import SwiftUI

/// Friends screen: live Firestore user search, friends list, and pending requests.
struct FriendsView: View {
    @Environment(AppViewModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    private enum FriendsTab {
        case friends
        case requests
    }

    @State private var searchQuery = ""
    @State private var isSearching = false
    @State private var searchResults: [UserSearchResult] = []
    @State private var activeTab: FriendsTab = .friends
    @State private var sentRequests: Set<String> = []
    @State private var requestSentMessage: String?
    @State private var friendToRemove: Friend?

    private let usersService = FirestoreUsersService()

    private var trimmedQuery: String {
        searchQuery.trimmingCharacters(in: .whitespaces)
    }

    var body: some View {
        VStack(spacing: 0) {
            DetailHeader(title: "Friends", theme: app.theme) {
                dismiss()
            }

            searchSection

            tabs

            ScrollView {
                LazyVStack(spacing: 12) {
                    if activeTab == .friends {
                        friendsList
                    } else {
                        requestsList
                    }
                }
                .padding(.horizontal, 16)
                .padding(.top, 12)
                .padding(.bottom, 24)
            }
        }
        .background(app.theme.background)
        .toolbar(.hidden, for: .navigationBar)
        .task(id: trimmedQuery) {
            await performSearch()
        }
        .alert("Request Sent", isPresented: Binding(
            get: { requestSentMessage != nil },
            set: { if !$0 { requestSentMessage = nil } }
        )) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(requestSentMessage ?? "")
        }
        .confirmationDialog(
            "Are you sure you want to remove \(friendToRemove?.username ?? "")?",
            isPresented: Binding(
                get: { friendToRemove != nil },
                set: { if !$0 { friendToRemove = nil } }
            ),
            titleVisibility: .visible
        ) {
            Button("Remove", role: .destructive) {
                if let friend = friendToRemove {
                    app.removeFriend(friend.id)
                }
                friendToRemove = nil
            }
            Button("Cancel", role: .cancel) {
                friendToRemove = nil
            }
        }
    }

    // MARK: - Search

    private var searchSection: some View {
        VStack(spacing: 8) {
            HStack(spacing: 12) {
                Image(systemName: "magnifyingglass")
                    .font(.system(size: 17))
                    .foregroundStyle(app.theme.textSecondary)
                TextField("Search for users...", text: $searchQuery)
                    .font(.system(size: 15))
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                if !searchQuery.isEmpty {
                    Button {
                        searchQuery = ""
                        searchResults = []
                    } label: {
                        Image(systemName: "xmark")
                            .font(.system(size: 14))
                            .foregroundStyle(app.theme.textSecondary)
                            .frame(width: 32, height: 32)
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .background(app.theme.background)
            .clipShape(.rect(cornerRadius: 16))
            .overlay {
                RoundedRectangle(cornerRadius: 16).stroke(app.theme.border, lineWidth: 1)
            }

            if !trimmedQuery.isEmpty {
                searchResultsSection
            }
        }
        .padding(16)
        .background(app.theme.cardBg)
    }

    @ViewBuilder
    private var searchResultsSection: some View {
        if isSearching {
            HStack(spacing: 10) {
                ProgressView()
                    .tint(app.theme.primary)
                Text("Searching users...")
                    .font(.system(size: 14, weight: .medium))
                    .foregroundStyle(app.theme.textSecondary)
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 20)
        } else if searchResults.isEmpty {
            Text("No users found matching \"\(trimmedQuery)\"")
                .font(.system(size: 14, weight: .medium))
                .foregroundStyle(app.theme.textSecondary)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 20)
        } else {
            ScrollView {
                LazyVStack(spacing: 0) {
                    ForEach(searchResults) { user in
                        searchResultRow(user)
                    }
                }
            }
            .frame(maxHeight: 280)
        }
    }

    private func searchResultRow(_ user: UserSearchResult) -> some View {
        HStack(spacing: 12) {
            NavigationLink(value: Route.user(user.id)) {
                HStack(spacing: 12) {
                    AvatarView(imageRef: user.profileImage, name: user.username, size: 44, theme: app.theme)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(user.username)
                            .font(.system(size: 16, weight: .semibold))
                            .foregroundStyle(app.theme.text)
                        if !user.bio.isEmpty {
                            Text(user.bio)
                                .font(.system(size: 13))
                                .foregroundStyle(app.theme.textSecondary)
                                .lineLimit(1)
                        }
                    }
                    Spacer()
                }
            }
            .buttonStyle(.plain)
            .simultaneousGesture(TapGesture().onEnded { Haptics.impact(.light) })

            if sentRequests.contains(user.id) {
                Image(systemName: "person.fill.checkmark")
                    .font(.system(size: 15))
                    .foregroundStyle(app.theme.textSecondary)
                    .frame(width: 36, height: 36)
                    .background(app.theme.background)
                    .clipShape(Circle())
            } else {
                Button {
                    Haptics.notify(.success)
                    app.sendFriendRequest(to: user.id, username: user.username)
                    sentRequests.insert(user.id)
                    requestSentMessage = "Friend request sent to \(user.username)"
                } label: {
                    Image(systemName: "person.badge.plus")
                        .font(.system(size: 15))
                        .foregroundStyle(.white)
                        .frame(width: 36, height: 36)
                        .background(app.theme.primary)
                        .clipShape(Circle())
                }
            }
        }
        .padding(.vertical, 12)
        .overlay(alignment: .bottom) {
            app.theme.border.frame(height: 1)
        }
    }

    private func performSearch() async {
        let query = trimmedQuery
        guard !query.isEmpty else {
            searchResults = []
            isSearching = false
            return
        }
        // Debounce keystrokes; the task is cancelled when the query changes.
        try? await Task.sleep(for: .milliseconds(400))
        guard !Task.isCancelled else { return }

        isSearching = true
        defer { isSearching = false }
        do {
            let excludeIds = [app.currentUser?.id ?? ""] + app.friends.map(\.id)
            let token = await app.auth.validIdToken()
            let results = try await usersService.searchUsers(
                query: query,
                excludeIds: excludeIds.filter { !$0.isEmpty },
                idToken: token
            )
            guard !Task.isCancelled else { return }
            searchResults = results
        } catch {
            print("Firestore user search error: \(error.localizedDescription)")
            searchResults = []
        }
    }

    // MARK: - Tabs

    private var tabs: some View {
        HStack(spacing: 0) {
            tabButton(title: "Friends (\(app.friends.count))", tab: .friends)
            tabButton(title: "Requests (\(app.pendingRequests.count))", tab: .requests)
        }
        .padding(.horizontal, 16)
    }

    private func tabButton(title: String, tab: FriendsTab) -> some View {
        Button {
            Haptics.impact(.light)
            activeTab = tab
        } label: {
            Text(title)
                .font(.system(size: 15, weight: .bold))
                .foregroundStyle(activeTab == tab ? app.theme.primary : app.theme.textSecondary)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 16)
                .overlay(alignment: .bottom) {
                    if activeTab == tab {
                        app.theme.primary.frame(height: 3)
                    }
                }
        }
    }

    // MARK: - Lists

    @ViewBuilder
    private var friendsList: some View {
        if app.friends.isEmpty {
            Text("No friends yet. Search above to find people!")
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(app.theme.textSecondary)
                .multilineTextAlignment(.center)
                .padding(.vertical, 60)
        } else {
            ForEach(app.friends) { friend in
                HStack(spacing: 12) {
                    NavigationLink(value: Route.user(friend.id)) {
                        HStack(spacing: 12) {
                            AvatarView(imageRef: friend.profileImage, name: friend.username, size: 48, theme: app.theme)
                            Text(friend.username)
                                .font(.system(size: 17, weight: .semibold))
                                .foregroundStyle(app.theme.text)
                            Spacer()
                        }
                    }
                    .buttonStyle(.plain)

                    Button {
                        friendToRemove = friend
                    } label: {
                        Image(systemName: "trash")
                            .font(.system(size: 15))
                            .foregroundStyle(app.theme.textSecondary)
                            .frame(width: 36, height: 36)
                            .background(app.theme.background)
                            .clipShape(Circle())
                    }
                }
                .padding(16)
                .background(app.theme.cardBg)
                .clipShape(.rect(cornerRadius: 16))
                .shadow(color: .black.opacity(0.06), radius: 4, y: 1)
            }
        }
    }

    @ViewBuilder
    private var requestsList: some View {
        if app.pendingRequests.isEmpty {
            Text("No pending friend requests")
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(app.theme.textSecondary)
                .padding(.vertical, 60)
        } else {
            ForEach(app.pendingRequests) { request in
                HStack(spacing: 12) {
                    AvatarView(imageRef: request.fromProfileImage, name: request.fromUsername, size: 48, theme: app.theme)
                    Text(request.fromUsername)
                        .font(.system(size: 17, weight: .semibold))
                        .foregroundStyle(app.theme.text)
                    Spacer()
                    Button {
                        Haptics.notify(.success)
                        app.acceptFriendRequest(request.id)
                    } label: {
                        Image(systemName: "checkmark")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundStyle(.white)
                            .frame(width: 36, height: 36)
                            .background(app.theme.primary)
                            .clipShape(Circle())
                    }
                    Button {
                        Haptics.impact(.medium)
                        app.rejectFriendRequest(request.id)
                    } label: {
                        Image(systemName: "xmark")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundStyle(app.theme.textSecondary)
                            .frame(width: 36, height: 36)
                            .background(app.theme.background)
                            .clipShape(Circle())
                    }
                }
                .padding(16)
                .background(app.theme.cardBg)
                .clipShape(.rect(cornerRadius: 16))
                .shadow(color: .black.opacity(0.06), radius: 4, y: 1)
            }
        }
    }
}
