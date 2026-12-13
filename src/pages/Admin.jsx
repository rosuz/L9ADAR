
import { useState, useEffect } from "react";
import { getMe, getUsers } from "../features/message/api_admin";

import { Users, House, Search, UserRound, Shield, Flag, Plus, 
        Eye, Pencil, Trash2, ChevronLeft, ChevronRight
} from "lucide-react";


export default function Admin()
{

    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    async function loaUsers()
    {
        try{
            const userConnerter = await getMe();

            if(userConnerter.role != "ADMIN")
            {
                setError("Access denied");
                return;
            }
            const data = await getUsers();
            setUsers(data);
        }
        catch{
            setError(error.message);
        }
        finally{
            setLoading(false);
        }
    }

    useEffect(() => {
        loaUsers();
    }, []);

    if(loading)
        return <h1>Loading...</h1>
    if(error)
        return <h1>{error}</h1>

    return(
        <section className="mx-auto w-full max-w-7xl px-6 py-8">

            {/* Page Heading */}

            <div>
                <h1 className="text-4xl font-bold text-foreground">
                    Administration
                </h1>

                <p className="text-muted mt-1">
                    Manage users, roles and platform content.
                </p>
            </div>


            {/* Statistics */}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">

            <div className="flex items-center gap-5 bg-[#E8EEF0]
                            rounded-xl p-6">
                            
                <div className="bg-[#D8E8EB] text-forest
                                rounded-xl p-4">
                    <Users size={32}/>
                </div>

                <div>
                    <h2 className="text-3xl font-bold">
                        {users.length}
                    </h2>
                    <p className="text-sm text-muted">Total users</p>
                </div>

            </div>
            {/* Have a place */}
            <div className="flex items-center gap-5 bg-[#E8EEF0]
                            rounded-xl p-6">
                            
                <div className="bg-[#D5E6DF] text-forest
                                rounded-xl p-4">
                    <House size={32}/>
                </div>

                <div>
                    <h2 className="text-3xl font-bold">46</h2>
                    <p className="text-sm text-muted">Have a place</p>
                </div>

            </div>
            {/* Looking for a place */}

            <div className="flex items-center gap-5 bg-[#E8EEF0]
                                rounded-xl p-6">
                                
                    <div className="bg-[#D8E8EB] text-forest
                                    rounded-xl p-4">
                        <Search size={32}/>
                    </div>

                    <div>
                        <h2 className="text-3xl font-bold">82</h2>
                        <p className="text-sm text-muted">Looking for a place</p>
                    </div>

                </div>

            </div>

    {/* Tabs */}

        <div className="flex items-center gap-3 mt-6">
            {/* Users*/}
            <button type="button"
                className="flex items-center gap-3 px-7 py-3 bg-[#E8EEF0] text-forest
                            rounded-xl font-semibold coursor-pointer">
                    <Users size={22}/>
                    Users
            </button>

            <button type="button"
                className="flex items-center gap-3 px-7 py-3 text-foreground
                        rounded-xl hover:bg-accent/10 curser-pointer">
                <Shield size={22}/>
                Roles
            </button>

            <button type="button"
                    className="flex items-center gap-3 px-7 py-3 text-foreground 
                                rounded-xl hover:bg-accent/10 curser-pointer">
                <Flag size={22}/>
                Reports
            </button>
        </div>

    {/* User Management */}
        
        <div className="mt-6 bg-surface border border-border rounded-2xl p-6">
            
        {/* User Management Header */}
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h2 className="text-2xl font-bold text-foreground ">
                        User management
                    </h2>
                    <p className="text-sm text-muted mt-1">
                        View, edit and manage user accounts.
                    </p>
                </div>
                <button className="flex items-center gap-3 bg-forest
                                    text-white rounded-lg px-5 py-3
                                    font-medium cursor-pointer hover:bg-accent transition-colors">
                    <Plus size={22}/>
                    Add admin
                </button>
            </div>
        {/* Search and Filters */}

            <div className="grid grid-cols-1  md:grid-cols-5 gap-6 mt-5">
                
                <div className="relative md:col-span-3">
                    <Search size={20}
                            className="absolute left-3 top-1/2
                                -translate-y-1/2 text-muted"/>
                    <input type="search" 
                            placeholder="Search by name or email..."
                            className="w-full border border-border rounded-lg
                            pl-10 pr-4 py-3 text-sm outline-none focus:border-accent"/>
                </div>

                <select className="md:col-span-2 w-full border border-border 
                                rounded-lg px-4 py-3 text-sm bg-surface outline-none
                                cursor-pointer focus:border-accent">

                    <option value=""> All roles</option>
                    <option value="USER">User</option>
                    <option value="Admin">Admin</option>
                </select>
            </div>
        {/* tableau*/}

            <div className="mt-6 overflow-x-auto">
                <table className="w-full text-left text-sm whitespace-nowrap">
                    <thead className="bg-[#E8EEF0] text-foreground">
                        <tr>
                            <th className="p-3 rounded-l-lg">User</th>
                            <th className="p-3">City</th>
                            <th className="p-3">Status</th>
                            <th className="p-3">Role</th>
                            <th className="p-3">Joined</th>
                            <th className="p-3 rounded-r-lg text-right">
                                Actions
                            </th>
                        </tr>
                    </thead>
                    
                    <tbody>
                        {users.map((user) => {
                            return(

                           
                        <tr key={user.id} className="border-b border-border">
                            <td className="p-3">
                                <div className="flex items-center gap-3">
                                    <span className="size-10 rounded-full bg-[#D5E6DF] text-full
                                            flex items-center justify-center font-semibold">
                                                <img src={user.avatar}
                                                        alt={user.name} 
                                                        className="size-10 rounded-full object-cover"/>
                                    </span>
                                    <div>
                                        <h3 className="font-semibold">
                                            {user.name}
                                        </h3>
                                        <p className="text-xs text-muted">
                                            {user.email}
                                        </p>
                                    </div>
                                </div>
                            </td>

                            <td className="p-3">
                                {user.city || "Not specified"}
                            </td>

                            <td className="p-3">
                                <span className="bg-[#D8E8EB] text-forest rounded-md px-3 py-1 test-xs font-medium">
                                    {user..hasPlace === true ? "Has a place"
                                                        : user.hasPlace === false
                                                        ? "Looking for place" : "Not specified"}
                                </span>
                            </td>

                            <td>
                                <span className="bg-[#E8EEF0] text-muted rounded-md px-3 py-3 py-1 text-xs">
                                    {user.role}
                                </span>
                            </td>

                            <td className="p-3">
                                {new Date(user.createdAt).toLocaleDateString()}
                            </td>

                            <td className="p-3">
                                <div className="flex justify-end items-center gap-2">
                                    <button type="button"
                                            aria-label="View user"
                                            className="border border-border rounded-lg
                                            p-2 hover:bg-accent/10 cursor-pointer">
                                                <Eye size={18}/>
                                    </button>
                                    <button type="button"
                                            aria-label="Edit user"
                                            className="border border-border rounded-lg 
                                                        p-2 hover:bg-accent/10 cursor-pointer">
                                                <Pencil size={18}/>
                                    </button>
                                    <button type="button"
                                            aria-label="Delete user"
                                            className="border border-red-200 text-red-600 rounded-lg p-2 hover:bg-red-50 cursor-pointer">
                                                <Trash2 size={18}/>
                                    </button>
                                </div>
                            </td>
                        </tr>);
                        })}
                    </tbody>
                </table>

    {/* Paginations */}

                <div className="flex flex-wrap items-center justify-between
                                gap-4 mt-6">

                    <p className="text-sm text-muted">
                        Showing 1-4 of 128 users
                    </p>

                    <div className="flex items-center gap-2">

                        <button className="border border-border rounded-lg
                                           p-2 cursor-pointer hover:bg-accent/10">
                            <ChevronLeft size={18}/>
                        </button>

                        <button className="bg-forest text-white rounded-lg
                                           size-9 cursor-pointer">
                            1
                        </button>

                        <button className="border border-border rounded-lg
                                           size-9 cursor-pointer hover:bg-accent/10">
                            2
                        </button>

                        <button className="border border-border rounded-lg
                                           size-9 cursor-pointer hover:bg-accent/10">
                            3
                        </button>

                        <span className="px-2">...</span>

                        <button className="border border-border rounded-lg
                                           size-9 cursor-pointer hover:bg-accent/10">
                            32
                        </button>

                        <button className="border border-border rounded-lg
                                           p-2 cursor-pointer hover:bg-accent/10">
                            <ChevronRight size={18}/>
                        </button>

                    </div>

                </div>

            </div>

        </div>

        </section>
    );
}