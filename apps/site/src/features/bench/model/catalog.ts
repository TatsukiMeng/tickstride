import { directory } from "@/shared/model/catalog";
import type { Summary } from "@results/model";
import type { Listing } from "@results/catalog";
const summaries = import.meta.glob<Summary>("../../../../.generated/sets/*.json", {
  import: "default",
});
export async function getSummary(id: string) {
  const load = summaries["../../../../.generated/sets/" + id + ".json"];
  return load();
}
export function getSets(accept: (item: Listing) => boolean) {
  const items = directory.filter(accept);
  return Promise.all(items.map((s) => getSummary(s.id)));
}
