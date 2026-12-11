import { useState } from "react";
import { ChevronDown, Search, SlidersHorizontal } from "lucide-react";

export function RoommateFilters({ onSearch })
{
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("match");

  function updateSearch(value)
  {
    setSearch(value);
    onSearch({ search: value, sort });
  }

  function updateSort(value)
  {
    setSort(value);
    onSearch({ search, sort: value });
  }

  return (
    <div className="flex flex-col gap-4 md:flex-row">
      <label className="flex flex-1 items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3">
        <Search size={20} aria-hidden="true" />
        <span className="sr-only">Search roommates</span>
        <input
          type="search"
          value={search}
          onChange={(event) => updateSearch(event.target.value)}
          placeholder="Search by name, profession, interests..."
          className="w-full min-w-0 bg-transparent outline-none"
        />
      </label>

      <label className="relative">
        <span className="sr-only">Sort roommates</span>
        <select
          value={sort}
          onChange={(event) => updateSort(event.target.value)}
          className="w-full cursor-pointer appearance-none rounded-xl border border-border bg-surface py-3 pl-4 pr-10 md:w-48"
        >
          <option value="match">Best Match</option>
          <option value="lowest-budget">Lowest Budget</option>
          <option value="highest-budget">Highest Budget</option>
        </select>
        <ChevronDown
          size={18}
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
        />
      </label>

      <button
        type="button"
        className="flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-3 font-medium transition-colors hover:bg-roommate-background"
      >
        <SlidersHorizontal size={20} aria-hidden="true" />
        Edit Preferences
      </button>
    </div>
  );
}
