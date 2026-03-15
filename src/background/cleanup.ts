import { originToDomain } from "../lib/origins.js";
import { getAllOrigins, remove } from "../lib/permissions.js";
import { type makePersist, type Settings } from "./persist.js";

export async function cleanup(persist: ReturnType<typeof makePersist>) {
  const isWorthy = (settings: Settings) => Boolean(settings.css.trim());

  const items = await persist.getAll();
  const domainsToKeep = items
    .filter((item) => isWorthy(item.settings))
    .map((item) => item.domain);

  persist.remove(
    items.filter((item) => !isWorthy(item.settings)).map((item) => item.domain)
  );

  const origins = await getAllOrigins();
  const originsToDrop = origins.filter(
    (origin) => domainsToKeep.indexOf(originToDomain(origin)) === -1
  );
  remove(originsToDrop);
}
