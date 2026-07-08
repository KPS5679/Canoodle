import SwiftUI
import PhotosUI

/// Full-screen post composer.
struct CreatePostView: View {
    @Environment(AppViewModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    @State private var postContent = ""
    @State private var selectedImage: String?
    @State private var photoItem: PhotosPickerItem?
    @State private var showCamera = false
    @State private var showEmptyAlert = false
    @State private var showCameraUnavailableAlert = false
    @State private var shareScale: CGFloat = 1

    private let maxChars = 500

    private var canPost: Bool {
        !postContent.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || selectedImage != nil
    }

    var body: some View {
        VStack(spacing: 0) {
            header

            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    HStack(alignment: .top, spacing: 12) {
                        AvatarView(
                            imageRef: app.currentUser?.profileImage,
                            name: app.currentUser?.username ?? "?",
                            size: 40,
                            theme: app.theme
                        )
                        VStack(alignment: .leading, spacing: 6) {
                            Text(app.currentUser?.username ?? "You")
                                .font(.system(size: 15, weight: .semibold))
                                .foregroundStyle(app.theme.text)
                            TextField(
                                "Share an experience, thought, or memory...",
                                text: $postContent,
                                axis: .vertical
                            )
                            .font(.system(size: 16))
                            .foregroundStyle(app.theme.text)
                            .lineLimit(5...15)
                            .onChange(of: postContent) { _, newValue in
                                if newValue.count > maxChars {
                                    postContent = String(newValue.prefix(maxChars))
                                }
                            }
                        }
                    }

                    if let selectedImage {
                        ImageCard(ref: selectedImage, height: 200, cornerRadius: 14)
                            .overlay(alignment: .topTrailing) {
                                Button {
                                    Haptics.impact(.light)
                                    self.selectedImage = nil
                                } label: {
                                    Image(systemName: "xmark")
                                        .font(.system(size: 12, weight: .bold))
                                        .foregroundStyle(.white)
                                        .frame(width: 28, height: 28)
                                        .background(.black.opacity(0.55))
                                        .clipShape(Circle())
                                }
                                .padding(8)
                            }
                            .padding(.leading, 52)
                    }

                    if !postContent.isEmpty {
                        Text("\(postContent.count)/\(maxChars)")
                            .font(.system(size: 12, weight: .medium))
                            .foregroundStyle(
                                postContent.count > Int(Double(maxChars) * 0.9)
                                ? app.theme.accent
                                : app.theme.textSecondary
                            )
                            .frame(maxWidth: .infinity, alignment: .trailing)
                    }
                }
                .padding(.horizontal, 16)
                .padding(.top, 20)
                .padding(.bottom, 40)
            }
            .scrollDismissesKeyboard(.interactively)

            toolbar
        }
        .background(app.theme.background)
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
        .alert("Empty post", isPresented: $showEmptyAlert) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("Please add some content or an image")
        }
        .alert("Camera unavailable", isPresented: $showCameraUnavailableAlert) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("Install this app on your device via the Rork App to use the camera.")
        }
    }

    private var header: some View {
        HStack {
            Button {
                Haptics.impact(.light)
                dismiss()
            } label: {
                Image(systemName: "xmark")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(app.theme.textSecondary)
                    .frame(width: 36, height: 36)
                    .background(app.theme.background)
                    .clipShape(Circle())
            }
            Spacer()
            Text("Create Post")
                .font(.system(size: 17, weight: .semibold))
                .foregroundStyle(app.theme.text)
            Spacer()
            Button {
                handlePost()
            } label: {
                Text("Share")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(.white)
                    .opacity(canPost ? 1 : 0.5)
                    .padding(.horizontal, 20)
                    .padding(.vertical, 9)
                    .background(canPost ? app.theme.primary : app.theme.border)
                    .clipShape(Capsule())
            }
            .disabled(!canPost)
            .scaleEffect(shareScale)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        .background(app.theme.cardBg)
        .overlay(alignment: .bottom) {
            app.theme.border.frame(height: 0.5)
        }
    }

    private var toolbar: some View {
        HStack(spacing: 10) {
            Button {
                Haptics.impact(.light)
                if CameraPicker.isCameraAvailable {
                    showCamera = true
                } else {
                    showCameraUnavailableAlert = true
                }
            } label: {
                toolbarLabel(icon: "camera", label: "Camera")
            }
            PhotosPicker(selection: $photoItem, matching: .images) {
                toolbarLabel(icon: "photo.badge.plus", label: "Gallery")
            }
            Spacer()
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .background(app.theme.cardBg)
        .overlay(alignment: .top) {
            app.theme.border.frame(height: 0.5)
        }
    }

    private func toolbarLabel(icon: String, label: String) -> some View {
        HStack(spacing: 6) {
            Image(systemName: icon)
                .font(.system(size: 16))
                .foregroundStyle(app.theme.primary)
            Text(label)
                .font(.system(size: 13, weight: .medium))
                .foregroundStyle(app.theme.textSecondary)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 8)
        .background(app.theme.background)
        .clipShape(Capsule())
    }

    private func handlePost() {
        guard canPost else {
            Haptics.notify(.error)
            showEmptyAlert = true
            return
        }
        withAnimation(.easeInOut(duration: 0.08)) {
            shareScale = 0.9
        }
        withAnimation(.easeInOut(duration: 0.08).delay(0.08)) {
            shareScale = 1
        }
        Haptics.notify(.success)
        app.addPost(content: postContent, image: selectedImage)
        dismiss()
    }
}
