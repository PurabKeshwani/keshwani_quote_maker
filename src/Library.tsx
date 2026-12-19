import { buildGroups, useShop } from "./Catalog";
import { BuildMark } from "./BuildMark";
import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Star,
  Search,
  History,
  Layers3,
  FileText,
  X,
  SlidersHorizontal,
} from "lucide-react";
import {
  type Desk,
  type Build,
  type Quote,
  buildTotal,
  money,
  code,
  matches,
  dateLabel,
  calculate,
  active,
} from "./model";

export function Library({
  desk,
  builds,
  choose,
  open,
  toggle,
  history,
  setHistory,
}: {
  desk: Desk;
  builds: Build[];
  choose: (b: Build) => void;
  open: (q: Quote) => void;
  toggle: (id: string) => void;
  history: boolean;
  setHistory: (v: boolean) => void;
}) {
  // Keep keyboard edits in the table independent of the potentially long library.
  const actions = useRef({ choose, open, toggle });
  useLayoutEffect(() => {
    actions.current = { choose, open, toggle };
  });
  const current = active(desk).draft;
  return (
    <Shelf
      {...{ builds, history, setHistory, actions }}
      favorites={desk.favorites}
      saved={desk.history}
      presetId={current.presetId}
      number={current.number}
    />
  );
}
const Shelf = memo(function Shelf({
  builds,
  history,
  setHistory,
  actions,
  favorites,
  saved,
  presetId,
  number,
}: {
  builds: Build[];
  history: boolean;
  setHistory: (v: boolean) => void;
  actions: {
    current: {
      choose: (b: Build) => void;
      open: (q: Quote) => void;
      toggle: (id: string) => void;
    };
  };
  favorites: string[];
  saved: Quote[];
  presetId: string | null;
  number: number;
}) {
  const groups = Array.from(
    new Set([...buildGroups(useShop()), ...builds.map((b) => b.group)]),
  );
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("");
  const [stars, setStars] = useState(false);
  const [cursor, setCursor] = useState(0);
  const items = useMemo(
    () =>
      builds
        .filter(
          (b) =>
            (!stars || favorites.includes(b.id)) &&
            (!group || b.group === group) &&
            (!search ||
              matches(
                [
                  b.name,
                  b.group,
                  b.alias,
                  b.id,
                  ...b.items.map((i) => i[0]),
                ].join(" "),
                search,
              )),
        )
        .sort(
          (a, b) =>
            Number(favorites.includes(b.id)) - Number(favorites.includes(a.id)),
        ),
    [builds, favorites, group, stars, search],
  );
  const quotes = useMemo(
    () =>
      history
        ? saved.filter(({ draft: d }) =>
            matches(
              [
                code(d.number),
                d.customer.name,
                d.customer.phone,
                d.presetName,
              ].join(" "),
              search,
            ),
          )
        : [],
    [saved, search, history],
  );
  const count = history ? quotes.length : items.length;
  const select = (i: number) => {
    if (i >= count) return;
    if (history) actions.current.open(quotes[i]);
    else actions.current.choose(items[i]);
  };
  useLayoutEffect(() => reset(), [history]);
  function reset(query = "") {
    setSearch(query);
    setCursor(0);
    document.querySelector(".choices")?.scrollTo(0, 0);
  }
  return (
    <aside>
      <div className="tabs">
        <button
          aria-pressed={!history}
          onClick={() => {
            setHistory(false);
            reset();
          }}
        >
          <Layers3 />
          Builds
        </button>
        <button
          aria-pressed={history}
          onClick={() => {
            setHistory(true);
            reset();
          }}
        >
          <History />
          History
        </button>
      </div>
      <div className="lookup">
        <Search />
        <input
          id="library-search"
          aria-label={history ? "Search history" : "Search builds"}
          placeholder={history ? "Name, phone or quote no." : "Search builds"}
          value={search}
          onChange={(e) => reset(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") reset();
            if (e.key === "Enter") {
              e.preventDefault();
              select(cursor);
            }
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const n = Math.max(
                0,
                Math.min(count - 1, cursor + (e.key === "ArrowDown" ? 1 : -1)),
              );
              setCursor(n);
              document
                .getElementById("pick-" + n)
                ?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
        {search ? (
          <button
            className="icon"
            aria-label="Clear search"
            onClick={() => reset()}
          >
            <X />
          </button>
        ) : (
          <kbd>Ctrl K</kbd>
        )}
      </div>
      <div className="filters">
        {history ? (
          <span>Saved quotes</span>
        ) : (
          <>
            <label className="filter">
              <SlidersHorizontal />
              <select
                aria-label="Build group"
                value={group}
                onChange={(e) => {
                  setGroup(e.target.value);
                  reset(search);
                }}
              >
                <option value="">All builds</option>
                {groups.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
          </>
        )}
        <span>{count}</span>
        <span className="spacer" />
        {!history && (
          <button
            className="icon"
            aria-label="Show favourites"
            aria-pressed={stars}
            title="Show favourites"
            onClick={() => {
              setStars(!stars);
              reset(search);
            }}
          >
            <Star fill={stars ? "currentColor" : "none"} />
          </button>
        )}
      </div>
      <div className="choices">
        {!count && (
          <p>
            {history && !search
              ? "Saved quotes will appear here."
              : "No matches found."}
          </p>
        )}
        {(history ? quotes : items).map((item, i) => {
          const b = "items" in item ? item : null;
          const q = "draft" in item ? item.draft : null;
          const selected = b ? presetId === b.id : q?.number === number;
          const fav = b && favorites.includes(b.id);
          return (
            <div
              key={b?.id ?? q!.number}
              className={
                "choice" +
                (selected ? " chosen" : "") +
                (cursor === i ? " cursor" : "")
              }
              id={"pick-" + i}
            >
              <button
                className="pick"
                tabIndex={i === cursor ? 0 : -1}
                onFocus={() => setCursor(i)}
                aria-pressed={selected}
                onClick={() => select(i)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                    e.preventDefault();
                    document
                      .querySelector<HTMLButtonElement>(
                        "#pick-" +
                          (i + (e.key === "ArrowDown" ? 1 : -1)) +
                          " .pick",
                      )
                      ?.focus();
                  }
                }}
              >
                {b ? <BuildMark build={b} /> : <FileText />}
                <span>
                  <strong>
                    {b
                      ? b.name
                      : q!.customer.name || q!.presetName || "Walk-in"}
                  </strong>
                  <small>
                    {q && code(q.number) + " · " + dateLabel(q.date) + " · "}
                    {b ? money(buildTotal(b)) : money(calculate(q!).total)}
                  </small>
                </span>
              </button>
              {b && (
                <button
                  tabIndex={i === cursor ? 0 : -1}
                  className={"icon fav" + (fav ? " pinned" : "")}
                  aria-label={"Favourite " + b.name}
                  aria-pressed={!!fav}
                  onClick={() => actions.current.toggle(b.id)}
                >
                  <Star fill={fav ? "currentColor" : "none"} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
});
