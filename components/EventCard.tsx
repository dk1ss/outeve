import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSaved } from "../lib/SavedContext";
import { Colors, Radius, Spacing, Typography } from "../lib/theme";
import { formatDate, getGenreColor } from "../lib/utils";

type Event = {
  id: string;
  title: string;
  date: string;
  venue_name: string;
  music_genre: string;
  min_age: number;
  dresscode?: boolean;
};

type Props = {
  event: Event;
};

export default function EventCard({ event }: Props) {
  const router = useRouter();
  const { saved, toggleSave } = useSaved();

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.8}
      onPress={() => router.push(`/event/${event.id}` as any)}
    >
      <View style={[styles.image, { backgroundColor: getGenreColor(event.music_genre) }]}>
        <Text style={styles.imageText}>{event.venue_name}</Text>
        <TouchableOpacity
          style={styles.heartButton}
          onPress={(e) => {
            e.stopPropagation();
            toggleSave(event.id);
          }}
        >
          <Ionicons
            name={saved.includes(event.id) ? "heart" : "heart-outline"}
            size={20}
            color={Colors.text}
          />
        </TouchableOpacity>
      </View>
      <View style={styles.content}>
        <View style={styles.tags}>
          <View style={styles.tag}>
            <Text style={styles.tagText}>{event.music_genre}</Text>
          </View>
          <View style={styles.tag}>
            <Text style={styles.tagText}>{event.min_age}+</Text>
          </View>
          {event.dresscode && (
            <View style={styles.tag}>
              <Text style={styles.tagText}>Dresscode</Text>
            </View>
          )}
        </View>
        <Text style={styles.title}>{event.title}</Text>
        <View style={styles.row}>
          <Ionicons name="calendar-outline" size={13} color={Colors.textSubtle} />
          <Text style={styles.meta}>{formatDate(event.date)}</Text>
        </View>
        <View style={styles.row}>
          <Ionicons name="location-outline" size={13} color={Colors.textSubtle} />
          <Text style={styles.meta}>{event.venue_name}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    marginBottom: Spacing.sm + 4,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  image: { height: 120, alignItems: "center", justifyContent: "center" },
  imageText: { color: "rgba(255,255,255,0.3)", fontSize: Typography.sizes.md, fontWeight: Typography.weights.semibold },
  heartButton: {
    position: "absolute",
    top: 10,
    right: 10,
    backgroundColor: "rgba(0,0,0,0.4)",
    borderRadius: Radius.full,
    padding: Spacing.sm,
  },
  content: { padding: 14 },
  tags: { flexDirection: "row", gap: Spacing.sm, marginBottom: Spacing.sm, flexWrap: "wrap" },
  tag: {
    backgroundColor: Colors.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  tagText: { color: Colors.textMuted, fontSize: Typography.sizes.sm },
  title: { fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold, color: Colors.text, marginBottom: Spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
  meta: { fontSize: Typography.sizes.sm, color: Colors.textSubtle },
});
