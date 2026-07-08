import Foundation

nonisolated struct Message: Codable, Equatable, Identifiable {
    var id: String
    var fromUserId: String
    var toUserId: String
    var content: String
    var timestamp: Date
    var read: Bool
}

/// A summarized conversation row for the messages list.
nonisolated struct Conversation: Identifiable, Equatable {
    var userId: String
    var username: String
    var profileImage: String?
    var lastMessage: String
    var timestamp: Date
    var unreadCount: Int

    var id: String { userId }
}
