import { QueryClient, QueryFunction } from "@tanstack/react-query";

function getAuthToken(): string | null {
  return localStorage.getItem("token");
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    let errorMessage = res.statusText;
    try {
      const json = await res.json();
      errorMessage = json.message || errorMessage;
    } catch {
      const text = await res.text();
      errorMessage = text || errorMessage;
    }
    throw new Error(errorMessage);
  }
}

export async function apiRequest<T = any>(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {};
  
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  if (data) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(url, {
    method,
    headers,
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  
  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text);
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const token = getAuthToken();
    const headers: Record<string, string> = {};
    
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const url = queryKey[0] as string;
    const firstParam = queryKey.length > 1 ? queryKey[1] : undefined;
    const extraSegments = queryKey.length > 2 ? queryKey.slice(2) : [];

    // Start with base URL
    let finalUrl = url;

    // Helper to append query params
    const appendQueryParams = (obj: Record<string, any>) => {
      const searchParams = new URLSearchParams();
      Object.entries(obj).forEach(([key, value]) => {
        if (value !== undefined) searchParams.append(key, String(value));
      });
      const paramString = searchParams.toString();
      if (paramString) finalUrl = `${finalUrl}?${paramString}`;
    };

    // Case 1: object -> treat as query params
    if (firstParam && typeof firstParam === "object") {
      appendQueryParams(firstParam as Record<string, any>);
    }

    // Case 2: string/number handling
    if (typeof firstParam === "string" || typeof firstParam === "number") {
      const firstStr = String(firstParam);
      const isNumericId = /^\d+$/.test(firstStr);
      const hasMoreSegments = extraSegments.length > 0;

      if (isNumericId || hasMoreSegments) {
        // Treat as path segment when it's an ID or there are extra path segments
        finalUrl = `${finalUrl}/${firstStr}`;
      } else if (firstStr) {
        // Fallback to flag query e.g. ?recent=true
        finalUrl = `${finalUrl}?${firstStr}=true`;
      }
    }

    // Append any additional string/number segments (e.g., ["/api/workorders", id, "parts"]) as path
    for (const seg of extraSegments) {
      if (typeof seg === "string" || typeof seg === "number") {
        finalUrl = `${finalUrl}/${String(seg)}`;
      } else if (seg && typeof seg === "object") {
        appendQueryParams(seg as Record<string, any>);
      }
    }

    const res = await fetch(finalUrl, {
      headers,
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: 30000,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
