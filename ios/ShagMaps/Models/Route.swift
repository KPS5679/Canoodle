import Foundation

/// Navigation destinations shared across all tab stacks.
enum Route: Hashable {
    case friends
    case user(String)
    case chat(String)
    case userMap(String, String)
    case post(String)
    case messages
}
