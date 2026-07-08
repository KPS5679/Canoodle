import SwiftUI

/// Circular avatar showing a profile image (local or remote) or the user's initial.
struct AvatarView: View {
    let imageRef: String?
    let name: String
    let size: CGFloat
    let theme: AppTheme

    private var initial: String {
        let first = name.prefix(1).uppercased()
        return first.isEmpty ? "?" : first
    }

    var body: some View {
        Circle()
            .fill(theme.secondary)
            .frame(width: size, height: size)
            .overlay {
                if let imageRef {
                    StoredImageView(ref: imageRef)
                        .allowsHitTesting(false)
                } else {
                    Text(initial)
                        .font(.system(size: size * 0.4, weight: .bold))
                        .foregroundStyle(theme.primary)
                }
            }
            .clipShape(Circle())
    }
}
