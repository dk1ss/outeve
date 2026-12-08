import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../lib/supabase";
import { showAlert } from "../lib/utils";

export default function CheckoutScreen() {
  const router = useRouter();
  const { ticketTypeId, eventId, eventTitle, ticketName, price, quantity, promoCode, discountPercent } =
    useLocalSearchParams();
  const qty = parseInt((quantity as string) || "1", 10);
  const unitPrice = parseFloat(price as string);
  const discount = parseFloat((discountPercent as string) || "0");
  const effectiveUnitPrice = unitPrice * (1 - discount / 100);
  const totalPrice = effectiveUnitPrice * qty;
  const [loading, setLoading] = useState(false);
  const [waitingForPayment, setWaitingForPayment] = useState(false);
  const hasNavigated = useRef(false);

  const checkOrderStatus = async (orderId: string) => {
    const { data } = await supabase
      .from("orders")
      .select("status")
      .eq("id", orderId)
      .single();

    setWaitingForPayment(false);

    if (data?.status === "paid") {
      if (hasNavigated.current) return;
      hasNavigated.current = true;
      router.replace(`/success?order_id=${orderId}` as any);
    } else {
      showAlert("Payment not completed", "Your payment was not confirmed. Please try again.");
    }
  };

  const handleCheckout = async () => {
    setLoading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        showAlert("Error", "Please log in first.");
        setLoading(false);
        return;
      }

      // Order in DB erstellen
      const { data: order, error: orderError } = await supabase
        .from("orders")
        .insert({
          user_id: user.id,
          event_id: eventId,
          ticket_type_id: ticketTypeId,
          status: "pending",
          total_amount: totalPrice,
          quantity: qty,
          promo_code: promoCode || null,
        })
        .select()
        .single();

      if (orderError || !order) {
        showAlert("Error", "Could not create order.");
        setLoading(false);
        return;
      }

      // Stripe Checkout Session erstellen
      // Hole den Session Token

      const {
        data: { session },
      } = await supabase.auth.getSession();

      const { data, error } = await supabase.functions.invoke(
        "create-checkout-session",
        {
          headers: {
            Authorization: `Bearer ${session?.access_token}`,
          },
          body: {
            ticketTypeId,
            eventId,
            eventTitle,
            ticketName,
            price: unitPrice,
            quantity: qty,
            userId: user.id,
            orderId: order.id,
            discountPercent: discount,
          },
        },
      );

      if (error || !data?.url) {
        showAlert("Error", "Could not create checkout session.");
        setLoading(false);
        return;
      }

      setLoading(false);
      setWaitingForPayment(true);

      if (Platform.OS === "web") {
        // On web, openBrowserAsync doesn't block — use Linking and let the
        // success_url redirect handle navigation naturally.
        Linking.openURL(data.url);
      } else {
        // On native, openBrowserAsync blocks until the sheet is dismissed,
        // but that happens whether or not payment was completed.
        // Poll Supabase for order status after the browser closes.
        await WebBrowser.openBrowserAsync(data.url, {
          presentationStyle: WebBrowser.WebBrowserPresentationStyle.FORM_SHEET,
          toolbarColor: "#0a0a0a",
          controlsColor: "#ffffff",
        });
        await checkOrderStatus(order.id);
      }
    } catch (e: any) {
      showAlert("Error", e.message || "Something went wrong.");
      setLoading(false);
    }
  };

  if (waitingForPayment) {
    return (
      <View style={styles.waitingContainer}>
        <ActivityIndicator size="large" color="#ffffff" />
        <Text style={styles.waitingTitle}>Payment processing...</Text>
        <Text style={styles.waitingSubtitle}>
          Close the browser after paying
        </Text>
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => setWaitingForPayment(false)}
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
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
        <Text style={styles.title}>Checkout</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Order Summary */}
      <View style={styles.content}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Event</Text>
          <Text style={styles.summaryValue}>{eventTitle}</Text>

          <View style={styles.divider} />

          <Text style={styles.summaryLabel}>Ticket</Text>
          <Text style={styles.summaryValue}>
            {qty > 1 ? `${qty}x ` : ""}{ticketName}
          </Text>

          <View style={styles.divider} />

          {discount > 0 && (
            <>
              <View style={styles.divider} />
              <View style={styles.promoRow}>
                <Text style={styles.summaryLabel}>Promo code</Text>
                <Text style={styles.promoValue}>{promoCode}</Text>
              </View>
              <View style={styles.discountRow}>
                <Text style={styles.discountLabel}>Discount ({discount}%)</Text>
                <Text style={styles.discountValue}>
                  −€{(unitPrice * qty - totalPrice).toFixed(2)}
                </Text>
              </View>
            </>
          )}

          <View style={styles.divider} />

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <View style={styles.totalPriceCol}>
              {discount > 0 && (
                <Text style={styles.totalPriceOriginal}>
                  €{(unitPrice * qty).toFixed(2)}
                </Text>
              )}
              <Text style={styles.totalPrice}>€{totalPrice.toFixed(2)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.infoBox}>
          <Ionicons name="shield-checkmark-outline" size={16} color="#555" />
          <Text style={styles.infoText}>
            Secure payment via Stripe. You will be redirected to complete your
            purchase.
          </Text>
        </View>

        <View style={styles.infoBox}>
          <Ionicons name="ticket-outline" size={16} color="#555" />
          <Text style={styles.infoText}>
            Your ticket will appear in "My Tickets" after payment.
          </Text>
        </View>
      </View>

      {/* Pay Button */}
      <View style={styles.bottom}>
        <TouchableOpacity
          style={[styles.payButton, loading && { opacity: 0.6 }]}
          onPress={handleCheckout}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#0a0a0a" />
          ) : (
            <View style={styles.payButtonContent}>
              <Ionicons name="card-outline" size={20} color="#0a0a0a" />
              <Text style={styles.payButtonText}>
                Pay €{totalPrice.toFixed(2)}{discount > 0 ? ` (${discount}% off)` : ""}
              </Text>
            </View>
          )}
        </TouchableOpacity>
        <Text style={styles.stripeNote}>Powered by Stripe</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0a0a0a" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 64,
    paddingBottom: 24,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#1a1a1a",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#2a2a2a",
  },
  title: { fontSize: 18, fontWeight: "bold", color: "#ffffff" },
  content: { flex: 1, paddingHorizontal: 24 },
  summaryCard: {
    backgroundColor: "#111",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#1f1f1f",
    marginBottom: 16,
  },
  summaryLabel: {
    fontSize: 12,
    color: "#555",
    marginBottom: 4,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  summaryValue: { fontSize: 16, fontWeight: "600", color: "#ffffff" },
  divider: { height: 1, backgroundColor: "#1f1f1f", marginVertical: 16 },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  totalLabel: { fontSize: 16, fontWeight: "600", color: "#ffffff" },
  totalPrice: { fontSize: 24, fontWeight: "bold", color: "#ffffff" },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: "#111",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#1f1f1f",
    marginBottom: 10,
  },
  infoText: { color: "#555", fontSize: 13, lineHeight: 20, flex: 1 },
  bottom: { padding: 24, gap: 12 },
  payButton: {
    backgroundColor: "#ffffff",
    paddingVertical: 16,
    borderRadius: 50,
    alignItems: "center",
  },
  payButtonContent: { flexDirection: "row", alignItems: "center", gap: 8 },
  payButtonText: { color: "#0a0a0a", fontSize: 16, fontWeight: "700" },
  stripeNote: { color: "#333", fontSize: 12, textAlign: "center" },
  promoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  promoValue: { fontSize: 14, fontWeight: "600", color: "#22c55e" },
  discountRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  discountLabel: { fontSize: 13, color: "#555" },
  discountValue: { fontSize: 14, fontWeight: "600", color: "#22c55e" },
  totalPriceCol: { alignItems: "flex-end", gap: 2 },
  totalPriceOriginal: { fontSize: 14, color: "#555", textDecorationLine: "line-through" },
  waitingContainer: {
    flex: 1,
    backgroundColor: "#0a0a0a",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    gap: 16,
  },
  waitingTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#ffffff",
    textAlign: "center",
    marginTop: 8,
  },
  waitingSubtitle: {
    fontSize: 14,
    color: "#555",
    textAlign: "center",
    lineHeight: 22,
  },
  cancelButton: {
    position: "absolute",
    bottom: 48,
    backgroundColor: "#111",
    paddingVertical: 14,
    paddingHorizontal: 40,
    borderRadius: 50,
    borderWidth: 1,
    borderColor: "#2a2a2a",
  },
  cancelText: { color: "#888", fontSize: 15 },
});
