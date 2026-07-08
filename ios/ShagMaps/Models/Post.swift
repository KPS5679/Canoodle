import Foundation

nonisolated struct Comment: Codable, Equatable, Identifiable {
    var id: String
    var userId: String
    var username: String
    var profileImage: String?
    var content: String
    var timestamp: Date
}

/// A social feed post with likes and comments.
nonisolated struct Post: Codable, Equatable, Identifiable {
    var id: String
    var userId: String
    var username: String
    var profileImage: String?
    var content: String
    var image: String?
    var timestamp: Date
    var likes: Int
    var likedBy: [String]
    var comments: [Comment]
}
