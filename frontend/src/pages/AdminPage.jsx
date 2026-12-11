import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Flag,
  House,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  Users,
} from "lucide-react";

export function AdminPage()
{
  return (
    <section className="mx-auto w-full max-w-7xl px-6 py-8">
      <div>
        <h1 className="text-4xl font-bold text-foreground">Administration</h1>
        <p className="mt-1 text-muted">Manage users, roles and platform content.</p>
        <p className="mt-4 rounded-lg border border-border bg-roommate-background px-4 py-3 text-sm text-muted">
          Development prototype — displayed data and actions are not connected to the backend.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
        <StatCard icon={Users} value="128" label="Total users" />
        <StatCard icon={House} value="46" label="Have a place" />
        <StatCard icon={Search} value="82" label="Looking for a place" />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="flex items-center gap-3 rounded-xl bg-[#E8EEF0] px-7 py-3 font-semibold text-forest"
        >
          <Users size={22} aria-hidden="true" />
          Users
        </button>
        <button
          type="button"
          className="flex items-center gap-3 rounded-xl px-7 py-3 text-foreground transition-colors hover:bg-roommate-accent/10"
        >
          <Shield size={22} aria-hidden="true" />
          Roles
        </button>
        <button
          type="button"
          className="flex items-center gap-3 rounded-xl px-7 py-3 text-foreground transition-colors hover:bg-roommate-accent/10"
        >
          <Flag size={22} aria-hidden="true" />
          Reports
        </button>
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-foreground">User management</h2>
            <p className="mt-1 text-sm text-muted">View, edit and manage user accounts.</p>
          </div>
          <button
            type="button"
            className="flex items-center gap-3 rounded-lg bg-forest px-5 py-3 font-medium text-white transition-colors hover:bg-roommate-accent"
          >
            <Plus size={22} aria-hidden="true" />
            Add admin
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-5">
          <label className="relative md:col-span-3">
            <span className="sr-only">Search users</span>
            <Search
              size={20}
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              placeholder="Search by name or email..."
              className="w-full rounded-lg border border-border py-3 pl-10 pr-4 text-sm outline-none focus:border-roommate-accent"
            />
          </label>
          <label className="md:col-span-2">
            <span className="sr-only">Filter by role</span>
            <select className="w-full cursor-pointer rounded-lg border border-border bg-surface px-4 py-3 text-sm outline-none focus:border-roommate-accent">
              <option value="">All roles</option>
              <option value="USER">User</option>
              <option value="ADMIN">Admin</option>
            </select>
          </label>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-[#E8EEF0] text-foreground">
              <tr>
                <th scope="col" className="rounded-l-lg p-3">User</th>
                <th scope="col" className="p-3">City</th>
                <th scope="col" className="p-3">Status</th>
                <th scope="col" className="p-3">Role</th>
                <th scope="col" className="p-3">Joined</th>
                <th scope="col" className="rounded-r-lg p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border">
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-full bg-[#D5E6DF] font-semibold text-forest">
                      A
                    </span>
                    <div>
                      <h3 className="font-semibold">Amine El Idrissi</h3>
                      <p className="text-xs text-muted">amine@example.com</p>
                    </div>
                  </div>
                </td>
                <td className="p-3">Rabat</td>
                <td className="p-3">
                  <span className="rounded-md bg-[#D8E8EB] px-3 py-1 text-xs font-medium text-forest">
                    Looking for place
                  </span>
                </td>
                <td className="p-3">
                  <span className="rounded-md bg-[#E8EEF0] px-3 py-1 text-xs text-muted">
                    User
                  </span>
                </td>
                <td className="p-3">Jan 12, 2025</td>
                <td className="p-3">
                  <div className="flex items-center justify-end gap-2">
                    <ActionButton label="View user" icon={Eye} />
                    <ActionButton label="Edit user" icon={Pencil} />
                    <ActionButton label="Delete user" icon={Trash2} danger />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-muted">Showing 1-4 of 128 users</p>
            <div className="flex items-center gap-2">
              <PageButton label="Previous page" icon={ChevronLeft} />
              <button
                type="button"
                aria-current="page"
                className="size-9 rounded-lg bg-forest text-white"
              >
                1
              </button>
              <button
                type="button"
                className="size-9 cursor-pointer rounded-lg border border-border transition-colors hover:bg-roommate-accent/10"
              >
                2
              </button>
              <button
                type="button"
                className="size-9 cursor-pointer rounded-lg border border-border transition-colors hover:bg-roommate-accent/10"
              >
                3
              </button>
              <span className="px-2">...</span>
              <button
                type="button"
                className="size-9 cursor-pointer rounded-lg border border-border transition-colors hover:bg-roommate-accent/10"
              >
                32
              </button>
              <PageButton label="Next page" icon={ChevronRight} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function StatCard({ icon: Icon, value, label })
{
  return (
    <div className="flex items-center gap-5 rounded-xl bg-[#E8EEF0] p-6">
      <div className="rounded-xl bg-[#D8E8EB] p-4 text-forest">
        <Icon size={32} aria-hidden="true" />
      </div>
      <div>
        <h2 className="text-3xl font-bold">{value}</h2>
        <p className="text-sm text-muted">{label}</p>
      </div>
    </div>
  );
}

function ActionButton({ label, icon: Icon, danger = false })
{
  return (
    <button
      type="button"
      aria-label={label}
      className={`cursor-pointer rounded-lg border p-2 transition-colors ${
        danger
          ? "border-red-200 text-red-600 hover:bg-red-50"
          : "border-border hover:bg-roommate-accent/10"
      }`}
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}

function PageButton({ label, icon: Icon })
{
  return (
    <button
      type="button"
      aria-label={label}
      className="cursor-pointer rounded-lg border border-border p-2 transition-colors hover:bg-roommate-accent/10"
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}
