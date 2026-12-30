import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { ConversationItem, ConversationMessage } from "@/lib/analyst";

export const conversationsQuery = (userId: string, datasetId: string) => queryOptions({
  queryKey: ["conversations", userId, datasetId],
  retry: false,
  queryFn: async (): Promise<ConversationItem[]> => {
    const { data, error } = await supabase
      .from("conversations")
      .select("id, dataset_id, title, created_at, updated_at")
      .eq("user_id", userId)
      .eq("dataset_id", datasetId)
      .order("updated_at", { ascending: false });
    if (error) throw new Error("We couldn't load your conversations. Please try again.");
    return data;
  },
});

/** The five most recently updated conversations across every dataset, with the dataset name. */
export const recentConversationsQuery = (userId: string) => queryOptions({
  queryKey: ["conversations", userId, "recent"],
  enabled: !!userId,
  retry: false,
  queryFn: async () => {
    const { data, error } = await supabase
      .from("conversations")
      .select("id, title, updated_at, dataset:datasets(name)")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(5);
    if (error) throw new Error("We couldn't load your conversations. Please try again.");
    return data;
  },
});

export const conversationQuery = (userId: string, conversationId: string) => queryOptions({
  queryKey: ["conversation", userId, conversationId],
  retry: false,
  queryFn: async (): Promise<ConversationItem | null> => {
    const { data, error } = await supabase
      .from("conversations")
      .select("id, dataset_id, title, created_at, updated_at")
      .eq("user_id", userId)
      .eq("id", conversationId)
      .maybeSingle();
    if (error) throw new Error("We couldn't load this conversation. Please try again.");
    return data;
  },
});

export const messagesQuery = (userId: string, conversationId: string) => queryOptions({
  queryKey: ["messages", userId, conversationId],
  retry: false,
  queryFn: async (): Promise<ConversationMessage[]> => {
    const { data, error } = await supabase
      .from("messages")
      .select("id, role, content, status, created_at, client_message_id, analysis_run_id, answer_json")
      .eq("user_id", userId)
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });
    if (error) throw new Error("We couldn't load the conversation messages. Please try again.");
    return data as ConversationMessage[];
  },
});

export function useConversations(userId: string, datasetId: string | null) {
  return useQuery({ ...conversationsQuery(userId, datasetId ?? "none"), enabled: !!userId && !!datasetId });
}

export function useConversation(userId: string, conversationId: string | null) {
  return useQuery({ ...conversationQuery(userId, conversationId ?? "none"), enabled: !!userId && !!conversationId });
}

export function useMessages(userId: string, conversationId: string | null) {
  return useQuery({ ...messagesQuery(userId, conversationId ?? "none"), enabled: !!userId && !!conversationId });
}
