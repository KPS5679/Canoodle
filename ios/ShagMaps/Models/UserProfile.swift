import Foundation

/// Star rating distribution counters for a user's logged experiences.
nonisolated struct StarRatings: Codable, Equatable {
    var one: Int = 0
    var two: Int = 0
    var three: Int = 0
    var four: Int = 0
    var five: Int = 0

    var total: Int { one + two + three + four + five }

    func count(for stars: Int) -> Int {
        switch stars {
        case 1: return one
        case 2: return two
        case 3: return three
        case 4: return four
        case 5: return five
        default: return 0
        }
    }

    mutating func increment(stars: Int) {
        switch stars {
        case 1: one += 1
        case 2: two += 1
        case 3: three += 1
        case 4: four += 1
        case 5: five += 1
        default: break
        }
    }
}

/// User profile stored in the Firestore `users` collection, keyed by Firebase Auth UID.
nonisolated struct UserProfile: Codable, Equatable, Identifiable {
    var id: String
    var username: String
    var email: String
    var bio: String
    var profileImage: String?
    var shagsCount: Int
    var singlePlayerCount: Int
    var starRatings: StarRatings
    var isPrivate: Bool

    var initial: String {
        let first = username.prefix(1).uppercased()
        return first.isEmpty ? "?" : first
    }
}
