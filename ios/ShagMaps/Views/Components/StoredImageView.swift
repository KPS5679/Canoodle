import SwiftUI

/// Renders a `local://` image from disk or a remote URL via AsyncImage.
/// Always fills its container; wrap in a sized shape and clip.
struct StoredImageView: View {
    let ref: String

    var body: some View {
        if ImageStore.isLocal(ref) {
            if let uiImage = ImageStore.image(for: ref) {
                Image(uiImage: uiImage)
                    .resizable()
                    .aspectRatio(contentMode: .fill)
            } else {
                Color(.secondarySystemBackground)
            }
        } else {
            AsyncImage(url: URL(string: ref)) { phase in
                switch phase {
                case .success(let image):
                    image
                        .resizable()
                        .aspectRatio(contentMode: .fill)
                case .failure:
                    Color(.secondarySystemBackground)
                default:
                    Color(.secondarySystemBackground)
                        .overlay { ProgressView() }
                }
            }
        }
    }
}

/// A fixed-height image card using the Color-anchor + overlay pattern.
struct ImageCard: View {
    let ref: String
    var height: CGFloat = 200
    var cornerRadius: CGFloat = 12

    var body: some View {
        Color(.secondarySystemBackground)
            .frame(height: height)
            .frame(maxWidth: .infinity)
            .overlay {
                StoredImageView(ref: ref)
                    .allowsHitTesting(false)
            }
            .clipShape(.rect(cornerRadius: cornerRadius))
    }
}

/// Small square remote icon (used for position icons).
struct PositionIcon: View {
    let position: String
    var size: CGFloat = 22
    var cornerRadius: CGFloat = 6

    var body: some View {
        Color.clear
            .frame(width: size, height: size)
            .overlay {
                AsyncImage(url: URL(string: Positions.iconURL(for: position))) { phase in
                    if case .success(let image) = phase {
                        image
                            .resizable()
                            .aspectRatio(contentMode: .fill)
                    } else {
                        Color(.secondarySystemBackground)
                    }
                }
                .allowsHitTesting(false)
            }
            .clipShape(.rect(cornerRadius: cornerRadius))
    }
}
