import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSaved } from "../../lib/SavedContext";
import { supabase } from "../../lib/supabase";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

type Event = {
  id: string;
  title: string;
  description: string;
  venue_name: string;
  location: string;
  music_genre: string;
  min_age: number;
  dresscode: boolean;
  featured: boolean;
};

type EventDate = {
  id: string;
  date: string;
  venue_name: string;
  location: string;
  status: string;
};

type TicketType = {
  id: string;
  name: string;
  price: number;
  total_quantity: number;
  sold_quantity: number;
  max_per_order: number;
  event_date_id: string;
};

type Media = {
  id: string;
  type: "image" | "video";
  url: string;
  position: number;
};

const formatDateFull = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleDateString("de-AT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const openMaps = (address: string, venueName: string) => {
  const query = encodeURIComponent(`${venueName} ${address}`);
  const url =
    Platform.OS === "ios"
      ? `maps://maps.apple.com/?q=${query}`
      : `https://maps.google.com/?q=${query}`;
  Linking.openURL(url);
};

const formatDateShort = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleDateString("de-AT", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getGenreColor = (genre: string) => {
  if (
    genre.toLowerCase().includes("house") ||
    genre.toLowerCase().includes("electronic")
  )
    return "#7c3aed";
  if (
    genre.toLowerCase().includes("hip hop") ||
    genre.toLowerCase().includes("rap")
  )
    return "#dc2626";
  if (
    genre.toLowerCase().includes("pop") ||
    genre.toLowerCase().includes("charts")
  )
    return "#db2877";
  return "#2563eb";
};

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { saved, toggleSave } = useSaved();
  const [event, setEvent] = useState<Event | null>(null);
  const [eventDates, setEventDates] = useState<EventDate[]>([]);
  const [selectedDate, setSelectedDate] = useState<EventDate | null>(null);
  const [ticketTypes, setTicketTypes] = useState<TicketType[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [media, setMedia] = useState<Media[]>([]);
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const mediaFlatListRef = useRef<FlatList>(null);

  // Promo code
  const [showPromoInput, setShowPromoInput] = useState(false);
  const [promoInput, setPromoInput] = useState("");
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [promoResult, setPromoResult] = useState<{
    type: "discount" | "access";
    discount_percent: number;
  } | null>(null);
  const [unlockedTicketTypes, setUnlockedTicketTypes] = useState<TicketType[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      // Fetch event
      const { data: eventData } = await supabase
        .from("events")
        .select("*")
        .eq("id", id)
        .single();

      // Fetch event dates (all statuses so ended dates are still shown)
      const { data: datesData } = await supabase
        .from("event_dates")
        .select("*")
        .eq("event_id", id)
        .order("date", { ascending: true });

      // Fetch media
      const { data: mediaData } = await supabase
        .from("event_media")
        .select("*")
        .eq("event_id", id)
        .order("position", { ascending: true });

      if (eventData) setEvent(eventData);
      if (datesData && datesData.length > 0) {
        setEventDates(datesData);
        // Auto-select first live date; fall back to first date if all ended
        const firstLive = datesData.find((d: EventDate) => d.status === "live");
        setSelectedDate(firstLive ?? datesData[0]);
      }
      if (mediaData) setMedia(mediaData);
      setLoading(false);
    };

    fetchData();
  }, [id]);

  useEffect(() => {
    if (!selectedDate) return;

    const fetchTickets = async () => {
      const { data } = await supabase
        .from("ticket_types")
        .select("*")
        .eq("event_date_id", selectedDate.id);

      if (data && data.length > 0) {
        setTicketTypes(data);
        setSelectedTicket(data[0].id);
      } else {
        // Fallback: fetch by event_id
        const { data: fallback } = await supabase
          .from("ticket_types")
          .select("*")
          .eq("event_id", id);
        if (fallback) {
          setTicketTypes(fallback);
          if (fallback.length > 0) setSelectedTicket(fallback[0].id);
        }
      }
    };

    fetchTickets();
  }, [selectedDate]);

  const applyPromoCode = async () => {
    const code = promoInput.trim();
    if (!code) return;
    setPromoLoading(true);
    setPromoError(null);

    const { data } = await supabase
      .from("promo_codes")
      .select("*")
      .ilike("code", code)
      .eq("event_id", id)
      .eq("active", true)
      .single();

    if (!data || data.used_count >= data.max_uses) {
      setPromoError("Invalid or expired promo code.");
      setPromoResult(null);
      setAppliedCode(null);
      setUnlockedTicketTypes([]);
    } else {
      setAppliedCode(data.code);
      setPromoResult({ type: data.type, discount_percent: data.discount_percent ?? 0 });
      setPromoError(null);

      if (data.type === "access" && selectedDate) {
        // Fetch hidden ticket types unlocked by this code
        const { data: hidden } = await supabase
          .from("ticket_types")
          .select("*")
          .eq("event_date_id", selectedDate.id)
          .eq("hidden", true);
        setUnlockedTicketTypes((hidden as TicketType[]) ?? []);
      }
    }
    setPromoLoading(false);
  };

  const clearPromoCode = () => {
    setPromoInput("");
    setAppliedCode(null);
    setPromoResult(null);
    setPromoError(null);
    setUnlockedTicketTypes([]);
    setShowPromoInput(false);
  };

  if (loading || !event) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>outeve</Text>
      </View>
    );
  }

  const discountMultiplier =
    promoResult?.type === "discount" && promoResult.discount_percent > 0
      ? 1 - promoResult.discount_percent / 100
      : 1;
  const allTicketTypes = [
    ...ticketTypes,
    ...unlockedTicketTypes.filter((u) => !ticketTypes.find((t) => t.id === u.id)),
  ];
  const selected = allTicketTypes.find((t) => t.id === selectedTicket);
  const isSoldOut = (t: TicketType) => t.sold_quantity >= t.total_quantity;
  const maxQty = selected
    ? Math.min(
        selected.max_per_order || 10,
        selected.total_quantity - selected.sold_quantity,
      )
    : 1;
  const genreColor = getGenreColor(event.music_genre);
  const isEventEnded =
    eventDates.length > 0 && eventDates.every((d) => d.status === "ended");

  return (
    <View style={styles.container}>
      {/* Media Carousel */}
      <View style={styles.mediaContainer}>
        {media.length > 0 ? (
          <>
            <FlatList
              ref={mediaFlatListRef}
              data={media}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.id}
              onMomentumScrollEnd={(e) => {
                const index = Math.round(
                  e.nativeEvent.contentOffset.x / SCREEN_WIDTH,
                );
                setActiveMediaIndex(index);
              }}
              renderItem={({ item }) => (
                <View style={{ width: SCREEN_WIDTH }}>
                  <Image
                    source={{ uri: item.url }}
                    style={styles.mediaImage}
                    resizeMode="cover"
                  />
                  <View style={styles.mediaOverlay} />
                </View>
              )}
            />
            {/* Media dots */}
            {media.length > 1 && (
              <View style={styles.mediaDots}>
                {media.map((_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.mediaDot,
                      i === activeMediaIndex && styles.mediaDotActive,
                    ]}
                  />
                ))}
              </View>
            )}
          </>
        ) : (
          <View
            style={[styles.mediaPlaceholder, { backgroundColor: genreColor }]}
          >
            <View style={styles.mediaOverlay} />
          </View>
        )}

        {/* Back + Heart buttons */}
        <View style={styles.mediaButtons}>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={22} color="#ffffff" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => toggleSave(event.id)}
          >
            <Ionicons
              name={saved.includes(event.id) ? "heart" : "heart-outline"}
              size={22}
              color="#ffffff"
            />
          </TouchableOpacity>
        </View>

        {/* Media count badge */}
        {media.length > 1 && (
          <View style={styles.mediaCount}>
            <Ionicons name="images-outline" size={12} color="#fff" />
            <Text style={styles.mediaCountText}>
              {activeMediaIndex + 1}/{media.length}
            </Text>
          </View>
        )}
      </View>

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Tags */}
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
          {event.featured && (
            <View style={styles.featuredTag}>
              <Ionicons name="star" size={10} color="#000" />
              <Text style={styles.featuredTagText}>Featured</Text>
            </View>
          )}
        </View>

        {/* Event Ended Banner */}
        {isEventEnded && (
          <View style={styles.endedBanner}>
            <Ionicons name="time-outline" size={16} color="#888" />
            <Text style={styles.endedBannerText}>This event has ended</Text>
          </View>
        )}

        {/* Title */}
        <Text style={styles.title}>{event.title}</Text>

        {/* Date Selection – mehrere Vorstellungen */}
        {eventDates.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {eventDates.length > 1 ? "Select Date" : "Date"}
            </Text>
            {eventDates.length === 1 ? (
              <View style={styles.infoBox}>
                <View style={styles.infoRow}>
                  <Ionicons name="calendar-outline" size={18} color="#666" />
                  <Text style={styles.infoText}>
                    {formatDateFull(eventDates[0].date)}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.infoRow}
                  onPress={() =>
                    openMaps(
                      selectedDate?.location || event.location,
                      selectedDate?.venue_name || event.venue_name,
                    )
                  }
                >
                  <Ionicons name="location-outline" size={18} color="#666" />
                  <Text style={[styles.infoText, styles.infoTextLink]}>
                    {selectedDate?.venue_name || event.venue_name} ·{" "}
                    {selectedDate?.location || event.location}
                  </Text>
                  <Ionicons name="open-outline" size={14} color="#555" />
                </TouchableOpacity>
              </View>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.dateRow}>
                  {eventDates.map((d) => {
                    const isEnded = d.status === "ended";
                    const isSelected = selectedDate?.id === d.id;
                    return (
                      <TouchableOpacity
                        key={d.id}
                        style={[
                          styles.dateCard,
                          isSelected && styles.dateCardSelected,
                          isEnded && styles.dateCardEnded,
                        ]}
                        onPress={() => setSelectedDate(d)}
                      >
                        <Text
                          style={[
                            styles.dateCardText,
                            isSelected && styles.dateCardTextSelected,
                            isEnded && styles.dateCardTextEnded,
                          ]}
                        >
                          {formatDateShort(d.date)}
                        </Text>
                        <Text
                          style={[
                            styles.dateCardVenue,
                            isSelected && styles.dateCardTextSelected,
                            isEnded && styles.dateCardTextEnded,
                          ]}
                        >
                          {d.venue_name}
                        </Text>
                        {isEnded && (
                          <Text style={styles.dateCardEndedLabel}>Ended</Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            )}
          </View>
        )}

        {/* Description */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>
          <Text style={styles.description}>{event.description}</Text>
        </View>

        {/* Tickets */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tickets</Text>
          <View style={styles.ticketList}>
            {allTicketTypes.length === 0 ? (
              <Text style={styles.noTickets}>No tickets available</Text>
            ) : (
              allTicketTypes.map((ticket) => {
                const soldOut = isSoldOut(ticket);
                const discountedPrice = ticket.price * discountMultiplier;
                const hasDiscount = discountMultiplier < 1;
                return (
                  <TouchableOpacity
                    key={ticket.id}
                    style={[
                      styles.ticketCard,
                      selectedTicket === ticket.id && styles.ticketCardSelected,
                      soldOut && styles.ticketCardSoldOut,
                    ]}
                    onPress={() => {
                      if (!soldOut) {
                        setSelectedTicket(ticket.id);
                        setQuantity(1);
                      }
                    }}
                    disabled={soldOut}
                  >
                    <View>
                      <Text style={[styles.ticketName, soldOut && styles.textMuted]}>
                        {ticket.name}
                      </Text>
                      <Text style={styles.ticketAvailable}>
                        {soldOut
                          ? "Sold out"
                          : `${ticket.total_quantity - ticket.sold_quantity} left`}
                      </Text>
                    </View>
                    {soldOut ? (
                      <Text style={[styles.ticketPrice, styles.textMuted]}>–</Text>
                    ) : hasDiscount ? (
                      <View style={styles.ticketPriceCol}>
                        <Text style={styles.ticketPriceOriginal}>
                          €{ticket.price.toFixed(2)}
                        </Text>
                        <Text style={styles.ticketPriceDiscounted}>
                          €{discountedPrice.toFixed(2)}
                        </Text>
                      </View>
                    ) : (
                      <Text style={styles.ticketPrice}>
                        €{ticket.price.toFixed(2)}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        </View>

        {/* Promo Code */}
        {!isEventEnded && (
          <View style={styles.promoSection}>
            {appliedCode ? (
              <View style={styles.promoApplied}>
                {promoResult?.type === "discount" ? (
                  <View style={styles.promoSuccessBadge}>
                    <Ionicons name="checkmark-circle" size={16} color="#22c55e" />
                    <Text style={styles.promoSuccessText}>
                      {promoResult.discount_percent}% discount applied!
                    </Text>
                  </View>
                ) : (
                  <View style={styles.promoSuccessBadge}>
                    <Ionicons name="checkmark-circle" size={16} color="#22c55e" />
                    <Text style={styles.promoSuccessText}>
                      Access code applied — exclusive tickets unlocked
                    </Text>
                  </View>
                )}
                <TouchableOpacity onPress={clearPromoCode}>
                  <Text style={styles.promoRemove}>Remove</Text>
                </TouchableOpacity>
              </View>
            ) : showPromoInput ? (
              <View style={styles.promoInputRow}>
                <TextInput
                  style={styles.promoInput}
                  placeholder="Enter promo code"
                  placeholderTextColor="#555"
                  value={promoInput}
                  onChangeText={(t) => {
                    setPromoInput(t);
                    setPromoError(null);
                  }}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={applyPromoCode}
                />
                <TouchableOpacity
                  style={[styles.promoApplyButton, promoLoading && { opacity: 0.5 }]}
                  onPress={applyPromoCode}
                  disabled={promoLoading}
                >
                  {promoLoading ? (
                    <ActivityIndicator size="small" color="#0a0a0a" />
                  ) : (
                    <Text style={styles.promoApplyText}>Apply</Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity onPress={() => setShowPromoInput(true)}>
                <Text style={styles.promoLink}>Have a promo code?</Text>
              </TouchableOpacity>
            )}
            {promoError && (
              <View style={styles.promoErrorRow}>
                <Ionicons name="close-circle" size={14} color="#ff4444" />
                <Text style={styles.promoErrorText}>{promoError}</Text>
              </View>
            )}
          </View>
        )}

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Buy Bar */}
      {selected && !isEventEnded && (
        <View style={styles.buyContainer}>
          <View style={styles.buyLeft}>
            <Text style={styles.buyLabel}>{selected.name}</Text>
            <View style={styles.qtyRow}>
              <TouchableOpacity
                style={[styles.qtyButton, quantity <= 1 && styles.qtyButtonDisabled]}
                onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
              >
                <Text style={styles.qtyButtonText}>−</Text>
              </TouchableOpacity>
              <Text style={styles.qtyCount}>{quantity}</Text>
              <TouchableOpacity
                style={[styles.qtyButton, quantity >= maxQty && styles.qtyButtonDisabled]}
                onPress={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                disabled={quantity >= maxQty}
              >
                <Text style={styles.qtyButtonText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
          <TouchableOpacity
            style={styles.buyButton}
            onPress={() =>
              router.push({
                pathname: "/checkout",
                params: {
                  ticketTypeId: selected.id,
                  eventId: event.id,
                  eventTitle: event.title,
                  ticketName: selected.name,
                  price: selected.price.toString(),
                  quantity: quantity.toString(),
                  promoCode: appliedCode ?? "",
                  discountPercent: (promoResult?.type === "discount"
                    ? promoResult.discount_percent
                    : 0
                  ).toString(),
                },
              } as any)
            }
          >
            <Text style={styles.buyButtonText}>
              Buy · €{(selected.price * discountMultiplier * quantity).toFixed(2)}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0a0a0a" },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#0a0a0a",
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#ffffff",
    letterSpacing: 2,
  },

  // Media
  mediaContainer: { height: 300, position: "relative" },
  mediaImage: { width: SCREEN_WIDTH, height: 300 },
  mediaPlaceholder: { width: SCREEN_WIDTH, height: 300 },
  mediaOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  mediaButtons: {
    position: "absolute",
    top: 56,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  mediaDots: {
    position: "absolute",
    bottom: 12,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },
  mediaDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.4)",
  },
  mediaDotActive: { backgroundColor: "#ffffff", width: 18 },
  mediaCount: {
    position: "absolute",
    bottom: 12,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  mediaCountText: { color: "#ffffff", fontSize: 11 },

  // Content
  scroll: { flex: 1, paddingHorizontal: 24 },
  tags: {
    flexDirection: "row",
    gap: 8,
    marginTop: 20,
    marginBottom: 12,
    flexWrap: "wrap",
  },
  tag: {
    backgroundColor: "#1f1f1f",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  tagText: { color: "#888", fontSize: 12 },
  featuredTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#ffffff",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  featuredTagText: { fontSize: 11, fontWeight: "700", color: "#000" },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#ffffff",
    marginBottom: 20,
  },

  // Sections
  section: { marginBottom: 24 },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#ffffff",
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  infoBox: {
    backgroundColor: "#111",
    borderRadius: 12,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: "#1f1f1f",
  },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  infoText: { color: "#888", fontSize: 14, flex: 1 },
  description: { fontSize: 15, color: "#666", lineHeight: 24 },
  noTickets: { color: "#555", fontSize: 14 },

  // Date Selection
  dateRow: { flexDirection: "row", gap: 10, paddingBottom: 4 },
  dateCard: {
    backgroundColor: "#111",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#2a2a2a",
    minWidth: 140,
  },
  dateCardSelected: { borderColor: "#ffffff", backgroundColor: "#1a1a1a" },
  dateCardText: {
    color: "#888",
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 4,
  },
  dateCardVenue: { color: "#555", fontSize: 11 },
  dateCardTextSelected: { color: "#ffffff" },

  // Tickets
  ticketList: { gap: 10 },
  ticketCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#111",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#2a2a2a",
  },
  ticketCardSelected: { borderColor: "#ffffff", backgroundColor: "#1a1a1a" },
  ticketCardSoldOut: { opacity: 0.4 },
  ticketName: {
    fontSize: 15,
    fontWeight: "600",
    color: "#ffffff",
    marginBottom: 4,
  },
  ticketAvailable: { fontSize: 12, color: "#555" },
  ticketPrice: { fontSize: 18, fontWeight: "bold", color: "#ffffff" },
  textMuted: { color: "#555" },

  // Buy Button
  buyContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#111",
    borderTopWidth: 1,
    borderTopColor: "#1f1f1f",
    padding: 24,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  buyLeft: { flex: 1, marginRight: 12 },
  buyLabel: { fontSize: 13, color: "#888", marginBottom: 8 },
  qtyRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  qtyButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#2a2a2a",
    alignItems: "center",
    justifyContent: "center",
  },
  qtyButtonDisabled: { opacity: 0.3 },
  qtyButtonText: { color: "#ffffff", fontSize: 18, lineHeight: 22 },
  qtyCount: { fontSize: 18, fontWeight: "600", color: "#ffffff", minWidth: 20, textAlign: "center" },
  buyButton: {
    backgroundColor: "#ffffff",
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 50,
  },
  buyButtonText: { color: "#0a0a0a", fontWeight: "600", fontSize: 15 },
  infoTextLink: { textDecorationLine: "underline", color: "#888" },

  // Ticket price with discount
  ticketPriceCol: { alignItems: "flex-end", gap: 2 },
  ticketPriceOriginal: {
    fontSize: 13,
    color: "#555",
    textDecorationLine: "line-through",
  },
  ticketPriceDiscounted: { fontSize: 18, fontWeight: "bold", color: "#22c55e" },

  // Promo code
  promoSection: { marginBottom: 16 },
  promoLink: { fontSize: 13, color: "#555", textDecorationLine: "underline" },
  promoInputRow: { flexDirection: "row", gap: 8 },
  promoInput: {
    flex: 1,
    backgroundColor: "#111",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#2a2a2a",
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: "#ffffff",
    fontSize: 14,
    letterSpacing: 1,
  },
  promoApplyButton: {
    backgroundColor: "#ffffff",
    borderRadius: 10,
    paddingHorizontal: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  promoApplyText: { color: "#0a0a0a", fontWeight: "700", fontSize: 14 },
  promoApplied: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  promoSuccessBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(34,197,94,0.12)",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    flex: 1,
    marginRight: 10,
  },
  promoSuccessText: { fontSize: 13, color: "#22c55e", fontWeight: "600", flexShrink: 1 },
  promoRemove: { fontSize: 12, color: "#555", textDecorationLine: "underline" },
  promoErrorRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 },
  promoErrorText: { fontSize: 13, color: "#ff4444" },

  // Ended state
  endedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#1a1a1a",
    borderWidth: 1,
    borderColor: "#2a2a2a",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
  },
  endedBannerText: { color: "#888", fontSize: 14, fontWeight: "500" },
  dateCardEnded: { opacity: 0.45 },
  dateCardTextEnded: { color: "#555" },
  dateCardEndedLabel: {
    fontSize: 10,
    color: "#555",
    marginTop: 4,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
});
