import SwiftUI
import MapKit

/// The main map tab: shows dropped pins, mode toggle, and the drop-pin button.
struct MapScreen: View {
    @Environment(AppViewModel.self) private var app
    @State private var locationService = LocationService()
    @State private var cameraPosition: MapCameraPosition = .automatic
    @State private var hasCentered = false
    @State private var selectedPin: Pin?
    @State private var showAddPin = false
    @State private var showNoLocationAlert = false

    private var filteredPins: [Pin] {
        app.pins.filter { $0.isSinglePlayer == app.isSinglePlayerMode }
    }

    var body: some View {
        ZStack {
            if locationService.currentLocation == nil {
                app.theme.background.ignoresSafeArea()
                Text(locationService.isDenied
                     ? "Location permission is required to use this app"
                     : "Loading map...")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(app.theme.text)
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 32)
            } else {
                mapView
            }

            VStack(spacing: 0) {
                header
                if app.isSinglePlayerMode {
                    singlePlayerBanner
                }
                Spacer()
            }

            VStack {
                Spacer()
                HStack(alignment: .bottom) {
                    if let pin = selectedPin {
                        PinDetailCard(pin: pin, theme: app.theme) {
                            withAnimation(.easeIn(duration: 0.2)) {
                                selectedPin = nil
                            }
                        }
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                    } else {
                        Spacer()
                        dropPinButton
                    }
                }
                .padding(.horizontal, 12)
                .padding(.bottom, 16)
            }
        }
        .sheet(isPresented: $showAddPin) {
            AddPinView(location: locationService.currentLocation)
        }
        .alert("No location", isPresented: $showNoLocationAlert) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("Please wait for location to be detected")
        }
        .task {
            locationService.requestPermission()
        }
        .onChange(of: locationService.currentLocation) { _, newLocation in
            guard let newLocation, !hasCentered else { return }
            hasCentered = true
            cameraPosition = .region(MKCoordinateRegion(
                center: newLocation.coordinate,
                span: MKCoordinateSpan(latitudeDelta: 0.05, longitudeDelta: 0.05)
            ))
        }
    }

    private var mapView: some View {
        Map(position: $cameraPosition) {
            UserAnnotation()
            ForEach(filteredPins) { pin in
                Annotation("", coordinate: pin.coordinate) {
                    Button {
                        Haptics.impact(.light)
                        withAnimation(.spring(response: 0.45, dampingFraction: 0.85)) {
                            selectedPin = pin
                        }
                    } label: {
                        PinMarker(pin: pin, isSelected: selectedPin?.id == pin.id, theme: app.theme)
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .ignoresSafeArea(edges: .top)
    }

    private var header: some View {
        HStack {
            Text("ShagMaps")
                .font(.system(size: 24, weight: .heavy))
                .foregroundStyle(app.theme.primary)
            Spacer()
            Button {
                Haptics.impact(.medium)
                withAnimation(.easeInOut(duration: 0.2)) {
                    app.toggleSinglePlayerMode()
                }
            } label: {
                HStack(spacing: 8) {
                    Image(systemName: "power")
                        .font(.system(size: 15, weight: .bold))
                    Text(app.isSinglePlayerMode ? "Multiplayer" : "Single Player")
                        .font(.system(size: 14, weight: .bold))
                }
                .foregroundStyle(.white)
                .padding(.horizontal, 16)
                .padding(.vertical, 10)
                .background(app.theme.primary)
                .clipShape(Capsule())
            }
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 12)
        .background {
            app.theme.cardBg
                .ignoresSafeArea(edges: .top)
                .shadow(color: .black.opacity(0.1), radius: 8, y: 2)
        }
    }

    private var singlePlayerBanner: some View {
        Text("Single Player")
            .font(.system(size: 16, weight: .bold))
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 12)
            .background(app.theme.primary)
            .clipShape(.rect(cornerRadius: 16))
            .padding(.horizontal, 20)
            .padding(.top, 12)
    }

    private var dropPinButton: some View {
        Button {
            guard locationService.currentLocation != nil else {
                Haptics.notify(.error)
                showNoLocationAlert = true
                return
            }
            Haptics.impact(.medium)
            showAddPin = true
        } label: {
            Image(systemName: "mappin")
                .font(.system(size: 26, weight: .semibold))
                .foregroundStyle(.white)
                .frame(width: 64, height: 64)
                .background(app.theme.primary)
                .clipShape(Circle())
                .shadow(color: .black.opacity(0.3), radius: 8, y: 4)
        }
        .padding(.trailing, 8)
        .padding(.bottom, 8)
    }
}

/// Circular map marker showing the pin's position icon.
struct PinMarker: View {
    let pin: Pin
    let isSelected: Bool
    let theme: AppTheme

    var body: some View {
        Circle()
            .fill(.white)
            .frame(width: 50, height: 50)
            .overlay {
                Color.clear
                    .frame(width: 38, height: 38)
                    .overlay {
                        AsyncImage(url: URL(string: Positions.iconURL(for: pin.position))) { phase in
                            if case .success(let image) = phase {
                                image.resizable().aspectRatio(contentMode: .fill)
                            } else {
                                Color(.secondarySystemBackground)
                            }
                        }
                        .allowsHitTesting(false)
                    }
                    .clipShape(Circle())
            }
            .overlay {
                Circle().stroke(
                    isSelected ? theme.primary : Color(hex: 0xFF1493),
                    lineWidth: isSelected ? 4 : 3
                )
            }
            .shadow(color: .black.opacity(0.3), radius: 4, y: 2)
    }
}
