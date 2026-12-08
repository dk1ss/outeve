import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import EventCard from "../../components/EventCard";
import { useSaved } from "../../lib/SavedContext";
import { supabase } from "../../lib/supabase";
import { Colors, Radius, Spacing, Typography } from "../../lib/theme";
import { formatOrderDate, getGenreColor } from "../../lib/utils";

type SavedEvent = {
  id: string;
  title: string;
  date: string;
  venue_name: string;
  music_genre: string;
  min_age: number;
  status: string;
};

type Ticket = {
  id: string;
  order_id: string;
  created_at: string;
  qr_code_token: string;
  used: boolean;
  event_id: string;
  orders: {
    status: string;
    total_amount: number;
  } | null;
  events: {
    title: string;
    venue_name: string;
    music_genre: string;
    date: string;
  } | null;
  ticket_types: {
    name: string;
    price: number;
  } | null;
};

type OrderGroup = {
  order_id: string;
  event_id: string;
  eventTitle: string;
  venueTitle: string;
  musicGenre: string;
  ticketName: string;
  purchaseDate: string;
  eventDate: string;
  tickets: Ticket[];
  allUsed: boolean;
};

function groupTicketsByOrder(tickets: Ticket[]): OrderGroup[] {
  const map = new Map<string, OrderGroup>();
  for (const ticket of tickets) {
    const key = ticket.order_id;
    if (!map.has(key)) {
      map.set(key, {
        order_id: key,
        event_id: ticket.event_id,
        eventTitle: ticket.events?.title ?? "Event",
        venueTitle: ticket.events?.venue_name ?? "",
        musicGenre: ticket.events?.music_genre ?? "",
        ticketName: ticket.ticket_types?.name ?? "Ticket",
        purchaseDate: ticket.created_at,
        eventDate: ticket.events?.date ?? "",
        tickets: [],
        allUsed: true,
      });
    }
    const group = map.get(key)!;
    group.tickets.push(ticket);
    if (!ticket.used) group.allUsed = false;
  }
  return Array.from(map.values());
}

export default function SavedScreen() {
  const router = useRouter();
  const { saved, fetchSaved } = useSaved();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const [activeTab, setActiveTab] = useState<"events" | "tickets">(
    tab === "tickets" ? "tickets" : "events",
  );

  useEffect(() => {
    if (tab === "tickets") setActiveTab("tickets");
  }, [tab]);

  const [savedEvents, setSavedEvents] = useState<SavedEvent[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [ticketsLoading, setTicketsLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [expandedOrders, setExpandedOrders] = useState<Set<string>>(new Set());

  const fetchSavedEvents = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase
      .from("saved_events")
      .select("event_id, events(*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (data) setSavedEvents(data.map((s: any) => s.events).filter(Boolean));
    setLoading(false);
  };

  const fetchTickets = async () => {
    setTicketsLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setTicketsLoading(false);
      return;
    }
    const { data } = await supabase
      .from("tickets")
      .select(
        "*, orders!inner(status, total_amount), events(title, venue_name, music_genre, date), ticket_types(name, price)",
      )
      .eq("user_id", user.id)
      .eq("orders.status", "paid")
      .order("created_at", { ascending: false });
    if (data) setTickets(data as Ticket[]);
    setTicketsLoading(false);
  };

  useFocusEffect(
    useCallback(() => {
      fetchSavedEvents();
      fetchSaved();
      fetchTickets();
    }, []),
  );

  const toggleExpand = (orderId: string) => {
    setExpandedOrders((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) next.delete(orderId);
      else next.add(orderId);
      return next;
    });
  };

  const visibleEvents = savedEvents.filter((e) => saved.includes(e.id));
  const orderGroups = groupTicketsByOrder(tickets);
  const now = new Date();
  const upcomingGroups = orderGroups.filter((g) => g.eventDate && new Date(g.eventDate) > now);
  const pastGroups = orderGroups.filter((g) => !g.eventDate || new Date(g.eventDate) <= now);

  const renderOrderCard = (group: OrderGroup, isPast: boolean) => {
    const isExpanded = expandedOrders.has(group.order_id);
    const genreColor = getGenreColor(group.musicGenre);
    return (
      <View key={group.order_id} style={[styles.orderCard, isPast && styles.orderCardPast]}>
        <TouchableOpacity activeOpacity={0.85} onPress={() => toggleExpand(group.order_id)}>
          <View style={[styles.orderBand, { backgroundColor: genreColor }]}>
            <View style={styles.orderBandOverlay} />
            <TouchableOpacity
              style={styles.orderBandEventTap}
              onPress={() => router.push(`/event/${group.event_id}` as any)}
            >
              <Text style={styles.orderBandVenue} numberOfLines={1}>
                {group.venueTitle}
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>

        <TouchableOpacity activeOpacity={0.9} onPress={() => toggleExpand(group.order_id)}>
          <View style={styles.orderBody}>
            <View style={styles.orderBodyLeft}>
              <Text style={styles.orderEventTitle} numberOfLines={1}>
                {group.eventTitle}
              </Text>
              <View style={styles.orderMetaRow}>
                <Ionicons name="location-outline" size={13} color="#555" />
                <Text style={styles.orderMetaText}>{group.venueTitle}</Text>
              </View>
              <View style={styles.orderMetaRow}>
                <Ionicons name="calendar-outline" size={13} color="#555" />
                <Text style={styles.orderMetaText}>
                  {formatOrderDate(group.purchaseDate)}
                </Text>
              </View>
            </View>

            <View style={styles.orderBodyRight}>
              <View style={styles.qtyBadge}>
                <Text style={styles.qtyBadgeText}>
                  {group.tickets.length}{" "}
                  {group.tickets.length === 1 ? "ticket" : "tickets"}
                </Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  group.allUsed ? styles.statusUsed : styles.statusValid,
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    group.allUsed ? styles.statusTextUsed : styles.statusTextValid,
                  ]}
                >
                  {group.allUsed ? "Used" : "Valid"}
                </Text>
              </View>
              <Ionicons
                name={isExpanded ? "chevron-up" : "chevron-down"}
                size={18}
                color="#555"
                style={{ marginTop: 8 }}
              />
            </View>
          </View>
        </TouchableOpacity>

        {isExpanded && (
          <View style={styles.ticketRows}>
            <View style={styles.ticketRowsDivider} />
            {group.tickets.map((ticket, index) => (
              <View key={ticket.id} style={styles.ticketRow}>
                <View style={styles.ticketRowLeft}>
                  <Text style={styles.ticketRowLabel}>Ticket {index + 1}</Text>
                  <Text style={styles.ticketRowType}>
                    {ticket.ticket_types?.name ?? group.ticketName}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[styles.qrButton, isPast && styles.qrButtonPast]}
                  onPress={() => !isPast && setSelectedTicket(ticket)}
                  disabled={isPast}
                >
                  <Ionicons
                    name="qr-code-outline"
                    size={16}
                    color={isPast ? Colors.textFaint : Colors.text}
                  />
                  <Text style={[styles.qrButtonText, isPast && styles.qrButtonTextPast]}>
                    Show QR
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Saved</Text>
      </View>

      <View style={styles.tabRow}>
        <TouchableOpacity
          style={activeTab === "events" ? styles.tabActive : styles.tabInactive}
          onPress={() => setActiveTab("events")}
        >
          <Text
            style={
              activeTab === "events"
                ? styles.tabTextActive
                : styles.tabTextInactive
            }
          >
            Events
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={
            activeTab === "tickets" ? styles.tabActive : styles.tabInactive
          }
          onPress={() => setActiveTab("tickets")}
        >
          <Text
            style={
              activeTab === "tickets"
                ? styles.tabTextActive
                : styles.tabTextInactive
            }
          >
            My Tickets
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === "events" ? (
        visibleEvents.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="heart-outline" size={48} color="#333" />
            <Text style={styles.emptyTitle}>Nothing saved yet</Text>
            <Text style={styles.emptySubtitle}>
              Tap the heart on any event to save it
            </Text>
          </View>
        ) : (
          <ScrollView
            style={styles.scroll}
            showsVerticalScrollIndicator={false}
          >
            {visibleEvents.map((event) => (
              <View key={event.id} style={styles.eventCardWrapper}>
                <EventCard event={event} />
                {event.status === "ended" && (
                  <View style={styles.endedOverlay} pointerEvents="none">
                    <View style={styles.endedBadge}>
                      <Text style={styles.endedBadgeText}>Event Ended</Text>
                    </View>
                  </View>
                )}
              </View>
            ))}
            <View style={{ height: 32 }} />
          </ScrollView>
        )
      ) : ticketsLoading ? (
        <View style={styles.empty}>
          <Text style={styles.emptySubtitle}>Loading tickets...</Text>
        </View>
      ) : orderGroups.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="ticket-outline" size={48} color="#333" />
          <Text style={styles.emptyTitle}>No tickets yet</Text>
          <Text style={styles.emptySubtitle}>
            Your purchased tickets will appear here
          </Text>
        </View>
      ) : (
        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* UPCOMING section */}
          <Text style={styles.sectionLabel}>UPCOMING</Text>
          {upcomingGroups.length === 0 ? (
            <View style={styles.sectionEmpty}>
              <Text style={styles.sectionEmptyText}>No upcoming tickets</Text>
            </View>
          ) : (
            upcomingGroups.map((group) => renderOrderCard(group, false))
          )}

          {/* PAST section */}
          {pastGroups.length > 0 && (
            <>
              <View style={styles.sectionDivider} />
              <Text style={styles.sectionLabel}>PAST</Text>
              {pastGroups.map((group) => renderOrderCard(group, true))}
            </>
          )}

          <View style={{ height: 32 }} />
        </ScrollView>
      )}

      {/* QR Code Modal */}
      <Modal
        visible={selectedTicket !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedTicket(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <TouchableOpacity
              style={styles.modalClose}
              onPress={() => setSelectedTicket(null)}
            >
              <Ionicons name="close" size={22} color="#333" />
            </TouchableOpacity>

            <View style={styles.validBadge}>
              <View style={styles.validDot} />
              <Text style={styles.validText}>
                {selectedTicket?.used ? "Used" : "Valid"}
              </Text>
            </View>

            {selectedTicket && (
              <QRCode
                value={selectedTicket.qr_code_token}
                size={250}
                backgroundColor="#ffffff"
                color="#000000"
              />
            )}

            <Text style={styles.scanHint}>Show this code at the entrance</Text>

            <View style={styles.modalDivider} />

            <Text style={styles.modalEventTitle} numberOfLines={1}>
              {selectedTicket?.events?.title ?? "Event"}
            </Text>
            <Text style={styles.modalTicketType}>
              {selectedTicket?.ticket_types?.name ?? "Ticket"}
            </Text>
            <Text style={styles.modalVenue}>
              {selectedTicket?.events?.venue_name ?? ""}
            </Text>
            <Text style={styles.modalDate}>
              {selectedTicket ? formatOrderDate(selectedTicket.created_at) : ""}
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: Spacing.lg, paddingTop: 64, paddingBottom: Spacing.md },
  title: { fontSize: Typography.sizes.xxl, fontWeight: Typography.weights.bold, color: Colors.text },
  tabRow: { flexDirection: "row", paddingHorizontal: Spacing.lg, gap: Spacing.sm, marginBottom: Spacing.lg },
  tabActive: { paddingHorizontal: 20, paddingVertical: Spacing.sm, backgroundColor: Colors.text, borderRadius: Radius.full },
  tabTextActive: { color: Colors.background, fontWeight: Typography.weights.semibold, fontSize: Typography.sizes.sm + 1 },
  tabInactive: {
    paddingHorizontal: 20,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surfaceRaised,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  tabTextInactive: { color: Colors.textFaint, fontSize: Typography.sizes.sm + 1 },
  scroll: { flex: 1, paddingHorizontal: Spacing.lg },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: Spacing.sm },
  emptyTitle: { fontSize: Typography.sizes.lg + 1, fontWeight: Typography.weights.semibold, color: Colors.text, marginTop: Spacing.sm },
  emptySubtitle: { fontSize: Typography.sizes.sm + 1, color: Colors.textFaint },

  // Order group cards
  orderCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: "hidden",
  },
  orderBand: { height: 72, justifyContent: "flex-end", padding: 12 },
  orderBandOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.35)" },
  orderBandEventTap: { alignSelf: "flex-start" },
  orderBandVenue: { color: "rgba(255,255,255,0.6)", fontSize: Typography.sizes.sm, fontWeight: Typography.weights.medium },
  orderBody: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", padding: Spacing.md },
  orderBodyLeft: { flex: 1, marginRight: 12, gap: 5 },
  orderBodyRight: { alignItems: "flex-end", gap: 6 },
  orderEventTitle: { fontSize: Typography.sizes.md + 1, fontWeight: Typography.weights.bold, color: Colors.text, marginBottom: 2 },
  orderMetaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  orderMetaText: { fontSize: Typography.sizes.sm, color: Colors.textFaint },
  qtyBadge: {
    backgroundColor: Colors.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  qtyBadgeText: { fontSize: Typography.sizes.sm - 1, color: Colors.textMuted, fontWeight: Typography.weights.medium },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full },
  statusValid: { backgroundColor: Colors.successBg },
  statusUsed: { backgroundColor: "rgba(100,100,100,0.15)" },
  statusText: { fontSize: Typography.sizes.sm - 1, fontWeight: Typography.weights.semibold },
  statusTextValid: { color: Colors.success },
  statusTextUsed: { color: Colors.textFaint },

  // Expanded ticket rows
  ticketRows: { paddingBottom: Spacing.sm },
  ticketRowsDivider: { height: 1, backgroundColor: Colors.surfaceRaised, marginBottom: 4 },
  ticketRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  ticketRowLeft: { gap: 2 },
  ticketRowLabel: { fontSize: Typography.sizes.sm + 1, fontWeight: Typography.weights.semibold, color: Colors.text },
  ticketRowType: { fontSize: Typography.sizes.sm - 1, color: Colors.textFaint },
  qrButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.borderStrong,
    paddingHorizontal: 14,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: "#3a3a3a",
  },
  qrButtonText: { fontSize: Typography.sizes.sm, color: Colors.text },

  // QR Modal
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.85)", alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
  modalCard: { backgroundColor: "#ffffff", borderRadius: 24, padding: 28, alignItems: "center", width: "100%" },
  modalClose: { position: "absolute", top: 16, right: 16, padding: 4 },
  validBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(34,197,94,0.12)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.full,
    marginBottom: 20,
  },
  validDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: Colors.success },
  validText: { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold, color: "#16a34a" },
  scanHint: { fontSize: Typography.sizes.sm, color: "#888", marginTop: 16, marginBottom: 16 },
  modalDivider: { width: "100%", height: 1, backgroundColor: "#f0f0f0", marginBottom: 16 },
  modalEventTitle: { fontSize: Typography.sizes.md + 1, fontWeight: Typography.weights.bold, color: "#111", textAlign: "center", marginBottom: 4 },
  modalTicketType: { fontSize: Typography.sizes.sm + 1, color: "#555", textAlign: "center", marginBottom: 4 },
  modalVenue: { fontSize: Typography.sizes.sm, color: "#888", textAlign: "center", marginBottom: 2 },
  modalDate: { fontSize: Typography.sizes.xs + 1, color: "#aaa", textAlign: "center" },

  // Section headers
  sectionLabel: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textFaint,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginBottom: Spacing.sm + 2,
    marginTop: 2,
  },
  sectionDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.md + 4,
  },
  sectionEmpty: {
    paddingVertical: Spacing.md,
    marginBottom: Spacing.sm,
  },
  sectionEmptyText: { fontSize: Typography.sizes.sm + 1, color: Colors.textFaint },

  // Past ticket card
  orderCardPast: { opacity: 0.6 },
  qrButtonPast: { borderColor: Colors.border },
  qrButtonTextPast: { color: Colors.textFaint },

  // Ended event overlay
  eventCardWrapper: { position: "relative" },
  endedOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(10,10,10,0.55)",
    borderRadius: Radius.lg,
    alignItems: "flex-end",
    justifyContent: "flex-start",
    padding: Spacing.sm + 2,
  },
  endedBadge: {
    backgroundColor: Colors.inactive,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  endedBadgeText: {
    color: Colors.textMuted,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
  },
});
