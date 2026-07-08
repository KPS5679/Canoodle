import Foundation

nonisolated struct PositionOption: Identifiable, Equatable {
    let id: String
    let label: String
    let iconURL: String
}

/// Position catalog shared across the map, add-pin, and profile analytics screens.
nonisolated enum Positions {
    static let multiplayer: [PositionOption] = [
        PositionOption(id: "missionary", label: "Missionary", iconURL: "https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/wjlzk8ke65lz2v49gdtq3"),
        PositionOption(id: "doggy", label: "Doggy", iconURL: "https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/7hrn6wsf79k5lby6zkp59"),
        PositionOption(id: "cowgirl", label: "Cowgirl", iconURL: "https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/4gkzwx9g8178azhzxqoty"),
        PositionOption(id: "69", label: "69", iconURL: "https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/5p61150ij4fmouf31sxvx"),
        PositionOption(id: "other", label: "Other", iconURL: "https://r2-pub.rork.com/generated-images/46c8dba9-de01-4fbd-9075-65a500d0d247.png"),
    ]

    static let singlePlayer: [PositionOption] = [
        PositionOption(id: "position1", label: "Position 1", iconURL: "https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/wpikc0g06ei65oyjnml8b"),
        PositionOption(id: "position2", label: "Position 2", iconURL: "https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/v9f32j8o72psr4liapeyn"),
    ]

    static var all: [PositionOption] { multiplayer + singlePlayer }

    static var fallback: PositionOption { multiplayer[4] }

    static func iconURL(for position: String) -> String {
        let key = position.lowercased()
        return all.first { $0.id == key || $0.label.lowercased() == key }?.iconURL ?? fallback.iconURL
    }

    static func label(for position: String) -> String {
        let key = position.lowercased()
        if let match = all.first(where: { $0.id == key }) {
            return match.label
        }
        guard let first = position.first else { return "Other" }
        return String(first).uppercased() + position.dropFirst()
    }
}
