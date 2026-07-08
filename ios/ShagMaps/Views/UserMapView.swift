import SwiftUI
import MapKit

/// A friend's map preview showing a sample of pins.
struct UserMapView: View {
    let userId: String
    let username: String

    @Environment(AppViewModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    @State private var userPins: [Pin] = []
    @State private var cameraPosition: MapCameraPosition = .region(
        MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 51.5074, longitude: -0.1278),
            span: MKCoordinateSpan(latitudeDelta: 0.5, longitudeDelta: 0.5)
        )
    )

    var body: some View {
        ZStack {
            Map(position: $cameraPosition) {
                ForEach(userPins) { pin in
                    Marker("", coordinate: pin.coordinate)
                        .tint(pin.isSinglePlayer ? Color(hex: 0x4169E1) : Color(hex: 0xFF69B4))
                }
            }
            .ignoresSafeArea(edges: .top)

            VStack {
                header
                Spacer()
                if userPins.isEmpty {
                    Text("No pins to display")
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundStyle(app.theme.textSecondary)
                        .frame(maxWidth: .infinity)
                        .padding(20)
                        .background(app.theme.cardBg)
                        .clipShape(.rect(cornerRadius: 16))
                        .shadow(color: .black.opacity(0.1), radius: 8, y: 2)
                        .padding(.horizontal, 20)
                        .padding(.bottom, 40)
                }
            }
        }
        .toolbar(.hidden, for: .navigationBar)
        .onAppear {
            userPins = Array(app.pins.shuffled().prefix(3))
            if let first = userPins.first {
                cameraPosition = .region(MKCoordinateRegion(
                    center: first.coordinate,
                    span: MKCoordinateSpan(latitudeDelta: 0.5, longitudeDelta: 0.5)
                ))
            }
        }
    }

    private var header: some View {
        HStack {
            Button {
                Haptics.impact(.light)
                dismiss()
            } label: {
                Image(systemName: "arrow.left")
                    .font(.system(size: 20, weight: .semibold))
                    .foregroundStyle(app.theme.primary)
                    .frame(width: 44, height: 44, alignment: .leading)
            }
            Spacer()
            Text("\(username)'s Map")
                .font(.system(size: 20, weight: .heavy))
                .foregroundStyle(app.theme.primary)
            Spacer()
            Color.clear.frame(width: 44, height: 44)
        }
        .padding(.horizontal, 20)
        .padding(.bottom, 8)
        .background {
            app.theme.cardBg
                .ignoresSafeArea(edges: .top)
                .shadow(color: .black.opacity(0.1), radius: 8, y: 2)
        }
    }
}
