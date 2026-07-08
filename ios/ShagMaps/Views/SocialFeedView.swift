import SwiftUI

/// The social feed tab: posts with likes/comments, plus friends shortcut and compose FAB.
struct SocialFeedView: View {
    @Environment(AppViewModel.self) private var app
    @State private var showCreatePost = false

    var body: some View {
        ZStack(alignment: .bottomTrailing) {
            app.theme.background.ignoresSafeArea()

            VStack(spacing: 0) {
                ScreenHeader(title: "Social Feed", theme: app.theme, titleSize: 28) {
                    NavigationLink(value: Route.friends) {
                        Image(systemName: "person.2")
                            .font(.system(size: 17, weight: .semibold))
                            .foregroundStyle(app.theme.primary)
                            .frame(width: 40, height: 40)
                            .background(app.theme.secondary)
                            .clipShape(Circle())
                    }
                    .simultaneousGesture(TapGesture().onEnded { Haptics.impact(.medium) })
                }

                ScrollView {
                    LazyVStack(spacing: 16) {
                        if app.posts.isEmpty {
                            VStack(spacing: 8) {
                                Text("No posts yet")
                                    .font(.system(size: 20, weight: .bold))
                                    .foregroundStyle(app.theme.text)
                                Text("Tap the + button to share something")
                                    .font(.system(size: 15))
                                    .foregroundStyle(app.theme.textSecondary)
                            }
                            .padding(.top, 80)
                        }
                        ForEach(app.posts) { post in
                            PostCard(post: post, compact: true)
                        }
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 16)
                    .padding(.bottom, 100)
                }
            }

            Button {
                Haptics.impact(.medium)
                showCreatePost = true
            } label: {
                Image(systemName: "plus")
                    .font(.system(size: 24, weight: .bold))
                    .foregroundStyle(.white)
                    .frame(width: 56, height: 56)
                    .background(app.theme.primary)
                    .clipShape(Circle())
                    .shadow(color: .black.opacity(0.25), radius: 8, y: 4)
            }
            .padding(.trailing, 20)
            .padding(.bottom, 24)
        }
        .toolbar(.hidden, for: .navigationBar)
        .fullScreenCover(isPresented: $showCreatePost) {
            CreatePostView()
        }
    }
}

/// A single post card used in the feed and post detail.
struct PostCard: View {
    @Environment(AppViewModel.self) private var app
    let post: Post
    var compact: Bool

    private var hasLiked: Bool {
        guard let user = app.currentUser else { return false }
        return post.likedBy.contains(user.id)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            NavigationLink(value: Route.post(post.id)) {
                HStack(spacing: 12) {
                    AvatarView(imageRef: post.profileImage, name: post.username, size: 40, theme: app.theme)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(post.username)
                            .font(.system(size: 16, weight: .bold))
                            .foregroundStyle(app.theme.text)
                        Text(TimeFormatting.relative(post.timestamp))
                            .font(.system(size: 13))
                            .foregroundStyle(app.theme.textSecondary)
                    }
                    Spacer()
                }
            }
            .buttonStyle(.plain)

            if !post.content.isEmpty {
                Text(post.content)
                    .font(.system(size: 15))
                    .foregroundStyle(app.theme.text)
                    .lineSpacing(4)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }

            if let image = post.image {
                ImageCard(ref: image, height: 240)
            }

            HStack(spacing: 24) {
                Button {
                    Haptics.impact(.medium)
                    app.likePost(post.id)
                } label: {
                    HStack(spacing: 6) {
                        Image(systemName: hasLiked ? "heart.fill" : "heart")
                            .font(.system(size: 18))
                            .foregroundStyle(hasLiked ? app.theme.primary : app.theme.textSecondary)
                        Text("\(post.likes)")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundStyle(hasLiked ? app.theme.primary : app.theme.textSecondary)
                    }
                }
                .buttonStyle(.plain)

                NavigationLink(value: Route.post(post.id)) {
                    HStack(spacing: 6) {
                        Image(systemName: "message")
                            .font(.system(size: 18))
                            .foregroundStyle(app.theme.primary)
                        Text("\(post.comments.count)")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundStyle(app.theme.textSecondary)
                    }
                }
                .buttonStyle(.plain)

                Spacer()
            }
        }
        .padding(16)
        .background(app.theme.cardBg)
        .clipShape(.rect(cornerRadius: 20))
        .shadow(color: .black.opacity(0.08), radius: 8, y: 2)
    }
}
