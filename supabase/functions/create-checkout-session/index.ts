// Supabase Edge Function: creates a Stripe Checkout session for a ticket order.
// Required secrets: STRIPE_SECRET_KEY, APP_URL (where Stripe redirects after payment).
import Stripe from "https://esm.sh/stripe@14.21.0";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", {
  apiVersion: "2024-06-20",
  httpClient: Stripe.createFetchHttpClient(),
});

const APP_URL = Deno.env.get("APP_URL") ?? "outeve://";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const {
      price,
      quantity = 1,
      eventTitle,
      ticketName,
      orderId,
      discountPercent = 0,
    } = await req.json();

    // Stripe expects amounts in cents; the discount is applied per unit.
    const unitAmount = Math.round(price * (1 - discountPercent / 100) * 100);

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "eur",
            product_data: { name: `${ticketName} – ${eventTitle}` },
            unit_amount: unitAmount,
          },
          quantity,
        },
      ],
      mode: "payment",
      success_url: `${APP_URL}success?order_id=${orderId}`,
      cancel_url: `${APP_URL}checkout`,
      metadata: { orderId },
    });

    return new Response(
      JSON.stringify({ url: session.url, sessionId: session.id }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
