# Enable searching and finding real users

**Problem:** The friend search currently only shows 4 fake/hardcoded users. Real registered users cannot be found or added as friends.

**Changes:**

### Backend
- Add a **search** endpoint to the users service that filters registered users by username (case-insensitive partial match)

### Friends Screen
- Replace the hardcoded mock user list with a **live search** that queries the backend for real registered users
- Show a loading indicator while searching
- Add a small delay (debounce) so it doesn't search on every keystroke
- Show a helpful message when no users are found ("No users found matching...")
- Exclude the current user and existing friends from results
- Tapping a user in search results still sends a friend request as before

### User Profile View
- When tapping on a search result or a friend, navigate to their profile page showing their username, profile picture, and bio