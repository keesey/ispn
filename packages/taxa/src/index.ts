// Looking names up in taxonomic databases, and judging which record is the one.
export {
  authorsAgree,
  choose,
  cladeQueryName,
  fold,
  REALMS,
  speciesQueryName,
  yearOf,
  type Choice,
  type Realm,
  type Subject,
} from "./match.ts";
export {
  col,
  fetchFromService,
  gbif,
  ncbi,
  otol,
  PAUSE_MS,
  pbdb,
  serviceFetcher,
  SOURCES,
  worms,
  type Candidate,
  type Fetcher,
  type Query,
  type Source,
} from "./sources.ts";
