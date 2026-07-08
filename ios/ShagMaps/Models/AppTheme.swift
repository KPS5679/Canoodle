import SwiftUI

/// Visual theme matching the ShagMaps design system.
/// Pink = multiplayer mode, Blue = single player mode.
struct AppTheme: Equatable {
    let primary: Color
    let secondary: Color
    let accent: Color
    let background: Color
    let cardBg: Color
    let text: Color
    let textSecondary: Color
    let border: Color

    static let pink = AppTheme(
        primary: Color(hex: 0xFF6B9D),
        secondary: Color(hex: 0xFFB6D9),
        accent: Color(hex: 0xFF4081),
        background: Color(hex: 0xFFF5F9),
        cardBg: .white,
        text: Color(hex: 0x2D1B2E),
        textSecondary: Color(hex: 0x8B6A8F),
        border: Color(hex: 0xFFD6E8)
    )

    static let blue = AppTheme(
        primary: Color(hex: 0x5B9FFF),
        secondary: Color(hex: 0xB3D4FF),
        accent: Color(hex: 0x3D7FE0),
        background: Color(hex: 0xF5F9FF),
        cardBg: .white,
        text: Color(hex: 0x1B2D3E),
        textSecondary: Color(hex: 0x6A7B8F),
        border: Color(hex: 0xD6E6FF)
    )
}

extension Color {
    init(hex: UInt32) {
        self.init(
            red: Double((hex >> 16) & 0xFF) / 255.0,
            green: Double((hex >> 8) & 0xFF) / 255.0,
            blue: Double(hex & 0xFF) / 255.0
        )
    }
}
