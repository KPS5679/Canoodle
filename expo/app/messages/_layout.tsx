import { Stack } from "expo-router";

// All message screens draw their own app-styled headers, so the nested
// stack renders without native navigation bars.
export default function MessagesLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
