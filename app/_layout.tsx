import { Stack, usePathname, useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import * as WebBrowser from "expo-web-browser";
import { Linking, Platform } from "react-native";
import { SavedProvider } from "../lib/SavedContext";
import { supabase } from "../lib/supabase";

export default function RootLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event) => {
      if (event === "SIGNED_OUT") {
        if (Platform.OS === "web") {
          window.location.href = "/";
        } else {
          try {
            router.dismissAll();
          } catch (e) {}
          router.replace("/");
        }
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const handleDeepLink = (url: string) => {
      // Strip scheme: "outeve://success?order_id=abc" → "success?order_id=abc"
      const path = url.replace(/^outeve:\/\//, "");

      WebBrowser.dismissBrowser();

      if (path.startsWith("success")) {
        if (pathnameRef.current.startsWith("/success")) return;
        const query = path.includes("?") ? path.split("?")[1] : "";
        const params = new URLSearchParams(query);
        const orderId = params.get("order_id");
        if (orderId) {
          router.replace(`/success?order_id=${orderId}` as any);
        }
      } else if (path.startsWith("checkout")) {
        router.push("/checkout" as any);
      }
    };

    // Handle deep link when app is already open
    const subscription = Linking.addEventListener("url", ({ url }) =>
      handleDeepLink(url),
    );

    // Handle deep link that launched the app (cold start)
    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink(url);
    });

    return () => subscription.remove();
  }, []);

  return (
    <SavedProvider>
      <Stack>
        <Stack.Screen
          name="index"
          options={{ headerShown: false, gestureEnabled: false }}
        />
        <Stack.Screen name="register" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen
          name="(tabs)"
          options={{ headerShown: false, gestureEnabled: false }}
        />
        <Stack.Screen name="event/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="category/[type]" options={{ headerShown: false }} />
        <Stack.Screen name="checkout" options={{ headerShown: false }} />
        <Stack.Screen
          name="success"
          options={{ headerShown: false, gestureEnabled: false }}
        />
      </Stack>
    </SavedProvider>
  );
}
