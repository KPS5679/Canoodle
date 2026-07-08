import SwiftUI

/// List of conversations with unread badges.
struct MessagesListView: View {
    @Environment(AppViewModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(spacing: 0) {
            DetailHeader(title: "Messages", theme: app.theme) {
                dismiss()
            }

            ScrollView {
                LazyVStack(spacing: 12) {
                    if app.conversations.isEmpty {
                        VStack(spacing: 16) {
                            Image(systemName: "message")
                                .font(.system(size: 56))
                                .foregroundStyle(app.theme.textSecondary)
                            Text("No messages yet")
                                .font(.system(size: 20, weight: .bold))
                                .foregroundStyle(app.theme.textSecondary)
                            Text("Start a conversation with your friends!")
                                .font(.system(size: 15))
                                .foregroundStyle(app.theme.textSecondary)
                        }
                        .padding(.vertical, 120)
                    } else {
                        ForEach(app.conversations) { conversation in
                            NavigationLink(value: Route.chat(conversation.userId)) {
                                conversationRow(conversation)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                .padding(.horizontal, 16)
                .padding(.top, 12)
                .padding(.bottom, 24)
            }
        }
        .background(app.theme.background)
        .toolbar(.hidden, for: .navigationBar)
    }

    private func conversationRow(_ conversation: Conversation) -> some View {
        HStack(spacing: 12) {
            AvatarView(imageRef: conversation.profileImage, name: conversation.username, size: 56, theme: app.theme)
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text(conversation.username)
                        .font(.system(size: 17, weight: .bold))
                        .foregroundStyle(app.theme.text)
                    Spacer()
                    Text(TimeFormatting.relative(conversation.timestamp))
                        .font(.system(size: 13))
                        .foregroundStyle(app.theme.textSecondary)
                }
                HStack {
                    Text(conversation.lastMessage)
                        .font(.system(size: 15, weight: conversation.unreadCount > 0 ? .semibold : .regular))
                        .foregroundStyle(conversation.unreadCount > 0 ? app.theme.text : app.theme.textSecondary)
                        .lineLimit(1)
                    Spacer()
                    if conversation.unreadCount > 0 {
                        Text("\(conversation.unreadCount)")
                            .font(.system(size: 12, weight: .heavy))
                            .foregroundStyle(.white)
                            .padding(.horizontal, 8)
                            .frame(minWidth: 24, minHeight: 24)
                            .background(app.theme.primary)
                            .clipShape(Capsule())
                    }
                }
            }
        }
        .padding(16)
        .background(app.theme.cardBg)
        .clipShape(.rect(cornerRadius: 16))
        .shadow(color: .black.opacity(0.06), radius: 4, y: 1)
    }
}
