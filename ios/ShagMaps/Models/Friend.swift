import Foundation

nonisolated struct Friend: Codable, Equatable, Identifiable {
    var id: String
    var username: String
    var profileImage: String?
}

nonisolated enum FriendRequestStatus: String, Codable {
    case pending
    case accepted
    case rejected
}

nonisolated struct FriendRequest: Codable, Equatable, Identifiable {
    var id: String
    var fromUserId: String
    var fromUsername: String
    var fromProfileImage: String?
    var timestamp: Date
    var status: FriendRequestStatus
}
