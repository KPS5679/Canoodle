import Foundation
import CoreLocation

/// A dropped experience pin on the map.
nonisolated struct Pin: Codable, Equatable, Identifiable {
    var id: String
    var latitude: Double
    var longitude: Double
    var rating: Int
    var description: String
    var locationName: String
    var timestamp: Date
    var isSinglePlayer: Bool
    var position: String
    var image: String?
}

extension Pin {
    var coordinate: CLLocationCoordinate2D {
        CLLocationCoordinate2D(latitude: latitude, longitude: longitude)
    }
}
