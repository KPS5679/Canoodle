import SwiftUI

/// Rankings tab: podium for the top users and the full list.
struct RankingsView: View {
    @Environment(AppViewModel.self) private var app

    private struct RankedUser: Identifiable {
        let id: String
        let username: String
        let count: Int
        let profileImage: String?
    }

    private var rankings: [RankedUser] {
        guard let user = app.currentUser else { return [] }
        return [
            RankedUser(
                id: user.id,
                username: user.username,
                count: app.isSinglePlayerMode ? user.singlePlayerCount : user.shagsCount,
                profileImage: user.profileImage
            )
        ]
    }

    var body: some View {
        VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 4) {
                Text("Rankings")
                    .font(.system(size: 28, weight: .heavy))
                    .foregroundStyle(app.theme.primary)
                Text("\(app.isSinglePlayerMode ? "Single Player" : "Standard") Mode")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(app.theme.textSecondary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 20)
            .padding(.vertical, 12)
            .background(app.theme.cardBg)
            .overlay(alignment: .bottom) {
                app.theme.border.frame(height: 1)
            }

            ScrollView {
                VStack(spacing: 24) {
                    HStack(alignment: .top, spacing: 12) {
                        ForEach(Array(rankings.prefix(3).enumerated()), id: \.element.id) { index, user in
                            podiumCard(user: user, rank: index)
                        }
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 24)

                    VStack(alignment: .leading, spacing: 0) {
                        Text("All Rankings")
                            .font(.system(size: 18, weight: .heavy))
                            .foregroundStyle(app.theme.text)
                            .padding(.bottom, 16)
                        ForEach(Array(rankings.enumerated()), id: \.element.id) { index, user in
                            listRow(user: user, rank: index + 1)
                        }
                    }
                    .padding(16)
                    .background(app.theme.cardBg)
                    .clipShape(.rect(cornerRadius: 20))
                    .shadow(color: .black.opacity(0.08), radius: 8, y: 2)
                    .padding(.horizontal, 16)
                }
                .padding(.bottom, 24)
            }
        }
        .background(app.theme.background)
        .toolbar(.hidden, for: .navigationBar)
    }

    private func rankIcon(for rank: Int) -> some View {
        Group {
            switch rank {
            case 0:
                Image(systemName: "crown.fill")
                    .font(.system(size: 28))
                    .foregroundStyle(Color(hex: 0xFFD700))
            case 1:
                Image(systemName: "medal.fill")
                    .font(.system(size: 24))
                    .foregroundStyle(Color(hex: 0xC0C0C0))
            case 2:
                Image(systemName: "rosette")
                    .font(.system(size: 24))
                    .foregroundStyle(Color(hex: 0xCD7F32))
            default:
                EmptyView()
            }
        }
    }

    private func podiumCard(user: RankedUser, rank: Int) -> some View {
        Group {
            if user.id == app.currentUser?.id {
                podiumCardContent(user: user, rank: rank)
            } else {
                NavigationLink(value: Route.user(user.id)) {
                    podiumCardContent(user: user, rank: rank)
                }
                .buttonStyle(.plain)
            }
        }
    }

    private func podiumCardContent(user: RankedUser, rank: Int) -> some View {
        VStack(spacing: 8) {
            rankIcon(for: rank)
                .padding(.bottom, 4)
            AvatarView(imageRef: user.profileImage, name: user.username, size: 56, theme: app.theme)
            Text(user.username)
                .font(.system(size: 14, weight: .bold))
                .foregroundStyle(app.theme.text)
                .lineLimit(1)
            Text("\(user.count)")
                .font(.system(size: 16, weight: .heavy))
                .foregroundStyle(.white)
                .padding(.horizontal, 12)
                .padding(.vertical, 6)
                .background(app.theme.primary)
                .clipShape(.rect(cornerRadius: 12))
        }
        .frame(maxWidth: .infinity)
        .padding(16)
        .background(app.theme.cardBg)
        .clipShape(.rect(cornerRadius: 20))
        .shadow(color: .black.opacity(0.08), radius: 8, y: 2)
    }

    private func listRow(user: RankedUser, rank: Int) -> some View {
        HStack(spacing: 12) {
            Text("#\(rank)")
                .font(.system(size: 16, weight: .bold))
                .foregroundStyle(app.theme.textSecondary)
                .frame(width: 32, alignment: .leading)
            AvatarView(imageRef: user.profileImage, name: user.username, size: 40, theme: app.theme)
            Text(user.username)
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(app.theme.text)
            Spacer()
            Text("\(user.count)")
                .font(.system(size: 14, weight: .heavy))
                .foregroundStyle(app.theme.primary)
                .padding(.horizontal, 12)
                .padding(.vertical, 6)
                .background(app.theme.secondary)
                .clipShape(.rect(cornerRadius: 12))
        }
        .padding(.vertical, 12)
        .overlay(alignment: .bottom) {
            app.theme.border.frame(height: 1)
        }
    }
}
