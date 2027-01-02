import { useQuery } from "@tanstack/react-query";
import { asset } from "../model/url";
export function useFile<T>(url?: string) {
  return useQuery<T>({
    queryKey: ["file", url],
    enabled: !!url,
    queryFn: async ({ signal }) => {
      const res = await fetch(asset(url!), { signal });
      if (!res.ok) throw Error(String(res.status));
      return res.json();
    },
  });
}
