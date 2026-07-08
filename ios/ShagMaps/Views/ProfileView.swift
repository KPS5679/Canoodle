import SwiftUI
import PhotosUI

/// Profile tab: avatar, bio, privacy, stats, analytics, history, and sign out.
struct ProfileView: View {
    @Binding var selectedTab: MainTabView.Tab

    @Environment(AppViewModel.self) private var app
    @Environment(AuthViewModel.self) private var auth

    @State private var isEditing = false
    @State private var editedUsername = ""
    @State private var editedBio = ""
    @State private var photoItem: PhotosPickerItem?
    @State private var showSignOutConfirm = false
    @State private var showEmptyUsernameAlert = false

    private var totalExperiences: Int {
        (app.currentUser?.shagsCount ?? 0) + (app.currentUser?.singlePlayerCount ?? 0)
    }

    private var sortedPins: [Pin] {
        app.pins.sorted { $0.timestamp > $1.timestamp }
    }

    private var positionStats: [(option: PositionOption, count: Int)] {
        var counts: [String: Int] = [:]
        for pin in app.pins where !pin.position.isEmpty {
            let key = Positions.multiplayer.contains(where: { $0.id == pin.position.lowercased() })
                ? pin.position.lowercased()
                : "other"
            counts[key, default: 0] += 1
        }
        return Positions.multiplayer.compactMap { option in
            guard let count = counts[option.id], count > 0 else { return nil }
            return (option, count)
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            ScreenHeader(title: "Profile", theme: app.theme, titleSize: 28) {
                Button {
                    Haptics.impact(.light)
                    if !isEditing {
                        editedUsername = app.currentUser?.username ?? ""
                        editedBio = app.currentUser?.bio ?? ""
                    }
                    isEditing.toggle()
                } label: {
                    Image(systemName: "pencil")
                        .font(.system(size: 20, weight: .semibold))
                        .foregroundStyle(app.theme.primary)
                        .frame(width: 44, height: 44, alignment: .trailing)
                }
            }

            ScrollView {
                VStack(spacing: 16) {
                    profileCard
                    statsCard
                    if !positionStats.isEmpty {
                        positionAnalyticsCard
                    }
                    if !sortedPins.isEmpty {
                        historyCard
                    }
                    viewMapButton
                    signOutButton
                }
                .padding(16)
            }
        }
        .background(app.theme.background)
        .toolbar(.hidden, for: .navigationBar)
        .onChange(of: photoItem) { _, newItem in
            guard let newItem else { return }
            Task {
                if let data = try? await newItem.loadTransferable(type: Data.self),
                   let uiImage = UIImage(data: data),
                   let ref = ImageStore.saveJPEG(uiImage) {
                    Haptics.notify(.success)
                    auth.updateProfile { $0.profileImage = ref }
                }
                photoItem = nil
            }
        }
        .confirmationDialog("Are you sure you want to sign out?", isPresented: $showSignOutConfirm, titleVisibility: .visible) {
            Button("Sign Out", role: .destructive) {
                auth.signOut()
            }
            Button("Cancel", role: .cancel) {}
        }
        .alert("Error", isPresented: $showEmptyUsernameAlert) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("Username cannot be empty")
        }
    }

    private var profileCard: some View {
        VStack(spacing: 16) {
            PhotosPicker(selection: $photoItem, matching: .images) {
                AvatarView(
                    imageRef: app.currentUser?.profileImage,
                    name: app.currentUser?.username ?? "?",
                    size: 100,
                    theme: app.theme
                )
                .overlay(alignment: .bottomTrailing) {
                    Image(systemName: "camera.fill")
                        .font(.system(size: 14))
                        .foregroundStyle(.white)
                        .frame(width: 36, height: 36)
                        .background(app.theme.primary)
                        .clipShape(Circle())
                }
            }

            if isEditing {
                VStack(spacing: 12) {
                    TextField("Username", text: $editedUsername)
                        .font(.system(size: 16))
                        .padding(.horizontal, 16)
                        .padding(.vertical, 12)
                        .overlay {
                            RoundedRectangle(cornerRadius: 12).stroke(app.theme.border, lineWidth: 1)
                        }
                    TextField("Bio", text: $editedBio, axis: .vertical)
                        .font(.system(size: 16))
                        .lineLimit(3...6)
                        .padding(.horizontal, 16)
                        .padding(.vertical, 12)
                        .overlay {
                            RoundedRectangle(cornerRadius: 12).stroke(app.theme.border, lineWidth: 1)
                        }
                    Button {
                        saveEdits()
                    } label: {
                        Text("Save Changes")
                            .font(.system(size: 16, weight: .bold))
                            .foregroundStyle(.white)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 14)
                            .background(app.theme.primary)
                            .clipShape(.rect(cornerRadius: 12))
                    }
                }
            } else {
                VStack(spacing: 8) {
                    Text(app.currentUser?.username ?? "")
                        .font(.system(size: 24, weight: .heavy))
                        .foregroundStyle(app.theme.text)
                    if let bio = app.currentUser?.bio, !bio.isEmpty {
                        Text(bio)
                            .font(.system(size: 15))
                            .foregroundStyle(app.theme.textSecondary)
                            .multilineTextAlignment(.center)
                            .lineSpacing(4)
                    }
                }
            }

            HStack {
                HStack(spacing: 10) {
                    Image(systemName: app.currentUser?.isPrivate == true ? "lock" : "lock.open")
                        .font(.system(size: 18))
                        .foregroundStyle(app.theme.textSecondary)
                    Text("Private Profile")
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundStyle(app.theme.text)
                }
                Spacer()
                Toggle("", isOn: Binding(
                    get: { app.currentUser?.isPrivate ?? false },
                    set: { newValue in
                        Haptics.impact(.light)
                        auth.updateProfile { $0.isPrivate = newValue }
                    }
                ))
                .labelsHidden()
                .tint(app.theme.primary)
            }
            .padding(.top, 20)
            .overlay(alignment: .top) {
                app.theme.border.frame(height: 1)
            }
        }
        .padding(24)
        .background(app.theme.cardBg)
        .clipShape(.rect(cornerRadius: 20))
        .shadow(color: .black.opacity(0.08), radius: 8, y: 2)
    }

    private var statsCard: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Experience Breakdown")
                .font(.system(size: 20, weight: .heavy))
                .foregroundStyle(app.theme.text)

            HStack(spacing: 12) {
                statItem(value: totalExperiences, label: "Total")
                statItem(value: app.currentUser?.shagsCount ?? 0, label: "Shags")
                statItem(value: app.currentUser?.singlePlayerCount ?? 0, label: "Single Player")
            }

            StarRatingsBreakdown(ratings: app.currentUser?.starRatings ?? StarRatings(), theme: app.theme)
        }
        .padding(20)
        .background(app.theme.cardBg)
        .clipShape(.rect(cornerRadius: 20))
        .shadow(color: .black.opacity(0.08), radius: 8, y: 2)
    }

    private func statItem(value: Int, label: String) -> some View {
        VStack(spacing: 4) {
            Text("\(value)")
                .font(.system(size: 28, weight: .heavy))
                .foregroundStyle(app.theme.primary)
            Text(label)
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(app.theme.textSecondary)
                .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 16)
        .background(app.theme.background)
        .clipShape(.rect(cornerRadius: 16))
    }

    private var positionAnalyticsCard: some View {
        let total = positionStats.reduce(0) { $0 + $1.count }
        return VStack(alignment: .leading, spacing: 16) {
            Text("Position Analytics")
                .font(.system(size: 20, weight: .heavy))
                .foregroundStyle(app.theme.text)
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 12), count: 3), spacing: 12) {
                ForEach(positionStats, id: \.option.id) { stat in
                    VStack(spacing: 6) {
                        PositionIcon(position: stat.option.id, size: 50, cornerRadius: 8)
                        Text(stat.option.label)
                            .font(.system(size: 13, weight: .bold))
                            .foregroundStyle(app.theme.text)
                            .lineLimit(1)
                        Text("\(stat.count)")
                            .font(.system(size: 24, weight: .heavy))
                            .foregroundStyle(app.theme.primary)
                        Text("\(total > 0 ? Int(round(Double(stat.count) / Double(total) * 100)) : 0)%")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundStyle(app.theme.textSecondary)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(12)
                    .background(app.theme.background)
                    .clipShape(.rect(cornerRadius: 16))
                }
            }
        }
        .padding(20)
        .background(app.theme.cardBg)
        .clipShape(.rect(cornerRadius: 20))
        .shadow(color: .black.opacity(0.08), radius: 8, y: 2)
    }

    private var historyCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Experience History")
                .font(.system(size: 20, weight: .heavy))
                .foregroundStyle(app.theme.text)
            ForEach(sortedPins) { pin in
                pinHistoryRow(pin)
            }
        }
        .padding(20)
        .background(app.theme.cardBg)
        .clipShape(.rect(cornerRadius: 20))
        .shadow(color: .black.opacity(0.08), radius: 8, y: 2)
    }

    private func pinHistoryRow(_ pin: Pin) -> some View {
        HStack(alignment: .top, spacing: 12) {
            PositionIcon(position: pin.position, size: 60, cornerRadius: 12)
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text(Positions.label(for: pin.position))
                        .font(.system(size: 16, weight: .heavy))
                        .foregroundStyle(app.theme.text)
                        .lineLimit(1)
                    Spacer()
                    HStack(spacing: 1) {
                        ForEach(0..<pin.rating, id: \.self) { _ in
                            Image(systemName: "star.fill")
                                .font(.system(size: 11))
                                .foregroundStyle(Color(hex: 0xFFB800))
                        }
                    }
                }
                HStack(spacing: 6) {
                    Image(systemName: "calendar")
                        .font(.system(size: 10))
                        .foregroundStyle(app.theme.textSecondary)
                    Text(TimeFormatting.shortDate(pin.timestamp))
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(app.theme.textSecondary)
                }
                Text(pin.locationName)
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(app.theme.textSecondary)
                    .lineLimit(1)
                if !pin.description.isEmpty {
                    Text(pin.description)
                        .font(.system(size: 13))
                        .foregroundStyle(app.theme.text)
                        .lineLimit(2)
                        .padding(.top, 2)
                }
                if pin.isSinglePlayer {
                    Text("Single Player")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundStyle(app.theme.primary)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(app.theme.secondary)
                        .clipShape(.rect(cornerRadius: 8))
                        .padding(.top, 2)
                }
            }
        }
        .padding(12)
        .background(app.theme.background)
        .clipShape(.rect(cornerRadius: 16))
        .overlay {
            RoundedRectangle(cornerRadius: 16).stroke(app.theme.border, lineWidth: 1)
        }
    }

    private var viewMapButton: some View {
        Button {
            Haptics.impact(.medium)
            selectedTab = .map
        } label: {
            HStack(spacing: 10) {
                Image(systemName: "mappin.and.ellipse")
                    .font(.system(size: 18))
                Text("View My Map")
                    .font(.system(size: 16, weight: .bold))
            }
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 16)
            .background(app.theme.primary)
            .clipShape(.rect(cornerRadius: 16))
        }
    }

    private var signOutButton: some View {
        Button {
            Haptics.impact(.medium)
            showSignOutConfirm = true
        } label: {
            HStack(spacing: 10) {
                Image(systemName: "rectangle.portrait.and.arrow.right")
                    .font(.system(size: 18))
                Text("Sign Out")
                    .font(.system(size: 16, weight: .bold))
            }
            .foregroundStyle(Color(hex: 0xE74C3C))
            .frame(maxWidth: .infinity)
            .padding(.vertical, 16)
            .overlay {
                RoundedRectangle(cornerRadius: 16).stroke(Color(hex: 0xE74C3C), lineWidth: 1.5)
            }
        }
        .padding(.bottom, 16)
    }

    private func saveEdits() {
        let trimmed = editedUsername.trimmingCharacters(in: .whitespaces)
        guard !trimmed.isEmpty else {
            Haptics.notify(.error)
            showEmptyUsernameAlert = true
            return
        }
        Haptics.notify(.success)
        let bio = editedBio
        auth.updateProfile { user in
            user.username = trimmed
            user.bio = bio
        }
        isEditing = false
    }
}

/// Star ratings distribution bars (5 down to 1).
struct StarRatingsBreakdown: View {
    let ratings: StarRatings
    let theme: AppTheme

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Star Ratings")
                .font(.system(size: 16, weight: .bold))
                .foregroundStyle(theme.text)
            ForEach([5, 4, 3, 2, 1], id: \.self) { stars in
                let count = ratings.count(for: stars)
                let percentage = ratings.total == 0 ? 0 : Int(round(Double(count) / Double(ratings.total) * 100))
                HStack(spacing: 12) {
                    HStack(spacing: 1) {
                        ForEach(0..<stars, id: \.self) { _ in
                            Image(systemName: "star.fill")
                                .font(.system(size: 9))
                                .foregroundStyle(Color(hex: 0xFFB800))
                        }
                    }
                    .frame(width: 70, alignment: .leading)
                    GeometryReader { geometry in
                        ZStack(alignment: .leading) {
                            Capsule().fill(theme.border)
                            Capsule()
                                .fill(theme.primary)
                                .frame(width: geometry.size.width * CGFloat(percentage) / 100)
                        }
                    }
                    .frame(height: 8)
                    Text("\(percentage)%")
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(theme.textSecondary)
                        .frame(width: 40, alignment: .trailing)
                }
            }
        }
        .padding(.top, 8)
    }
}
