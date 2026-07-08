import SwiftUI

/// A card-style screen header with an optional back button, matching the app's design.
struct ScreenHeader<Trailing: View>: View {
    let title: String
    let theme: AppTheme
    var titleSize: CGFloat = 20
    var showBack: Bool = false
    var onBack: (() -> Void)?
    @ViewBuilder var trailing: () -> Trailing

    var body: some View {
        HStack {
            if showBack {
                Button {
                    Haptics.impact(.light)
                    onBack?()
                } label: {
                    Image(systemName: "arrow.left")
                        .font(.system(size: 20, weight: .semibold))
                        .foregroundStyle(theme.primary)
                        .frame(width: 44, height: 44, alignment: .leading)
                }
                Spacer()
            }
            Text(title)
                .font(.system(size: titleSize, weight: .heavy))
                .foregroundStyle(theme.primary)
            Spacer()
            trailing()
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 12)
        .background(theme.cardBg)
        .overlay(alignment: .bottom) {
            theme.border.frame(height: 1)
        }
    }
}

extension ScreenHeader where Trailing == EmptyView {
    init(title: String, theme: AppTheme, titleSize: CGFloat = 20, showBack: Bool = false, onBack: (() -> Void)? = nil) {
        self.init(title: title, theme: theme, titleSize: titleSize, showBack: showBack, onBack: onBack) {
            EmptyView()
        }
    }
}

/// Centered-title header with back button on the left and balanced spacing,
/// used by pushed detail screens (Friends, Profile, Post, Messages).
struct DetailHeader: View {
    let title: String
    let theme: AppTheme
    let onBack: () -> Void

    var body: some View {
        HStack {
            Button {
                Haptics.impact(.light)
                onBack()
            } label: {
                Image(systemName: "arrow.left")
                    .font(.system(size: 20, weight: .semibold))
                    .foregroundStyle(theme.primary)
                    .frame(width: 44, height: 44, alignment: .leading)
            }
            Spacer()
            Text(title)
                .font(.system(size: 20, weight: .heavy))
                .foregroundStyle(theme.primary)
            Spacer()
            Color.clear.frame(width: 44, height: 44)
        }
        .padding(.horizontal, 20)
        .background(theme.cardBg)
        .overlay(alignment: .bottom) {
            theme.border.frame(height: 1)
        }
    }
}
