import "server-only";
/** Public server API of the news feature (ARCHITECTURE §4). */
export { queryNews, getArticle, getHomeNews, getTrendingDrivers, getEntityNews, searchArticles } from "./query";
export { getNewsFacets } from "./facets";
export { runNewsIngestion, type NewsIngestionReport } from "../sync/ingest";
export { reassociateRecent } from "../sync/associate";
export type { ArticleDetail, NewsFacets } from "../lib/types";
