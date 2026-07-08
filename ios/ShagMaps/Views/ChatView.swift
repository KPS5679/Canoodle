import SwiftUI

/// One-on-one chat with a friend.
struct ChatView: View {
    let userId: String

    @Environment(AppViewModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var messageText = ""

    private var friend: Friend? {
        app.friends.first { $0.id == userId }
    }

    private var chatMessages: [Message] {
        app.messages(with: userId)
    }

    var body: some View {
        VStack(spacing: 0) {
            header

            if friend == nil {
                Spacer()
                Text("User not found")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(app.theme.textSecondary)
                Spacer()
            } else {
                messagesScroll
                inputBar
            }
        }
        .background(app.theme.background)
        .toolbar(.hidden, for: .navigationBar)
        .onAppear {
            app.markMessagesAsRead(from: userId)
        }
        .onChange(of: chatMessages.count) {
            app.markMessagesAsRead(from: userId)
        }
    }

    private var header: some View {
        HStack {
            Button {
                Haptics.impact(.light)
                dismiss()
            } label: {
                Image(systemName: "arrow.left")
                    .font(.system(size: 20, weight: .semibold))
                    .foregroundStyle(app.theme.primary)
                    .frame(width: 44, height: 44, alignment: .leading)
            }
            Spacer()
            if let friend {
                NavigationLink(value: Route.user(friend.id)) {
                    HStack(spacing: 10) {
                        AvatarView(imageRef: friend.profileImage, name: friend.username, size: 36, theme: app.theme)
                        Text(friend.username)
                            .font(.system(size: 18, weight: .bold))
                            .foregroundStyle(app.theme.text)
                    }
                }
                .buttonStyle(.plain)
            }
            Spacer()
            Color.clear.frame(width: 44, height: 44)
        }
        .padding(.horizontal, 20)
        .background(app.theme.cardBg)
        .overlay(alignment: .bottom) {
            app.theme.border.frame(height: 1)
        }
    }

    private var messagesScroll: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(spacing: 8) {
                    if chatMessages.isEmpty {
                        Text("Start your conversation with \(friend?.username ?? "")")
                            .font(.system(size: 15))
                            .foregroundStyle(app.theme.textSecondary)
                            .padding(.vertical, 60)
                    }
                    ForEach(Array(chatMessages.enumerated()), id: \.element.id) { index, message in
                        let isFromMe = message.fromUserId == app.currentUser?.id
                        let showTimestamp = index == 0
                            || chatMessages[index - 1].timestamp < message.timestamp.addingTimeInterval(-300)

                        VStack(spacing: 12) {
                            if showTimestamp {
                                Text(TimeFormatting.clock(message.timestamp))
                                    .font(.system(size: 12))
                                    .foregroundStyle(app.theme.textSecondary)
                                    .padding(.vertical, 4)
                            }
                            HStack {
                                if isFromMe { Spacer(minLength: 60) }
                                Text(message.content)
                                    .font(.system(size: 15))
                                    .foregroundStyle(isFromMe ? .white : app.theme.text)
                                    .padding(.horizontal, 16)
                                    .padding(.vertical, 10)
                                    .background(isFromMe ? app.theme.primary : app.theme.cardBg)
                                    .clipShape(.rect(cornerRadius: 20))
                                if !isFromMe { Spacer(minLength: 60) }
                            }
                        }
                        .id(message.id)
                    }
                }
                .padding(16)
            }
            .scrollDismissesKeyboard(.interactively)
            .onChange(of: chatMessages.count) {
                if let last = chatMessages.last {
                    withAnimation {
                        proxy.scrollTo(last.id, anchor: .bottom)
                    }
                }
            }
            .onAppear {
                if let last = chatMessages.last {
                    proxy.scrollTo(last.id, anchor: .bottom)
                }
            }
        }
    }

    private var inputBar: some View {
        HStack(alignment: .bottom, spacing: 12) {
            TextField("Type a message...", text: $messageText, axis: .vertical)
                .font(.system(size: 15))
                .lineLimit(1...4)
                .padding(.horizontal, 16)
                .padding(.vertical, 10)
                .background(app.theme.background)
                .clipShape(.rect(cornerRadius: 22))
                .overlay {
                    RoundedRectangle(cornerRadius: 22).stroke(app.theme.border, lineWidth: 1)
                }
            Button {
                send()
            } label: {
                Image(systemName: "paperplane.fill")
                    .font(.system(size: 17))
                    .foregroundStyle(.white)
                    .frame(width: 44, height: 44)
                    .background(app.theme.primary)
                    .clipShape(Circle())
            }
            .disabled(messageText.trimmingCharacters(in: .whitespaces).isEmpty)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        .background(app.theme.cardBg)
        .overlay(alignment: .top) {
            app.theme.border.frame(height: 1)
        }
    }

    private func send() {
        let trimmed = messageText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        app.sendMessage(to: userId, content: trimmed)
        messageText = ""
    }
}
