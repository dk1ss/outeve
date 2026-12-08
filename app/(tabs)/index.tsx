import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Dimensions,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSaved } from "../../lib/SavedContext";
import { supabase } from "../../lib/supabase";
import { Colors, Radius, Spacing, Typography } from "../../lib/theme";
import { formatDate, formatDateShort, getGenreColor } from "../../lib/utils";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CARD_WIDTH = 200;
const CARD_HEIGHT = 120;

type Event = {
  id: string;
  title: string;
  description: string;
  date: string;
  venue_name: string;
  location: string;
  music_genre: string;
  min_age: number;
  cover_image_url: string | null;
  featured: boolean;
  saved_count: number;
};

const isTonight = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  return date.toDateString() === now.toDateString();
};

const isThisWeek = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const weekFromNow = new Date(now);
  weekFromNow.setDate(now.getDate() + 7);
  return date >= now && date <= weekFromNow;
};

// Hero Carousel
function HeroCarousel({
  events,
  saved,
  toggleSave,
  router,
}: {
  events: Event[];
  saved: string[];
  toggleSave: (id: string) => void;
  router: any;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const intervalRef = useRef<any>(null);

  useEffect(() => {
    if (events.length <= 1) return;
    intervalRef.current = setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % events.length;
        flatListRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, 3500);
    return () => clearInterval(intervalRef.current);
  }, [events.length]);

  if (events.length === 0) return null;

  return (
    <View style={heroStyles.container}>
      <FlatList
        ref={flatListRef}
        data={events}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        onMomentumScrollEnd={(e) => {
          const index = Math.round(
            e.nativeEvent.contentOffset.x / SCREEN_WIDTH,
          );
          setActiveIndex(index);
        }}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[heroStyles.card, { width: SCREEN_WIDTH }]}
            activeOpacity={0.9}
            onPress={() => router.push(`/event/${item.id}` as any)}
          >
            <View
              style={[
                heroStyles.image,
                { backgroundColor: getGenreColor(item.music_genre) },
              ]}
            >
              <View style={heroStyles.overlay} />

              <View style={heroStyles.featuredBadge}>
                <Ionicons name="star" size={10} color="#000" />
                <Text style={heroStyles.featuredText}>Featured</Text>
              </View>

              <TouchableOpacity
                style={heroStyles.heartButton}
                onPress={(e) => {
                  e.stopPropagation();
                  toggleSave(item.id);
                }}
              >
                <Ionicons
                  name={saved.includes(item.id) ? "heart" : "heart-outline"}
                  size={22}
                  color="#ffffff"
                />
              </TouchableOpacity>

              <View style={heroStyles.content}>
                <View style={heroStyles.tags}>
                  <View style={heroStyles.tag}>
                    <Text style={heroStyles.tagText}>{item.music_genre}</Text>
                  </View>
                  <View style={heroStyles.tag}>
                    <Text style={heroStyles.tagText}>{item.min_age}+</Text>
                  </View>
                </View>
                <Text style={heroStyles.title} numberOfLines={2}>
                  {item.title}
                </Text>
                <View style={heroStyles.infoRow}>
                  <Ionicons
                    name="calendar-outline"
                    size={13}
                    color="rgba(255,255,255,0.7)"
                  />
                  <Text style={heroStyles.infoText}>
                    {formatDate(item.date)}
                  </Text>
                </View>
                <View style={heroStyles.infoRow}>
                  <Ionicons
                    name="location-outline"
                    size={13}
                    color="rgba(255,255,255,0.7)"
                  />
                  <Text style={heroStyles.infoText}>{item.venue_name}</Text>
                </View>
              </View>
            </View>
          </TouchableOpacity>
        )}
      />

      {events.length > 1 && (
        <View style={heroStyles.dots}>
          {events.map((_, i) => (
            <View
              key={i}
              style={[
                heroStyles.dot,
                i === activeIndex && heroStyles.dotActive,
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

// Horizontal Event Row
function EventRow({
  title,
  icon,
  categoryType,
  events,
  saved,
  toggleSave,
  router,
}: {
  title: string;
  icon: string;
  categoryType: string;
  events: Event[];
  saved: string[];
  toggleSave: (id: string) => void;
  router: any;
}) {
  if (events.length === 0) return null;

  return (
    <View style={rowStyles.container}>
      <View style={rowStyles.header}>
        <View style={rowStyles.titleRow}>
          <Ionicons name={icon as any} size={16} color="#ffffff" />
          <Text style={rowStyles.title}>{title}</Text>
        </View>
        <TouchableOpacity
          style={rowStyles.seeAll}
          onPress={() => router.push(`/category/${categoryType}` as any)}
        >
          <Text style={rowStyles.seeAllText}>See all</Text>
          <Ionicons name="chevron-forward" size={14} color="#555" />
        </TouchableOpacity>
      </View>
      {/* rest bleibt gleich */}
      <FlatList
        data={events}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        contentContainerStyle={rowStyles.list}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={rowStyles.card}
            activeOpacity={0.8}
            onPress={() => router.push(`/event/${item.id}` as any)}
          >
            <View
              style={[
                rowStyles.image,
                { backgroundColor: getGenreColor(item.music_genre) },
              ]}
            >
              <Text style={rowStyles.imageText}>{item.venue_name}</Text>
              <TouchableOpacity
                style={rowStyles.heartButton}
                onPress={(e) => {
                  e.stopPropagation();
                  toggleSave(item.id);
                }}
              >
                <Ionicons
                  name={saved.includes(item.id) ? "heart" : "heart-outline"}
                  size={14}
                  color="#ffffff"
                />
              </TouchableOpacity>
            </View>
            <View style={rowStyles.cardContent}>
              <Text style={rowStyles.cardTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={rowStyles.cardDate} numberOfLines={1}>
                {formatDateShort(item.date)}
              </Text>
              <Text style={rowStyles.cardVenue} numberOfLines={1}>
                {item.venue_name}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

export default function DiscoverScreen() {
  const router = useRouter();
  const { saved, toggleSave } = useSaved();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchEvents = async () => {
    const { data } = await supabase
      .from("events")
      .select("*")
      .eq("status", "live")
      .order("date", { ascending: true });
    if (data) setEvents(data);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchEvents();
  };

  const featuredEvents = events.filter((e) => e.featured);
  const mostSaved = [...events].sort((a, b) => b.saved_count - a.saved_count);
  const newEvents = [...events]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 10);
  const tonightEvents = events.filter((e) => isTonight(e.date));
  const thisWeekEvents = events.filter((e) => isThisWeek(e.date));
  const nearYouEvents = events;
  const sixteenPlusEvents = events.filter((e) => e.min_age <= 16);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>outeve</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.logo}>outeve</Text>
        <Text style={styles.headerSub}>Vienna 🇦🇹</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#ffffff"
          />
        }
      >
        <HeroCarousel
          events={featuredEvents}
          saved={saved}
          toggleSave={toggleSave}
          router={router}
        />

        <EventRow
          title="Most Saved"
          icon="heart"
          categoryType="most-saved"
          events={mostSaved}
          saved={saved}
          toggleSave={toggleSave}
          router={router}
        />
        <EventRow
          title="New"
          icon="sparkles-outline"
          categoryType="new"
          events={newEvents}
          saved={saved}
          toggleSave={toggleSave}
          router={router}
        />
        <EventRow
          title="Tonight"
          icon="moon-outline"
          categoryType="tonight"
          events={tonightEvents}
          saved={saved}
          toggleSave={toggleSave}
          router={router}
        />
        <EventRow
          title="This Week"
          icon="calendar-outline"
          categoryType="this-week"
          events={thisWeekEvents}
          saved={saved}
          toggleSave={toggleSave}
          router={router}
        />
        <EventRow
          title="Near You"
          icon="location-outline"
          categoryType="near-you"
          events={nearYouEvents}
          saved={saved}
          toggleSave={toggleSave}
          router={router}
        />
        <EventRow
          title="16+ Events"
          icon="people-outline"
          categoryType="16-plus"
          events={sixteenPlusEvents}
          saved={saved}
          toggleSave={toggleSave}
          router={router}
        />

        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  loadingContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    fontSize: Typography.sizes.xxxl,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    letterSpacing: 2,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: Spacing.lg,
    paddingTop: 64,
    paddingBottom: Spacing.md + 4,
  },
  logo: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    letterSpacing: 2,
  },
  headerSub: { fontSize: Typography.sizes.sm + 1, color: Colors.textFaint },
});

const heroStyles = StyleSheet.create({
  container: { marginBottom: Spacing.sm },
  card: { paddingHorizontal: Spacing.lg },
  image: {
    height: 220,
    borderRadius: Radius.xl,
    overflow: "hidden",
    justifyContent: "space-between",
    padding: Spacing.md,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  featuredBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.text,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    alignSelf: "flex-start",
  },
  featuredText: { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold, color: Colors.background },
  heartButton: {
    position: "absolute",
    top: 16,
    right: 16,
    backgroundColor: "rgba(0,0,0,0.4)",
    borderRadius: Radius.full,
    padding: Spacing.sm,
  },
  content: { gap: 4 },
  tags: { flexDirection: "row", gap: 6, marginBottom: 4 },
  tag: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  tagText: { color: Colors.text, fontSize: Typography.sizes.xs },
  title: {
    fontSize: Typography.sizes.xl + 2,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: 6,
  },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  infoText: { color: "rgba(255,255,255,0.7)", fontSize: 12 },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    marginTop: 12,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.inactive },
  dotActive: { backgroundColor: Colors.text, width: 18 },
});

const rowStyles = StyleSheet.create({
  container: { marginBottom: 28 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: Spacing.lg,
    marginBottom: 12,
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  title: { fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold, color: Colors.text },
  count: { fontSize: Typography.sizes.sm - 1, color: Colors.textFaint },
  list: { paddingHorizontal: Spacing.lg, gap: 12 },
  card: {
    width: CARD_WIDTH,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  image: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  imageText: {
    color: "rgba(255,255,255,0.25)",
    fontSize: Typography.sizes.sm - 1,
    fontWeight: Typography.weights.semibold,
  },
  heartButton: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: "rgba(0,0,0,0.4)",
    borderRadius: 16,
    padding: 6,
  },
  cardContent: { padding: 10, gap: 3 },
  cardTitle: { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold, color: Colors.text },
  cardDate: { fontSize: Typography.sizes.xs, color: Colors.textSubtle },
  cardVenue: { fontSize: Typography.sizes.xs, color: Colors.textFaint },
  seeAll: { flexDirection: "row", alignItems: "center", gap: 2 },
  seeAllText: { fontSize: Typography.sizes.sm, color: Colors.textFaint },
});
