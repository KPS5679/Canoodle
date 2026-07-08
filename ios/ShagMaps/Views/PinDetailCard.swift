import SwiftUI

/// Bottom card showing details for a selected map pin.
struct PinDetailCard: View {
    let pin: Pin
    let theme: AppTheme
    let onClose: () -> Void

    var body: some View {
        VStack(spacing: 0) {
            Capsule()
                .fill(Color.gray.opacity(0.3))
                .frame(width: 36, height: 4)
                .padding(.top, 10)

            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    if let image = pin.image {
                        ImageCard(ref: image, height: 180, cornerRadius: 0)
                    }

                    VStack(alignment: .leading, spacing: 12) {
                        VStack(alignment: .leading, spacing: 4) {
                            HStack(spacing: 6) {
                                Image(systemName: "location.fill")
                                    .font(.system(size: 14))
                                    .foregroundStyle(theme.primary)
                                Text(pin.locationName)
                                    .font(.system(size: 16, weight: .bold))
                                    .foregroundStyle(theme.text)
                                    .lineLimit(1)
                            }
                            HStack(spacing: 5) {
                                Image(systemName: "clock")
                                    .font(.system(size: 11))
                                    .foregroundStyle(theme.textSecondary)
                                Text(TimeFormatting.shortDate(pin.timestamp))
                                    .font(.system(size: 12, weight: .medium))
                                    .foregroundStyle(theme.textSecondary)
                            }
                        }

                        HStack(spacing: 8) {
                            HStack(spacing: 6) {
                                PositionIcon(position: pin.position)
                                Text(Positions.label(for: pin.position))
                                    .font(.system(size: 13, weight: .semibold))
                                    .foregroundStyle(theme.text)
                            }
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                            .background(theme.background)
                            .clipShape(.rect(cornerRadius: 12))

                            HStack(spacing: 2) {
                                ForEach(1...5, id: \.self) { star in
                                    Image(systemName: star <= pin.rating ? "star.fill" : "star")
                                        .font(.system(size: 12))
                                        .foregroundStyle(star <= pin.rating ? Color(hex: 0xFFB800) : theme.border)
                                }
                            }
                            .padding(.horizontal, 12)
                            .padding(.vertical, 10)
                            .background(theme.background)
                            .clipShape(.rect(cornerRadius: 12))
                        }

                        Text(pin.description)
                            .font(.system(size: 14))
                            .foregroundStyle(theme.text)
                            .lineSpacing(4)
                    }
                    .padding(16)
                }
            }
            .frame(maxHeight: 350)
        }
        .frame(maxWidth: .infinity)
        .background(theme.cardBg)
        .clipShape(.rect(cornerRadius: 24))
        .overlay(alignment: .topTrailing) {
            Button {
                onClose()
            } label: {
                Image(systemName: "xmark")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(theme.textSecondary)
                    .frame(width: 30, height: 30)
                    .background(theme.background)
                    .clipShape(Circle())
            }
            .padding(12)
        }
        .shadow(color: .black.opacity(0.15), radius: 16, y: -4)
    }
}
