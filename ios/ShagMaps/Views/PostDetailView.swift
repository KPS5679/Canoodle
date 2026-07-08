import SwiftUI

/// Post detail with comments and a comment composer.
struct PostDetailView: View {
    let postId: String

    @Environment(AppViewModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var commentText = ""

    private var post: Post? {
        app.posts.first { $0.id == postId }
    }

    var body: some View {
        VStack(spacing: 0) {
            DetailHeader(title: "Post", theme: app.theme) {
                dismiss()
            }

            if let post {
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        PostCard(post: post, compact: false)

                        VStack(alignment: .leading, spacing: 16) {
                            Text("Comments (\(post.comments.count))")
                                .font(.system(size: 18, weight: .heavy))
                                .foregroundStyle(app.theme.text)

                            if post.comments.isEmpty {
                                VStack(spacing: 4) {
                                    Image(systemName: "message")
                                        .font(.system(size: 30))
                                        .foregroundStyle(app.theme.textSecondary)
                                        .padding(.bottom, 8)
                                    Text("No comments yet")
                                        .font(.system(size: 16, weight: .semibold))
                                        .foregroundStyle(app.theme.textSecondary)
                                    Text("Be the first to comment!")
                                        .font(.system(size: 14))
                                        .foregroundStyle(app.theme.textSecondary)
                                }
                                .frame(maxWidth: .infinity)
                                .padding(40)
                                .background(app.theme.cardBg)
                                .clipShape(.rect(cornerRadius: 20))
                                .shadow(color: .black.opacity(0.08), radius: 8, y: 2)
                            } else {
                                ForEach(post.comments) { comment in
                                    commentCard(comment)
                                }
                            }
                        }
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 16)
                    .padding(.bottom, 24)
                }
                .scrollDismissesKeyboard(.interactively)

                commentInput
            } else {
                Spacer()
                Text("Post not found")
                    .font(.system(size: 16))
                    .foregroundStyle(app.theme.textSecondary)
                Spacer()
            }
        }
        .background(app.theme.background)
        .toolbar(.hidden, for: .navigationBar)
    }

    private func commentCard(_ comment: Comment) -> some View {
        HStack(alignment: .top, spacing: 12) {
            AvatarView(imageRef: comment.profileImage, name: comment.username, size: 36, theme: app.theme)
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Text(comment.username)
                        .font(.system(size: 15, weight: .bold))
                        .foregroundStyle(app.theme.text)
                    Spacer()
                    Text(TimeFormatting.relative(comment.timestamp))
                        .font(.system(size: 12))
                        .foregroundStyle(app.theme.textSecondary)
                }
                Text(comment.content)
                    .font(.system(size: 14))
                    .foregroundStyle(app.theme.text)
                    .lineSpacing(3)
            }
        }
        .padding(16)
        .background(app.theme.cardBg)
        .clipShape(.rect(cornerRadius: 16))
        .shadow(color: .black.opacity(0.05), radius: 4, y: 1)
    }

    private var commentInput: some View {
        HStack(spacing: 12) {
            AvatarView(
                imageRef: app.currentUser?.profileImage,
                name: app.currentUser?.username ?? "?",
                size: 36,
                theme: app.theme
            )
            TextField("Add a comment...", text: $commentText, axis: .vertical)
                .font(.system(size: 15))
                .lineLimit(1...4)
                .padding(.horizontal, 16)
                .padding(.vertical, 10)
                .overlay {
                    RoundedRectangle(cornerRadius: 20).stroke(app.theme.border, lineWidth: 1)
                }
            Button {
                submitComment()
            } label: {
                Image(systemName: "paperplane.fill")
                    .font(.system(size: 15))
                    .foregroundStyle(.white)
                    .frame(width: 40, height: 40)
                    .background(
                        commentText.trimmingCharacters(in: .whitespaces).isEmpty
                        ? app.theme.border
                        : app.theme.primary
                    )
                    .clipShape(Circle())
            }
            .disabled(commentText.trimmingCharacters(in: .whitespaces).isEmpty)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        .background(app.theme.cardBg)
        .overlay(alignment: .top) {
            app.theme.border.frame(height: 1)
        }
    }

    private func submitComment() {
        let trimmed = commentText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else {
            Haptics.notify(.error)
            return
        }
        Haptics.notify(.success)
        app.addComment(postId: postId, content: trimmed)
        commentText = ""
    }
}
