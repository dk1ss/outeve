import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../lib/supabase";
import { Colors, Radius, Spacing, Typography } from "../../lib/theme";
import EventCard from "../../components/EventCard";

type Event = {
  id: string;
  title: string;
  description: string;
  date: string;
  venue_name: string;
  music_genre: string;
  min_age: number;
  dresscode: boolean;
  ticket_types?: { price: number }[];
};

type Filters = {
  date: string;
  genres: string[];
  age: string;
  dresscode: string;
  price: string;
};

const DATE_OPTIONS = ["This Week", "Weekend", "This Month"];
const GENRE_OPTIONS = [
  "House",
  "Electronic",
  "Pop",
  "Hip Hop",
  "R&B",
  "Techno",
  "Charts",
];
const AGE_OPTIONS = ["16+", "18+", "21+"];
const DRESSCODE_OPTIONS = ["Dresscode", "No Dresscode"];
const PRICE_OPTIONS = ["Free", "Under €10", "€10–20", "Over €20"];

const DEFAULT_FILTERS: Filters = {
  date: "",
  genres: [],
  age: "",
  dresscode: "",
  price: "",
};

const countActiveFilters = (filters: Filters) => {
  let count = 0;
  if (filters.date) count++;
  if (filters.genres.length > 0) count += filters.genres.length;
  if (filters.age) count++;
  if (filters.dresscode) count++;
  if (filters.price) count++;
  return count;
};

export default function SearchScreen() {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [tempFilters, setTempFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [showFilter, setShowFilter] = useState(false);
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchEvents = async () => {
    setLoading(true);

    let q = supabase
      .from("events")
      .select("*, ticket_types(price)")
      .eq("status", "live")
      .order("date", { ascending: true });

    if (query.trim()) q = q.ilike("title", `%${query}%`);
    if (filters.age) q = q.eq("min_age", parseInt(filters.age));
    if (filters.dresscode === "Dresscode") q = q.eq("dresscode", true);
    if (filters.dresscode === "No Dresscode") q = q.eq("dresscode", false);

    const now = new Date();
    if (filters.date === "Diese Woche") {
      const end = new Date(now);
      end.setDate(now.getDate() + 7);
      q = q.gte("date", now.toISOString()).lte("date", end.toISOString());
    } else if (filters.date === "Wochenende") {
      const friday = new Date(now);
      friday.setDate(now.getDate() + ((5 - now.getDay() + 7) % 7));
      const sunday = new Date(friday);
      sunday.setDate(friday.getDate() + 2);
      q = q.gte("date", friday.toISOString()).lte("date", sunday.toISOString());
    } else if (filters.date === "Dieser Monat") {
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      q = q.gte("date", now.toISOString()).lte("date", end.toISOString());
    }

    const { data } = await q;
    let results = data || [];

    // Genre filter (client-side, mehrere möglich)
    if (filters.genres.length > 0) {
      results = results.filter((event: Event) =>
        filters.genres.some((g) =>
          event.music_genre.toLowerCase().includes(g.toLowerCase()),
        ),
      );
    }

    // Price filter (client-side)
    if (filters.price) {
      results = results.filter((event: Event) => {
        const prices = event.ticket_types?.map((t) => t.price) || [];
        const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
        if (filters.price === "Free") return minPrice === 0;
        if (filters.price === "Under €10") return minPrice < 10;
        if (filters.price === "€10–20") return minPrice >= 10 && minPrice <= 20;
        if (filters.price === "Over €20") return minPrice > 20;
        return true;
      });
    }

    setEvents(results);
    setLoading(false);
  };

  useEffect(() => {
    fetchEvents();
  }, [query, filters]);

  const openFilter = () => {
    setTempFilters({ ...filters, genres: [...filters.genres] });
    setShowFilter(true);
  };

  const applyFilters = () => {
    setFilters(tempFilters);
    setShowFilter(false);
  };

  const resetFilters = () => setTempFilters(DEFAULT_FILTERS);

  // Toggle single value (date, age, dresscode, price)
  const toggleSingle = (key: keyof Omit<Filters, "genres">, value: string) => {
    setTempFilters((prev) => ({
      ...prev,
      [key]: prev[key] === value ? "" : value,
    }));
  };

  // Toggle genre (multi-select)
  const toggleGenre = (genre: string) => {
    setTempFilters((prev) => ({
      ...prev,
      genres: prev.genres.includes(genre)
        ? prev.genres.filter((g) => g !== genre)
        : [...prev.genres, genre],
    }));
  };

  const activeCount = countActiveFilters(filters);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Search</Text>

        <View style={styles.searchRow}>
          <View style={styles.searchInputContainer}>
            <Ionicons name="search-outline" size={18} color="#555" />
            <TextInput
              style={styles.input}
              placeholder="Events, venues..."
              placeholderTextColor="#555"
              value={query}
              onChangeText={setQuery}
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery("")}>
                <Ionicons name="close-circle" size={18} color="#555" />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity style={styles.filterButton} onPress={openFilter}>
            <Ionicons name="options-outline" size={20} color="#ffffff" />
            {activeCount > 0 && (
              <View style={styles.filterBadge}>
                <Text style={styles.filterBadgeText}>{activeCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Active Filter Tags */}
        {activeCount > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.activeTags}
          >
            <TouchableOpacity
              style={styles.clearAll}
              onPress={() => setFilters(DEFAULT_FILTERS)}
            >
              <Text style={styles.clearAllText}>Clear all</Text>
            </TouchableOpacity>

            {filters.date ? (
              <TouchableOpacity
                style={styles.activeTag}
                onPress={() => setFilters((p) => ({ ...p, date: "" }))}
              >
                <Text style={styles.activeTagText}>{filters.date}</Text>
                <Ionicons
                  name="close"
                  size={12}
                  color="#fff"
                  style={{ marginLeft: 4 }}
                />
              </TouchableOpacity>
            ) : null}
            {filters.genres.map((g) => (
              <TouchableOpacity
                key={g}
                style={styles.activeTag}
                onPress={() =>
                  setFilters((p) => ({
                    ...p,
                    genres: p.genres.filter((x) => x !== g),
                  }))
                }
              >
                <Text style={styles.activeTagText}>{g}</Text>
                <Ionicons
                  name="close"
                  size={12}
                  color="#fff"
                  style={{ marginLeft: 4 }}
                />
              </TouchableOpacity>
            ))}
            {filters.age ? (
              <TouchableOpacity
                style={styles.activeTag}
                onPress={() => setFilters((p) => ({ ...p, age: "" }))}
              >
                <Text style={styles.activeTagText}>{filters.age}</Text>
                <Ionicons
                  name="close"
                  size={12}
                  color="#fff"
                  style={{ marginLeft: 4 }}
                />
              </TouchableOpacity>
            ) : null}
            {filters.dresscode ? (
              <TouchableOpacity
                style={styles.activeTag}
                onPress={() => setFilters((p) => ({ ...p, dresscode: "" }))}
              >
                <Text style={styles.activeTagText}>{filters.dresscode}</Text>
                <Ionicons
                  name="close"
                  size={12}
                  color="#fff"
                  style={{ marginLeft: 4 }}
                />
              </TouchableOpacity>
            ) : null}
            {filters.price ? (
              <TouchableOpacity
                style={styles.activeTag}
                onPress={() => setFilters((p) => ({ ...p, price: "" }))}
              >
                <Text style={styles.activeTagText}>{filters.price}</Text>
                <Ionicons
                  name="close"
                  size={12}
                  color="#fff"
                  style={{ marginLeft: 4 }}
                />
              </TouchableOpacity>
            ) : null}
          </ScrollView>
        )}
      </View>

      {/* Results */}
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        {loading ? (
          <Text style={styles.statusText}>Searching...</Text>
        ) : events.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="search-outline" size={48} color="#333" />
            <Text style={styles.emptyTitle}>No events found</Text>
            <Text style={styles.emptySubtitle}>Try different filters</Text>
          </View>
        ) : (
          <>
            <Text style={styles.resultsCount}>
              {events.length} event{events.length !== 1 ? "s" : ""} found
            </Text>
            {events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </>
        )}
        <View style={{ height: 32 }} />
      </ScrollView>

      {/* Filter Modal */}
      <Modal visible={showFilter} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            onPress={() => setShowFilter(false)}
          />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={resetFilters}>
                <Text style={styles.resetText}>Reset</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Filter</Text>
              <TouchableOpacity onPress={applyFilters}>
                <Text style={styles.applyText}>Apply</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Date */}
              <View style={styles.filterSection}>
                <Text style={styles.filterSectionTitle}>Date</Text>
                <View style={styles.filterChips}>
                  {DATE_OPTIONS.map((o) => (
                    <TouchableOpacity
                      key={o}
                      style={
                        tempFilters.date === o
                          ? styles.chipActive
                          : styles.chipInactive
                      }
                      onPress={() => toggleSingle("date", o)}
                    >
                      <Text
                        style={
                          tempFilters.date === o
                            ? styles.chipTextActive
                            : styles.chipTextInactive
                        }
                      >
                        {o}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Genre – multi select */}
              <View style={styles.filterSection}>
                <Text style={styles.filterSectionTitle}>Genre</Text>
                <View style={styles.filterChips}>
                  {GENRE_OPTIONS.map((o) => (
                    <TouchableOpacity
                      key={o}
                      style={
                        tempFilters.genres.includes(o)
                          ? styles.chipActive
                          : styles.chipInactive
                      }
                      onPress={() => toggleGenre(o)}
                    >
                      <Text
                        style={
                          tempFilters.genres.includes(o)
                            ? styles.chipTextActive
                            : styles.chipTextInactive
                        }
                      >
                        {o}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Age */}
              <View style={styles.filterSection}>
                <Text style={styles.filterSectionTitle}>Age</Text>
                <View style={styles.filterChips}>
                  {AGE_OPTIONS.map((o) => (
                    <TouchableOpacity
                      key={o}
                      style={
                        tempFilters.age === o
                          ? styles.chipActive
                          : styles.chipInactive
                      }
                      onPress={() => toggleSingle("age", o)}
                    >
                      <Text
                        style={
                          tempFilters.age === o
                            ? styles.chipTextActive
                            : styles.chipTextInactive
                        }
                      >
                        {o}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Dresscode */}
              <View style={styles.filterSection}>
                <Text style={styles.filterSectionTitle}>Dresscode</Text>
                <View style={styles.filterChips}>
                  {DRESSCODE_OPTIONS.map((o) => (
                    <TouchableOpacity
                      key={o}
                      style={
                        tempFilters.dresscode === o
                          ? styles.chipActive
                          : styles.chipInactive
                      }
                      onPress={() => toggleSingle("dresscode", o)}
                    >
                      <Text
                        style={
                          tempFilters.dresscode === o
                            ? styles.chipTextActive
                            : styles.chipTextInactive
                        }
                      >
                        {o}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Price */}
              <View style={styles.filterSection}>
                <Text style={styles.filterSectionTitle}>Price</Text>
                <View style={styles.filterChips}>
                  {PRICE_OPTIONS.map((o) => (
                    <TouchableOpacity
                      key={o}
                      style={
                        tempFilters.price === o
                          ? styles.chipActive
                          : styles.chipInactive
                      }
                      onPress={() => toggleSingle("price", o)}
                    >
                      <Text
                        style={
                          tempFilters.price === o
                            ? styles.chipTextActive
                            : styles.chipTextInactive
                        }
                      >
                        {o}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={{ height: 48 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: Spacing.lg, paddingTop: 64, paddingBottom: Spacing.sm },
  title: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  searchRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  searchInputContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surfaceRaised,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    color: Colors.text,
    fontSize: Typography.sizes.md,
    marginLeft: Spacing.sm,
  },
  filterButton: {
    width: 50,
    height: 50,
    backgroundColor: Colors.surfaceRaised,
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  filterBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: Colors.text,
    borderRadius: 10,
    width: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  filterBadgeText: { color: Colors.background, fontSize: 10, fontWeight: Typography.weights.bold },
  activeTags: { marginBottom: 12 },
  activeTag: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.border,
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.inactive,
  },
  activeTagText: { color: Colors.text, fontSize: Typography.sizes.sm - 1 },
  clearAll: { paddingHorizontal: 12, paddingVertical: 6, justifyContent: "center" },
  clearAllText: { color: Colors.textFaint, fontSize: Typography.sizes.sm - 1 },
  scroll: { flex: 1, paddingHorizontal: Spacing.lg },
  statusText: { color: Colors.textFaint, fontSize: Typography.sizes.sm + 1, textAlign: "center", marginTop: 32 },
  resultsCount: { color: Colors.textFaint, fontSize: Typography.sizes.sm, marginBottom: Spacing.md },
  empty: { alignItems: "center", justifyContent: "center", gap: Spacing.sm, marginTop: 80 },
  emptyTitle: { fontSize: Typography.sizes.lg + 1, fontWeight: Typography.weights.semibold, color: Colors.text, marginTop: Spacing.sm },
  emptySubtitle: { fontSize: Typography.sizes.sm + 1, color: Colors.textFaint },
  modalOverlay: { flex: 1, justifyContent: "flex-end" },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.6)" },
  modalSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    maxHeight: "85%",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: Colors.inactive,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: Spacing.sm,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    marginBottom: Spacing.sm,
  },
  modalTitle: { fontSize: Typography.sizes.md + 1, fontWeight: Typography.weights.semibold, color: Colors.text },
  resetText: { color: Colors.textFaint, fontSize: Typography.sizes.sm + 1 },
  applyText: { color: Colors.text, fontSize: Typography.sizes.sm + 1, fontWeight: Typography.weights.semibold },
  filterSection: {
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceRaised,
  },
  filterSectionTitle: {
    fontSize: Typography.sizes.sm - 1,
    color: Colors.textFaint,
    marginBottom: 12,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  filterChips: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.sm },
  chipActive: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, backgroundColor: Colors.text, borderRadius: Radius.full },
  chipInactive: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surfaceRaised,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  chipTextActive: { color: Colors.background, fontWeight: Typography.weights.semibold, fontSize: Typography.sizes.sm },
  chipTextInactive: { color: Colors.textFaint, fontSize: Typography.sizes.sm },
});
