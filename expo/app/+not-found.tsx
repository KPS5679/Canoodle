import { Link, Stack } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { useApp } from "@/contexts/AppContext";

export default function NotFoundScreen() {
  const { theme } = useApp();
  
  return (
    <>
      <Stack.Screen options={{ title: "Oops!" }} />
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <Text style={[styles.title, { color: theme.text }]}>This screen doesn&apos;t exist.</Text>

        <Link href="/" style={[styles.link, { backgroundColor: theme.primary }]}>
          <Text style={styles.linkText}>Go to home screen!</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 20,
  },
  link: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 16,
  },
  linkText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
