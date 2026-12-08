import {
    createContext,
    ReactNode,
    useContext,
    useEffect,
    useState,
} from "react";
import { supabase } from "./supabase";

type SavedContextType = {
  saved: string[];
  toggleSave: (eventId: string) => Promise<void>;
  fetchSaved: () => Promise<void>;
};

const SavedContext = createContext<SavedContextType>({
  saved: [],
  toggleSave: async () => {},
  fetchSaved: async () => {},
});

export const SavedProvider = ({ children }: { children: ReactNode }) => {
  const [saved, setSaved] = useState<string[]>([]);

  const fetchSaved = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase
      .from("saved_events")
      .select("event_id")
      .eq("user_id", user.id);
    if (data) setSaved(data.map((s) => s.event_id));
  };

  const toggleSave = async (eventId: string) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const isSaved = saved.includes(eventId);
    setSaved((prev) =>
      isSaved ? prev.filter((s) => s !== eventId) : [...prev, eventId],
    );
    if (isSaved) {
      await supabase
        .from("saved_events")
        .delete()
        .eq("user_id", user.id)
        .eq("event_id", eventId);
    } else {
      await supabase
        .from("saved_events")
        .insert({ user_id: user.id, event_id: eventId });
    }
  };

  useEffect(() => {
    fetchSaved();
  }, []);

  return (
    <SavedContext.Provider value={{ saved, toggleSave, fetchSaved }}>
      {children}
    </SavedContext.Provider>
  );
};

export const useSaved = () => useContext(SavedContext);
