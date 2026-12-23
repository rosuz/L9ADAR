
import { useState, useEffect } from "react";
import { getMe, getUsers, deleteUser, updateUserRole } from "./Admin/adminApi.js";
import { ProfileAvatar } from "../components/ProfileAvatar.jsx";

import { Users, House, Search,
        Eye, Pencil, Trash2
} from "lucide-react";
import { useNavigate } from "react-router-dom";



export default function Admin()
{

    const [users, setUsers] = useState([]);
    const [search , setSearch] = useState("");
    const [viewtUser, setViewuser] = useState(null);

    const navigate = useNavigate();

    async function handleDelete(id)
    {
        try
        {
            await deleteUser(id);

            const newUsers = users.filter(user => {
                return user.id != id;
            });
            setUsers(newUsers);
        }
        catch(error)
        {
            console.error(error.message);
        }
    }

    async function handleChangeRole(id, role)
    {
        try{
            await updateUserRole(id, role);
            await loaUsers();
        }
        catch(error)
        {
            console.error(error.message);
        }
    }

    async function loaUsers()
    {
        try{
            const userConnerter = await getMe();

            if(userConnerter.role !== "ADMIN")
                throw new Error("Access denied");
            
            const all_users = await getUsers();
            const data = all_users.filter(user => user.id !== userConnerter.id)
            setUsers(data);
        }
        catch(error) {
            console.error(error.message);
        }
    }

    useEffect(() => {
        loaUsers();
    }, []);

    const totalUsers = users.length;
    const usersHaveplace = users.filter(user => user.hasPlace === true).length;
    const usersLokingforplace = users.filter(user => user.hasPlace === false).length;

    const filterUsers = users.filter((user) => {
        const name = user.name.toLowerCase();
        const text = search.trim().toLowerCase();
        return name.includes(text);
    });

    return (
    <section className="mx-auto w-full max-w-7xl px-6 py-8">

        <div>
            <h1 className="text-4xl font-bold text-foreground">
                Administration
            </h1>
            <p className="text-foreground-secondary mt-1">
                Manage users and platform reports.
            </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">

            <div className="flex items-center gap-5 bg-[#E8EEF0] rounded-xl p-6">
                <div className="bg-[#D8E8EB] text-primary rounded-xl p-4">
                    <Users size={32} />
                </div>

                <div>
                    <h2 className="text-3xl font-bold">{totalUsers}</h2>
                    <p className="text-sm text-foreground-secondary">Total users</p>
                </div>
            </div>

            <div className="flex items-center gap-5 bg-[#E8EEF0] rounded-xl p-6">
                <div className="bg-[#D5E6DF] text-primary rounded-xl p-4">
                    <House size={32} />
                </div>

                <div>
                    <h2 className="text-3xl font-bold">{usersHaveplace}</h2>
                    <p className="text-sm text-foreground-secondary">Have a place</p>
                </div>
            </div>

            <div className="flex items-center gap-5 bg-[#E8EEF0] rounded-xl p-6">
                <div className="bg-[#D8E8EB] text-primary rounded-xl p-4">
                    <Search size={32} />
                </div>

                <div>
                    <h2 className="text-3xl font-bold">{usersLokingforplace}</h2>
                    <p className="text-sm text-foreground-secondary">Looking for a place</p>
                </div>
            </div>

        </div>

        <div className="flex items-center gap-3 mt-6">
            <Users size={24} className="text-primary" />
            <h2 className="text-xl font-semibold text-foreground">
                Users
            </h2>
        </div>

        <div className="mt-6 bg-background border border-line rounded-2xl p-6">

            <div>
                <h2 className="text-2xl font-bold text-foreground">
                    User management
                </h2>
                <p className="text-sm text-foreground-secondary mt-1">
                    View, edit and manage user accounts.
                </p>
            </div>

            <div className="relative mt-5">
                <Search size={20}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground-secondary" />

                <input type="search"
                       placeholder="Search by name..."
                       value={search}
                       onChange={(event) => setSearch(event.target.value)}
                       className="w-full border border-line rounded-lg
                                  pl-10 pr-4 py-3 text-sm outline-none
                                  focus:border-primary" />
            </div>

            <div className="mt-6 overflow-x-auto">

                <table className="w-full text-left text-sm whitespace-nowrap">

                    <thead className="bg-[#E8EEF0] text-foreground">
                        <tr>
                            <th className="p-3 rounded-l-lg">User</th>
                            <th className="p-3">City</th>
                            <th className="p-3">Status</th>
                            <th className="p-3">Role</th>
                            <th className="p-3">Joined</th>
                            <th className="p-3 rounded-r-lg text-right">Actions</th>
                        </tr>
                    </thead>

                    <tbody>
                        {filterUsers.map((user) => (
                            <tr key={user.id} className="border-b border-line">

                                <td className="p-3">
                                    <div className="flex items-center gap-3">
                                       <ProfileAvatar
                                            photo={user.avatar}
                                            className="size-10 rounded-full bg-[#D5E6DF]"
                                        />

                                        <div>
                                            <h3 className="font-semibold">
                                                {user.name}
                                            </h3>
                                            <p className="text-xs text-foreground-secondary">
                                                {user.email || "Not specified"}
                                            </p>
                                        </div>
                                    </div>
                                </td>

                                <td className="p-3">
                                    {user.city || "Not specified"}
                                </td>

                                <td className="p-3">
                                    <span className="bg-[#D8E8EB] text-primary rounded-md
                                                    px-3 py-1 text-xs font-medium">
                                        {user.hasPlace ? "Has a place" : "Looking for a place"}
                                    </span>
                                </td>

                                <td className="p-3">
                                    <select value={user.role}
                                            onChange={(event) => handleChangeRole(user.id, event.target.value)}
                                            className="border border-line rounded-lg p-2">
                                        <option value="USER">USER</option>
                                        <option value="ADMIN">ADMIN</option>
                                    </select>
                                </td>

                                <td className="p-3">
                                    {user.createdAt
                                        ? new Date(user.createdAt).toLocaleDateString()
                                        : "Not specified"}
                                </td>

                                <td className="p-3">
                                    <div className="flex justify-end items-center gap-2">

                                        <button type="button"
                                                onClick={() => setViewuser(user)}
                                                aria-label="View user"
                                                className="border border-line rounded-lg
                                                        p-2 hover:bg-background-secondary cursor-pointer">
                                            <Eye size={18} />
                                        </button>

                                        <button type="button"
                                                onClick={() => navigate(`/admin/edit/${user.id}`)}
                                                aria-label="Edit user"
                                                className="border border-line rounded-lg
                                                        p-2 hover:bg-background-secondary cursor-pointer">
                                            <Pencil size={18} />
                                        </button>

                                        <button type="button"
                                                onClick={() => handleDelete(user.id)}
                                                aria-label="Delete user"
                                                className="border border-red-200 text-red-600
                                                        rounded-lg p-2 hover:bg-red-50 cursor-pointer">
                                            <Trash2 size={18} />
                                        </button>

                                    </div>
                                </td>

                            </tr>
                        ))}


                    </tbody>

                </table>

            </div>

        </div>
        {viewtUser && (
            <div className="fixed z-50 inset-0 bg-black/40 flex items-center justify-center p-4">
                <div className="bg-background rounded-2xl p-6 w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto">
                    <h2 className="text-2xl font-bold mb-5">
                        User details
                    </h2>
                    <ProfileAvatar 
                        photo={viewtUser.avatar}
                        className="size-20 rounded-full bg-[#D5E6DF] mb-4"
                    />
                    <div className="space-y-3 wrap-anywhere">
                        <p>Name: {viewtUser.name}</p>
                        <p>Email: {viewtUser.email}</p>
                        <p>City: {viewtUser.city}</p>
                        <p>Role: {viewtUser.role}</p>
                        <p>Age: {viewtUser.age}</p>
                        <p>Gender: {viewtUser.gender}</p>
                        <p>Profession: {viewtUser.profession}</p>
                        <p>Bio: {viewtUser.bio}</p>
                    </div>

                    <button type="button"
                            onClick={() => setViewuser(null)}
                            className="mt-6 bg-primary text-background px-5 py-2 rounded-lg cursor-pointer">
                        close
                    </button>

                </div>
            </div>
        )}
    </section>
);
}