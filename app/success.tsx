import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../lib/supabase";

function generateToken(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let token = "";
  for (let i = 0; i < 32; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}

export default function SuccessScreen() {
  const router = useRouter();
  const { order_id } = useLocalSearchParams<{ order_id: string }>();

  const [eventTitle, setEventTitle] = useState("");
  const [ticketName, setTicketName] = useState("");
  const [status, setStatus] = useState<"loading" | "done" | "error">("loading");

  const scaleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const hasProcessed = useRef(false);

  useEffect(() => {
    if (!order_id) {
      setStatus("error");
      return;
    }
    processOrder();
  }, [order_id]);

  const processOrder = async () => {
    if (hasProcessed.current) return;
    hasProcessed.current = true;
    // 1. Fetch the order with event + ticket_type info
    const { data: order, error: fetchError } = await supabase
      .from("orders")
      .select(
        "id, status, user_id, event_id, ticket_type_id, quantity, events(title), ticket_types(name)",
      )
      .eq("id", order_id)
      .single();

    if (fetchError || !order) {
      console.error("Order fetch failed:", fetchError?.message);
      setStatus("error");
      return;
    }

    setEventTitle((order.events as any)?.title ?? "");
    setTicketName((order.ticket_types as any)?.name ?? "");

    // 2. Mark order as paid (idempotent — skip if already paid)
    if (order.status !== "paid") {
      const { error: updateError } = await supabase
        .from("orders")
        .update({ status: "paid" })
        .eq("id", order_id);

      if (updateError) {
        console.error("Order update failed:", updateError.message);
        setStatus("error");
        return;
      }

      // 3. Create one ticket per quantity purchased
      const qty = (order as any).quantity ?? 1;
      const ticketRows = Array.from({ length: qty }, () => ({
        order_id: order.id,
        user_id: order.user_id,
        event_id: order.event_id,
        ticket_type_id: order.ticket_type_id,
        qr_code_token: generateToken(),
        used: false,
      }));

      const { error: ticketError } = await supabase
        .from("tickets")
        .insert(ticketRows);

      if (ticketError) {
        console.error("Ticket insert failed:", ticketError.message);
      }
    }

    setStatus("done");
    animateIn();
  };

  const animateIn = () => {
    Animated.sequence([
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 80,
        friction: 6,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  };

  if (status === "loading") {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Confirming your ticket...</Text>
      </View>
    );
  }

  if (status === "error") {
    return (
      <View style={styles.container}>
        <Ionicons name="alert-circle-outline" size={64} color="#ff4444" />
        <Text style={styles.errorTitle}>Something went wrong</Text>
        <Text style={styles.errorSubtitle}>
          Your payment may have been processed. Check My Tickets or contact
          support.
        </Text>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => router.replace("/(tabs)/saved?tab=tickets" as any)}
        >
          <Text style={styles.primaryButtonText}>View My Tickets</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Checkmark */}
      <Animated.View
        style={[styles.checkCircle, { transform: [{ scale: scaleAnim }] }]}
      >
        <Ionicons name="checkmark" size={52} color="#0a0a0a" />
      </Animated.View>

      {/* Text content */}
      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        <Text style={styles.title}>You're going!</Text>
        <Text style={styles.subtitle}>Payment confirmed</Text>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Event</Text>
          <Text style={styles.cardValue}>{eventTitle}</Text>

          <View style={styles.divider} />

          <Text style={styles.cardLabel}>Ticket</Text>
          <Text style={styles.cardValue}>{ticketName}</Text>
        </View>

        <Text style={styles.hint}>
          Your ticket is now available in My Tickets
        </Text>
      </Animated.View>

      {/* Buttons */}
      <Animated.View style={[styles.buttons, { opacity: fadeAnim }]}>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => router.replace("/(tabs)/saved?tab=tickets" as any)}
        >
          <Ionicons name="ticket-outline" size={18} color="#0a0a0a" />
          <Text style={styles.primaryButtonText}>View My Tickets</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => router.replace("/(tabs)" as any)}
        >
          <Text style={styles.secondaryButtonText}>Back to Home</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0a0a0a",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingBottom: 48,
  },
  loadingText: {
    color: "#555",
    fontSize: 16,
  },
  checkCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 32,
  },
  content: {
    alignItems: "center",
    width: "100%",
  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#ffffff",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: "#555",
    marginBottom: 32,
    letterSpacing: 1,
  },
  card: {
    backgroundColor: "#111",
    borderRadius: 16,
    padding: 20,
    width: "100%",
    borderWidth: 1,
    borderColor: "#1f1f1f",
    marginBottom: 20,
  },
  cardLabel: {
    fontSize: 11,
    color: "#444",
    textTransform: "uppercase",
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  cardValue: {
    fontSize: 17,
    fontWeight: "600",
    color: "#ffffff",
  },
  divider: {
    height: 1,
    backgroundColor: "#1f1f1f",
    marginVertical: 16,
  },
  hint: {
    fontSize: 13,
    color: "#444",
    textAlign: "center",
  },
  buttons: {
    width: "100%",
    gap: 12,
    marginTop: 40,
  },
  primaryButton: {
    backgroundColor: "#ffffff",
    paddingVertical: 16,
    borderRadius: 50,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  primaryButtonText: {
    color: "#0a0a0a",
    fontSize: 16,
    fontWeight: "600",
  },
  secondaryButton: {
    backgroundColor: "#111",
    paddingVertical: 16,
    borderRadius: 50,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#1f1f1f",
  },
  secondaryButtonText: {
    color: "#888",
    fontSize: 16,
  },
  errorTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#ffffff",
    marginTop: 16,
    marginBottom: 8,
  },
  errorSubtitle: {
    fontSize: 14,
    color: "#555",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 32,
  },
});
