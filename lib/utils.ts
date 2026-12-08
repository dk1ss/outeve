import { Alert, Platform } from "react-native";
import { Colors } from "./theme";

export const showAlert = (
  title: string,
  message?: string,
  onPress?: () => void,
) => {
  if (Platform.OS === "web") {
    window.alert(message ? `${title}\n\n${message}` : title);
    if (onPress) onPress();
  } else {
    Alert.alert(
      title,
      message,
      onPress ? [{ text: "OK", onPress }] : undefined,
    );
  }
};

export const getGenreColor = (genre: string): string => {
  const g = genre.toLowerCase();
  if (g.includes("house") || g.includes("electronic")) return Colors.genreElectronic;
  if (g.includes("hip hop") || g.includes("rap")) return Colors.genreHipHop;
  if (g.includes("pop") || g.includes("charts")) return Colors.genrePop;
  return Colors.genreDefault;
};

export const formatDate = (dateString: string): string => {
  return new Date(dateString).toLocaleDateString("de-AT", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const formatDateShort = (dateString: string): string => {
  return new Date(dateString).toLocaleDateString("de-AT", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
};

export const formatOrderDate = (dateString: string): string => {
  return new Date(dateString).toLocaleDateString("de-AT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};
