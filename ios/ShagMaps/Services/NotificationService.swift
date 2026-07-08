import Foundation
import UserNotifications

/// Schedules local notifications for social events (messages, likes, requests),
/// mirroring the companion app's notification behavior.
final class NotificationService {
    func requestPermission() {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, error in
            if let error {
                print("Notifications: authorization error - \(error.localizedDescription)")
            } else {
                print("Notifications: permission granted = \(granted)")
            }
        }
    }

    func schedule(title: String, body: String) {
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 1, repeats: false)
        let request = UNNotificationRequest(identifier: UUID().uuidString, content: content, trigger: trigger)
        UNUserNotificationCenter.current().add(request)
    }
}
