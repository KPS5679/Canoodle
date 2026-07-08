import SwiftUI

/// Another user's profile, fetched live from Firestore.
struct UserProfileView: View {
    let userId: String

    @Environment(AppViewModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    @State private var fetchedUser: UserProfile?
    @State private var isLoading = true

    private let usersService = FirestoreUsersService()

    private var isFriend: Bool {
        app.isFriend(userId)
    }

    private var isOwnProfile: Bool {
        app.currentUser?.id == userId
    }

    private var displayUser: UserProfile? {
        if let fetchedUser { return fetchedUser }
        guard let friend = app.friends.first(where: { $0.id == userId }) else { return nil }
        return UserProfile(
            id: friend.id,
            username: friend.username,
            email: "",
            bio: "",
            profileImage: friend.profileImage,
            shagsCount: 0,
            singlePlayerCount: 0,
            starRatings: StarRatings(),
            isPrivate: false
        )
    }

    var body: some View {
        VStack(spacing: 0) {
            DetailHeader(title: "Profile", theme: app.theme) {
                dismiss()
            }

            if isLoading {
                Spacer()
                ProgressView()
                    .controlSize(.large)
                    .tint(app.theme.primary)
                Spacer()
            } else if let user = displayUser {
                profileContent(user)
            } else {
                Spacer()
                Text("User not found")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(app.theme.textSecondary)
                Spacer()
            }
        }
        .background(app.theme.background)
        .toolbar(.hidden, for: .navigationBar)
        .task {
            await loadUser()
        }
    }

    private func loadUser() async {
        defer { isLoading = false }
        do {
            let token = await app.auth.validIdToken()
            fetchedUser = try await usersService.getUserProfile(uid: userId, idToken: token)
        } catch {
            print("Error fetching user profile from Firestore: \(error.localizedDescription)")
        }
    }

    private func profileContent(_ user: UserProfile) -> some View {
        let visibleStats = !user.isPrivate || isFriend
        return ScrollView {
            VStack(spacing: 16) {
                VStack(spacing: 8) {
                    AvatarView(imageRef: user.profileImage, name: user.username, size: 100, theme: app.theme)
                        .padding(.bottom, 8)
                    Text(user.username)
                        .font(.system(size: 24, weight: .heavy))
                        .foregroundStyle(app.theme.text)
                    if !user.bio.isEmpty {
                        Text(user.bio)
                            .font(.system(size: 15))
                            .foregroundStyle(app.theme.textSecondary)
                            .multilineTextAlignment(.center)
                            .lineSpacing(4)
                    }
                    if user.isPrivate && !isFriend {
                        HStack(spacing: 8) {
                            Image(systemName: "lock")
                                .font(.system(size: 14))
                            Text("Private Profile")
                                .font(.system(size: 14, weight: .semibold))
                        }
                        .foregroundStyle(app.theme.textSecondary)
                        .padding(.horizontal, 16)
                        .padding(.vertical, 8)
                        .background(app.theme.background)
                        .clipShape(.rect(cornerRadius: 12))
                        .padding(.top, 8)
                    }
                }
                .frame(maxWidth: .infinity)
                .padding(24)
                .background(app.theme.cardBg)
                .clipShape(.rect(cornerRadius: 20))
                .shadow(color: .black.opacity(0.08), radius: 8, y: 2)

                VStack(alignment: .leading, spacing: 16) {
                    Text("Experience Breakdown")
                        .font(.system(size: 20, weight: .heavy))
                        .foregroundStyle(app.theme.text)
                    HStack(spacing: 12) {
                        statItem(value: user.shagsCount + user.singlePlayerCount, label: "Total")
                        statItem(value: user.shagsCount, label: "Shags")
                        statItem(value: user.singlePlayerCount, label: "Single Player")
                    }
                    if visibleStats {
                        StarRatingsBreakdown(ratings: user.starRatings, theme: app.theme)
                    }
                }
                .padding(20)
                .background(app.theme.cardBg)
                .clipShape(.rect(cornerRadius: 20))
                .shadow(color: .black.opacity(0.08), radius: 8, y: 2)

                VStack(spacing: 12) {
                    if !isOwnProfile && !isFriend {
                        actionButton(icon: "person.badge.plus", title: "Add Friend", background: app.theme.primary, foreground: .white) {
                            Haptics.notify(.success)
                            app.sendFriendRequest(to: userId, username: user.username)
                        }
                    }

                    let mapUnlocked = isFriend || !user.isPrivate
                    NavigationLink(value: Route.userMap(userId, user.username)) {
                        actionLabel(
                            icon: "mappin.and.ellipse",
                            title: mapUnlocked ? "View Map" : "Map Locked",
                            background: mapUnlocked ? app.theme.primary : app.theme.border,
                            foreground: .white
                        )
                    }
                    .disabled(!mapUnlocked)

                    if !isOwnProfile {
                        NavigationLink(value: Route.chat(userId)) {
                            actionLabel(icon: "message", title: "Message", background: app.theme.cardBg, foreground: app.theme.primary)
                        }
                    }
                }
                .padding(.bottom, 32)
            }
            .padding(16)
        }
    }

    private func statItem(value: Int, label: String) -> some View {
        VStack(spacing: 4) {
            Text("\(value)")
                .font(.system(size: 28, weight: .heavy))
                .foregroundStyle(app.theme.primary)
            Text(label)
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(app.theme.textSecondary)
                .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 16)
        .background(app.theme.background)
        .clipShape(.rect(cornerRadius: 16))
    }

    private func actionButton(icon: String, title: String, background: Color, foreground: Color, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            actionLabel(icon: icon, title: title, background: background, foreground: foreground)
        }
    }

    private func actionLabel(icon: String, title: String, background: Color, foreground: Color) -> some View {
        HStack(spacing: 10) {
            Image(systemName: icon)
                .font(.system(size: 18))
            Text(title)
                .font(.system(size: 16, weight: .bold))
        }
        .foregroundStyle(foreground)
        .frame(maxWidth: .infinity)
        .padding(.vertical, 16)
        .background(background)
        .clipShape(.rect(cornerRadius: 16))
    }
}
