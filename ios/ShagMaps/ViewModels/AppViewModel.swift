import Foundation
import Observation

/// Owns app-wide state: pins, posts, friends, requests, messages, and mode/theme.
/// Content is persisted locally, mirroring the companion app's storage keys.
@Observable
final class AppViewModel {
    var isSinglePlayerMode = false

    private(set) var pins: [Pin]
    private(set) var friends: [Friend]
    private(set) var posts: [Post]
    private(set) var friendRequests: [FriendRequest]
    private(set) var messages: [Message]

    let auth: AuthViewModel
    private let notifications = NotificationService()

    var theme: AppTheme { isSinglePlayerMode ? .blue : .pink }

    var currentUser: UserProfile? { auth.user }

    var pendingRequests: [FriendRequest] {
        friendRequests.filter { $0.status == .pending }
    }

    init(auth: AuthViewModel) {
        self.auth = auth
        pins = LocalStore.load([Pin].self, key: "pins") ?? []
        friends = LocalStore.load([Friend].self, key: "friends") ?? []
        posts = LocalStore.load([Post].self, key: "posts") ?? []
        friendRequests = LocalStore.load([FriendRequest].self, key: "friendRequests") ?? []
        messages = LocalStore.load([Message].self, key: "messages") ?? []
        notifications.requestPermission()
    }

    func toggleSinglePlayerMode() {
        isSinglePlayerMode.toggle()
    }

    // MARK: - Pins

    func addPin(latitude: Double, longitude: Double, rating: Int, description: String, locationName: String, position: String, image: String?) {
        let pin = Pin(
            id: "pin-\(Int(Date().timeIntervalSince1970 * 1000))",
            latitude: latitude,
            longitude: longitude,
            rating: rating,
            description: description,
            locationName: locationName,
            timestamp: Date(),
            isSinglePlayer: isSinglePlayerMode,
            position: position,
            image: image
        )
        pins.append(pin)
        LocalStore.save(pins, key: "pins")

        auth.updateProfile { user in
            if pin.isSinglePlayer {
                user.singlePlayerCount += 1
            } else {
                user.shagsCount += 1
            }
            user.starRatings.increment(stars: rating)
        }
    }

    // MARK: - Posts

    func addPost(content: String, image: String?) {
        guard let user = currentUser else { return }
        let post = Post(
            id: "post-\(Int(Date().timeIntervalSince1970 * 1000))",
            userId: user.id,
            username: user.username,
            profileImage: user.profileImage,
            content: content,
            image: image,
            timestamp: Date(),
            likes: 0,
            likedBy: [],
            comments: []
        )
        posts.insert(post, at: 0)
        LocalStore.save(posts, key: "posts")
    }

    func likePost(_ postId: String) {
        guard let user = currentUser, let index = posts.firstIndex(where: { $0.id == postId }) else { return }
        var post = posts[index]
        if post.likedBy.contains(user.id) {
            post.likes -= 1
            post.likedBy.removeAll { $0 == user.id }
        } else {
            post.likes += 1
            post.likedBy.append(user.id)
            if post.userId != user.id {
                notifications.schedule(title: "New Like", body: "\(user.username) liked your post")
            }
        }
        posts[index] = post
        LocalStore.save(posts, key: "posts")
    }

    func addComment(postId: String, content: String) {
        guard let user = currentUser, let index = posts.firstIndex(where: { $0.id == postId }) else { return }
        let comment = Comment(
            id: "comment-\(Int(Date().timeIntervalSince1970 * 1000))",
            userId: user.id,
            username: user.username,
            profileImage: user.profileImage,
            content: content,
            timestamp: Date()
        )
        var post = posts[index]
        post.comments.append(comment)
        posts[index] = post
        LocalStore.save(posts, key: "posts")
        if post.userId != user.id {
            notifications.schedule(title: "New Comment", body: "\(user.username) commented on your post")
        }
    }

    // MARK: - Friends

    func sendFriendRequest(to userId: String, username: String) {
        guard let user = currentUser else { return }
        let request = FriendRequest(
            id: "req-\(Int(Date().timeIntervalSince1970 * 1000))",
            fromUserId: user.id,
            fromUsername: user.username,
            fromProfileImage: user.profileImage,
            timestamp: Date(),
            status: .pending
        )
        friendRequests.append(request)
        LocalStore.save(friendRequests, key: "friendRequests")
        notifications.schedule(title: "New Friend Request", body: "\(user.username) wants to be your friend")
    }

    func acceptFriendRequest(_ requestId: String) {
        guard let request = friendRequests.first(where: { $0.id == requestId }), let user = currentUser else { return }
        let friend = Friend(id: request.fromUserId, username: request.fromUsername, profileImage: request.fromProfileImage)
        if !friends.contains(where: { $0.id == friend.id }) {
            friends.append(friend)
            LocalStore.save(friends, key: "friends")
        }
        friendRequests.removeAll { $0.id == requestId }
        LocalStore.save(friendRequests, key: "friendRequests")
        notifications.schedule(title: "Friend Request Accepted", body: "\(user.username) accepted your friend request")
    }

    func rejectFriendRequest(_ requestId: String) {
        friendRequests.removeAll { $0.id == requestId }
        LocalStore.save(friendRequests, key: "friendRequests")
    }

    func removeFriend(_ friendId: String) {
        friends.removeAll { $0.id == friendId }
        LocalStore.save(friends, key: "friends")
    }

    func isFriend(_ userId: String) -> Bool {
        friends.contains { $0.id == userId }
    }

    // MARK: - Messages

    func sendMessage(to userId: String, content: String) {
        guard let user = currentUser else { return }
        let message = Message(
            id: "msg-\(Int(Date().timeIntervalSince1970 * 1000))",
            fromUserId: user.id,
            toUserId: userId,
            content: content,
            timestamp: Date(),
            read: false
        )
        messages.append(message)
        LocalStore.save(messages, key: "messages")
        notifications.schedule(title: "New message from \(user.username)", body: "Tap to view")
    }

    func markMessagesAsRead(from userId: String) {
        guard let user = currentUser else { return }
        var changed = false
        for index in messages.indices where messages[index].fromUserId == userId
            && messages[index].toUserId == user.id
            && !messages[index].read {
            messages[index].read = true
            changed = true
        }
        if changed {
            LocalStore.save(messages, key: "messages")
        }
    }

    func messages(with userId: String) -> [Message] {
        guard let user = currentUser else { return [] }
        return messages
            .filter {
                ($0.fromUserId == user.id && $0.toUserId == userId) ||
                ($0.fromUserId == userId && $0.toUserId == user.id)
            }
            .sorted { $0.timestamp < $1.timestamp }
    }

    var conversations: [Conversation] {
        guard let user = currentUser else { return [] }
        var map: [String: Conversation] = [:]
        for message in messages {
            let otherId = message.fromUserId == user.id ? message.toUserId : message.fromUserId
            guard let friend = friends.first(where: { $0.id == otherId }) else { continue }
            if let existing = map[otherId], existing.timestamp >= message.timestamp { continue }
            map[otherId] = Conversation(
                userId: otherId,
                username: friend.username,
                profileImage: friend.profileImage,
                lastMessage: message.content,
                timestamp: message.timestamp,
                unreadCount: 0
            )
        }
        var conversations = Array(map.values)
        for index in conversations.indices {
            let otherId = conversations[index].userId
            conversations[index].unreadCount = messages.filter {
                $0.fromUserId == otherId && $0.toUserId == user.id && !$0.read
            }.count
        }
        return conversations.sorted { $0.timestamp > $1.timestamp }
    }
}
