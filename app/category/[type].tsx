import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    Dimensions,
    FlatList,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from "react-native";
import { useSaved } from "../../lib/SavedContext";
import { supabase } from "../../lib/supabase";
import { Colors, Radius, Spacing, Typography } from "../../lib/theme";
import { formatDate, getGenreColor } from "../../lib/utils";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CARD_WIDTH = (SCREEN_WIDTH - 48 - 12) / 2;

type Event = {
  id: string;
  title: string;
  date: string;
  venue_name: string;
  music_genre: string;
  min_age: number;
  dresscode: boolean;
  saved_count: number;
  featured: boolean;
  cover_image_url: string | null;
};

type CategoryConfig = {
  title: string;
  icon: string;
  sort: (events: Event[]) => Event[];
  filter: (events: Event[]) => Event[];
};

const CATEGORY_CONFIG: { [key: string]: CategoryConfig } = {
  "most-saved": {
    title: "Most Saved",
    icon: "heart",
    filter: (e) => e,
    sort: (e) => [...e].sort((a, b) => b.saved_count - a.saved_count),
  },
  new: {
    title: "New",
    icon: "sparkles-outline",
    filter: (e) => e,
    sort: (e) =>
      [...e].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
      ),
  },
  tonight: {
    title: "Tonight",
    icon: "moon-outline",
    filter: (e) => {
      const now = new Date();
      return e.filter(
        (ev) => new Date(ev.date).toDateString() === now.toDateString(),
      );
    },
    sort: (e) =>
      [...e].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
      ),
  },
  "this-week": {
    title: "This Week",
    icon: "calendar-outline",
    filter: (e) => {
      const now = new Date();
      const weekFromNow = new Date(now);
      weekFromNow.setDate(now.getDate() + 7);
      return e.filter((ev) => {
        const d = new Date(ev.date);
        return d >= now && d <= weekFromNow;
      });
    },
    sort: (e) =>
      [...e].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
      ),
  },
  "near-you": {
    title: "Near You",
    icon: "location-outline",
    filter: (e) => e,
    sort: (e) =>
      [...e].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
      ),
  },
  "16-plus": {
    title: "16+ Events",
    icon: "people-outline",
    filter: (e) => e.filter((ev) => ev.min_age <= 16),
    sort: (e) =>
      [...e].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
      ),
  },
};

export default function CategoryScreen() {
  const { type } = useLocalSearchParams();
  const router = useRouter();
  const { saved, toggleSave } = useSaved();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  const config = CATEGORY_CONFIG[type as string];

  useEffect(() => {
    const fetchEvents = async () => {
      const { data } = await supabase
        .from("events")
        .select("*")
        .eq("status", "live");

      if (data) {
        const filtered = config.filter(data);
        const sorted = config.sort(filtered);
        setEvents(sorted);
      }
      setLoading(false);
    };

    if (config) fetchEvents();
  }, [type]);

  if (!config) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Category not found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={22} color="#ffffff" />
        </TouchableOpacity>
        <View style={styles.headerTitle}>
          <Ionicons name={config.icon as any} size={18} color="#ffffff" />
          <Text style={styles.title}>{config.title}</Text>
        </View>
        <Text style={styles.count}>{events.length} events</Text>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>outeve</Text>
        </View>
      ) : events.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name={config.icon as any} size={48} color="#333" />
          <Text style={styles.emptyTitle}>No events found</Text>
          <Text style={styles.emptySubtitle}>Check back soon</Text>
        </View>
      ) : (
        <FlatList
          data={events}
          numColumns={2}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.grid}
          columnWrapperStyle={styles.row}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.8}
              onPress={() => router.push(`/event/${item.id}` as any)}
            >
              {/* Cover */}
              <View
                style={[
                  styles.cardImage,
                  { backgroundColor: getGenreColor(item.music_genre) },
                ]}
              >
                <Text style={styles.cardImageText}>{item.venue_name}</Text>
                <TouchableOpacity
                  style={styles.heartButton}
                  onPress={(e) => {
                    e.stopPropagation();
                    toggleSave(item.id);
                  }}
                >
                  <Ionicons
                    name={saved.includes(item.id) ? "heart" : "heart-outline"}
                    size={16}
                    color="#ffffff"
                  />
                </TouchableOpacity>
              </View>

              {/* Content */}
              <View style={styles.cardContent}>
                <View style={styles.cardTags}>
                  <View style={styles.tag}>
                    <Text style={styles.tagText}>{item.min_age}+</Text>
                  </View>
                  {item.dresscode && (
                    <View style={styles.tag}>
                      <Text style={styles.tagText}>DC</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {item.title}
                </Text>
                <Text style={styles.cardDate} numberOfLines={1}>
                  {formatDate(item.date)}
                </Text>
                <Text style={styles.cardVenue} numberOfLines={1}>
                  {item.venue_name}
                </Text>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 64,
    paddingBottom: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  headerTitle: { flexDirection: "row", alignItems: "center", gap: Spacing.sm },
  title: { fontSize: Typography.sizes.lg + 1, fontWeight: Typography.weights.bold, color: Colors.text },
  count: { fontSize: Typography.sizes.sm, color: Colors.textFaint },
  loadingContainer: { flex: 1, alignItems: "center", justifyContent: "center" },
  loadingText: { fontSize: Typography.sizes.xxxl, fontWeight: Typography.weights.bold, color: Colors.text, letterSpacing: 2 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: Spacing.sm },
  emptyTitle: { fontSize: Typography.sizes.lg + 1, fontWeight: Typography.weights.semibold, color: Colors.text, marginTop: Spacing.sm },
  emptySubtitle: { fontSize: Typography.sizes.sm + 1, color: Colors.textFaint },
  errorText: { color: Colors.textFaint, fontSize: Typography.sizes.md + 1, textAlign: "center", marginTop: 100 },
  grid: { paddingHorizontal: Spacing.lg, paddingBottom: 32 },
  row: { gap: 12, marginBottom: 12 },
  card: {
    width: CARD_WIDTH,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardImage: { width: CARD_WIDTH, height: CARD_WIDTH * 0.65, alignItems: "center", justifyContent: "center" },
  cardImageText: { color: "rgba(255,255,255,0.2)", fontSize: Typography.sizes.xs, fontWeight: Typography.weights.semibold },
  heartButton: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: "rgba(0,0,0,0.4)",
    borderRadius: 16,
    padding: 6,
  },
  cardContent: { padding: 10, gap: 3 },
  cardTags: { flexDirection: "row", gap: 4, marginBottom: 4 },
  tag: { backgroundColor: Colors.border, paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.full },
  tagText: { color: Colors.textSubtle, fontSize: Typography.sizes.xs },
  cardTitle: { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold, color: Colors.text, lineHeight: 18 },
  cardDate: { fontSize: Typography.sizes.xs, color: Colors.textSubtle },
  cardVenue: { fontSize: Typography.sizes.xs, color: Colors.textFaint },
});
