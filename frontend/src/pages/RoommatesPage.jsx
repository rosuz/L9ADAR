import { useState } from "react";
import { Heart, Users } from "lucide-react";
import { RoommateCard } from "../components/RoommateCard.jsx";
import { RoommateFilters } from "../components/RoommateFilters.jsx";
import { students } from "../mockData.js";

export function RoommatesPage()
{
  const [filters, setFilters] = useState({ search: "", sort: "match" });
  const [activeTab, setActiveTab] = useState("matches");
  const search = filters.search.trim().toLowerCase();
  const roommates = students
    .filter((roommate) =>
    {
      const searchableText = [
        roommate.name,
        roommate.city,
        roommate.profession,
        roommate.preferences.cleanliness,
        roommate.preferences.sociability,
        roommate.preferences.atmosphere,
      ].join(" ").toLowerCase();
      return !search || searchableText.includes(search);
    })
    .sort((first, second) =>
    {
      if (filters.sort === "lowest-budget")
        return first.budget - second.budget;
      if (filters.sort === "highest-budget")
        return second.budget - first.budget;
      return second.matchscore - first.matchscore;
    });

  return (
    <section className="mx-auto w-full max-w-[1600px] px-6 py-10 lg:px-16">
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-foreground">Find your roommates</h1>
        <p className="mt-2 text-lg text-muted">
          Compare living habits, see where you align, and chat before you meet.
        </p>
      </div>

      <RoommateFilters onSearch={setFilters} />

      <div className="mt-8 flex flex-wrap gap-4">
        <button
          type="button"
          aria-pressed={activeTab === "discover"}
          onClick={() => setActiveTab("discover")}
          className={`flex cursor-pointer items-center gap-2 rounded-xl border border-border px-5 py-3 font-medium ${
            activeTab === "discover" ? "bg-forest text-white" : "bg-surface text-foreground"
          }`}
        >
          <Users size={20} aria-hidden="true" />
          Discover (24)
        </button>
        <button
          type="button"
          aria-pressed={activeTab === "matches"}
          onClick={() => setActiveTab("matches")}
          className={`flex cursor-pointer items-center gap-2 rounded-xl border border-border px-5 py-3 font-medium ${
            activeTab === "matches" ? "bg-forest text-white" : "bg-surface text-foreground"
          }`}
        >
          Matches (3)
        </button>
        <button
          type="button"
          aria-pressed={activeTab === "saved"}
          onClick={() => setActiveTab("saved")}
          className={`flex cursor-pointer items-center gap-2 rounded-xl border border-border px-5 py-3 font-medium ${
            activeTab === "saved" ? "bg-forest text-white" : "bg-surface text-foreground"
          }`}
        >
          <Heart size={20} aria-hidden="true" />
          Saved (0)
        </button>
      </div>

      {roommates.length === 0 && (
        <div className="mt-4 rounded-xl border border-border bg-surface p-10 text-center">
          <h2 className="text-xl font-semibold text-foreground">No roommates found</h2>
          <p className="mt-2 text-muted">Try adjusting your search.</p>
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {roommates.map((roommate) => (
          <RoommateCard key={roommate.id} roommate={roommate} />
        ))}
      </div>
    </section>
  );
}
