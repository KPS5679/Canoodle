import SwiftUI
import CoreLocation
import PhotosUI

/// Bottom sheet for dropping a new pin / logging an experience.
struct AddPinView: View {
    let location: CLLocation?

    @Environment(AppViewModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    @State private var rating = 0
    @State private var descriptionText = ""
    @State private var locationName = "Current Location"
    @State private var selectedPosition = ""
    @State private var customPosition = ""
    @State private var selectedImage: String?
    @State private var photoItem: PhotosPickerItem?
    @State private var showCamera = false
    @State private var alertTitle = ""
    @State private var alertMessage: String?

    private var positions: [PositionOption] {
        app.isSinglePlayerMode ? Positions.singlePlayer : Positions.multiplayer
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Text(app.isSinglePlayerMode ? "Log Single Player" : "Drop Pin")
                    .font(.system(size: 28, weight: .heavy))
                    .foregroundStyle(app.theme.primary)
                Spacer()
                Button {
                    Haptics.impact(.light)
                    dismiss()
                } label: {
                    Image(systemName: "xmark")
                        .font(.system(size: 22, weight: .medium))
                        .foregroundStyle(app.theme.textSecondary)
                        .frame(width: 44, height: 44, alignment: .trailing)
                }
            }
            .padding(.horizontal, 24)
            .padding(.top, 24)
            .padding(.bottom, 12)

            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    section("Location") {
                        Text(locationName)
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundStyle(app.theme.text)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(16)
                            .background(app.theme.background)
                            .clipShape(.rect(cornerRadius: 16))
                            .overlay {
                                RoundedRectangle(cornerRadius: 16).stroke(app.theme.border, lineWidth: 1)
                            }
                    }

                    section("Position") {
                        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 12), count: 3), spacing: 12) {
                            ForEach(positions) { position in
                                positionCard(position)
                            }
                        }
                        if !app.isSinglePlayerMode && selectedPosition == "other" {
                            TextField("Specify position...", text: $customPosition)
                                .font(.system(size: 15))
                                .padding(16)
                                .background(app.theme.background)
                                .clipShape(.rect(cornerRadius: 16))
                                .overlay {
                                    RoundedRectangle(cornerRadius: 16).stroke(app.theme.border, lineWidth: 1)
                                }
                                .padding(.top, 12)
                        }
                    }

                    section("Rating") {
                        HStack {
                            ForEach(1...5, id: \.self) { star in
                                Spacer()
                                Button {
                                    Haptics.impact(.light)
                                    rating = star
                                } label: {
                                    Image(systemName: star <= rating ? "star.fill" : "star")
                                        .font(.system(size: 40))
                                        .foregroundStyle(star <= rating ? app.theme.primary : app.theme.border)
                                }
                                Spacer()
                            }
                        }
                        .padding(.vertical, 12)
                    }

                    section("Description") {
                        TextField("Share the details...", text: $descriptionText, axis: .vertical)
                            .font(.system(size: 15))
                            .lineLimit(5...10)
                            .padding(16)
                            .background(app.theme.background)
                            .clipShape(.rect(cornerRadius: 16))
                            .overlay {
                                RoundedRectangle(cornerRadius: 16).stroke(app.theme.border, lineWidth: 1)
                            }
                    }

                    section("Photo") {
                        if let selectedImage {
                            ImageCard(ref: selectedImage, height: 200, cornerRadius: 16)
                                .overlay(alignment: .topTrailing) {
                                    Button {
                                        Haptics.impact(.light)
                                        self.selectedImage = nil
                                    } label: {
                                        Image(systemName: "trash")
                                            .font(.system(size: 14, weight: .semibold))
                                            .foregroundStyle(.white)
                                            .frame(width: 36, height: 36)
                                            .background(app.theme.primary)
                                            .clipShape(Circle())
                                    }
                                    .padding(10)
                                }
                        } else {
                            HStack(spacing: 12) {
                                mediaButton(icon: "camera", label: "Camera") {
                                    Haptics.impact(.light)
                                    if CameraPicker.isCameraAvailable {
                                        showCamera = true
                                    } else {
                                        alertTitle = "Camera unavailable"
                                        alertMessage = "Install this app on your device via the Rork App to use the camera."
                                    }
                                }
                                PhotosPicker(selection: $photoItem, matching: .images) {
                                    mediaButtonLabel(icon: "photo.badge.plus", label: "Gallery")
                                }
                            }
                        }
                    }

                    Button {
                        submit()
                    } label: {
                        Text(app.isSinglePlayerMode ? "Log Experience" : "Drop Pin")
                            .font(.system(size: 18, weight: .heavy))
                            .foregroundStyle(.white)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 18)
                            .background(app.theme.primary)
                            .clipShape(.rect(cornerRadius: 20))
                    }
                    .padding(.bottom, 20)
                }
                .padding(.horizontal, 24)
            }
        }
        .presentationDetents([.large])
        .presentationDragIndicator(.visible)
        .onChange(of: photoItem) { _, newItem in
            guard let newItem else { return }
            Task {
                if let data = try? await newItem.loadTransferable(type: Data.self),
                   let uiImage = UIImage(data: data) {
                    selectedImage = ImageStore.saveJPEG(uiImage)
                }
                photoItem = nil
            }
        }
        .fullScreenCover(isPresented: $showCamera) {
            CameraPicker { image in
                selectedImage = ImageStore.saveJPEG(image)
            }
            .ignoresSafeArea()
        }
        .alert(alertTitle, isPresented: Binding(
            get: { alertMessage != nil },
            set: { if !$0 { alertMessage = nil } }
        )) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(alertMessage ?? "")
        }
        .task {
            await reverseGeocode()
        }
    }

    private func section(_ title: String, @ViewBuilder content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title)
                .font(.system(size: 16, weight: .bold))
                .foregroundStyle(app.theme.text)
            content()
        }
    }

    private func positionCard(_ position: PositionOption) -> some View {
        let isSelected = selectedPosition == position.id
        return Button {
            Haptics.impact(.medium)
            selectedPosition = position.id
        } label: {
            VStack(spacing: 4) {
                PositionIcon(position: position.id, size: 56, cornerRadius: 8)
                Text(position.label)
                    .font(.system(size: 12, weight: .bold))
                    .foregroundStyle(app.theme.text)
                    .lineLimit(1)
            }
            .frame(maxWidth: .infinity)
            .aspectRatio(1, contentMode: .fit)
            .background(app.theme.background)
            .clipShape(.rect(cornerRadius: 16))
            .overlay {
                RoundedRectangle(cornerRadius: 16)
                    .stroke(isSelected ? app.theme.primary : app.theme.border, lineWidth: isSelected ? 3 : 2)
            }
        }
        .buttonStyle(.plain)
    }

    private func mediaButton(icon: String, label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            mediaButtonLabel(icon: icon, label: label)
        }
    }

    private func mediaButtonLabel(icon: String, label: String) -> some View {
        HStack(spacing: 10) {
            Image(systemName: icon)
                .font(.system(size: 20))
                .foregroundStyle(app.theme.primary)
            Text(label)
                .font(.system(size: 15, weight: .semibold))
                .foregroundStyle(app.theme.text)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 16)
        .background(app.theme.background)
        .clipShape(.rect(cornerRadius: 16))
        .overlay {
            RoundedRectangle(cornerRadius: 16).stroke(app.theme.border, lineWidth: 1)
        }
    }

    private func reverseGeocode() async {
        guard let location else { return }
        do {
            let placemarks = try await CLGeocoder().reverseGeocodeLocation(location)
            if let place = placemarks.first {
                let name = [place.name, place.locality, place.administrativeArea]
                    .compactMap { $0 }
                    .joined(separator: ", ")
                if !name.isEmpty {
                    locationName = name
                }
            }
        } catch {
            print("Reverse geocode failed: \(error.localizedDescription)")
        }
    }

    private func submit() {
        guard rating > 0 else {
            Haptics.notify(.error)
            alertTitle = "Rating required"
            alertMessage = "Please select a rating"
            return
        }
        guard !selectedPosition.isEmpty else {
            Haptics.notify(.error)
            alertTitle = "Position required"
            alertMessage = "Please select a position"
            return
        }
        if !app.isSinglePlayerMode && selectedPosition == "other"
            && customPosition.trimmingCharacters(in: .whitespaces).isEmpty {
            Haptics.notify(.error)
            alertTitle = "Position required"
            alertMessage = "Please specify the position"
            return
        }
        guard !descriptionText.trimmingCharacters(in: .whitespaces).isEmpty else {
            Haptics.notify(.error)
            alertTitle = "Description required"
            alertMessage = "Please add a description"
            return
        }
        guard let location else {
            Haptics.notify(.error)
            alertTitle = "Location error"
            alertMessage = "Unable to get your location"
            return
        }

        Haptics.notify(.success)
        app.addPin(
            latitude: location.coordinate.latitude,
            longitude: location.coordinate.longitude,
            rating: rating,
            description: descriptionText,
            locationName: locationName,
            position: selectedPosition == "other" ? customPosition : selectedPosition,
            image: selectedImage
        )
        dismiss()
    }
}
