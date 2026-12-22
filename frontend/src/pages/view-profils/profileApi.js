export async function getUseById(id)
{
    const token = localStorage.getItem("token");

    const response = await fetch(`/api/users/${id}`, {
        headers: {
            Authorization : `Bearer ${token}`
        }
    });

    if(!response.ok)
            throw new Error("Failed to load profile");
    return response.json();
}


// logique request button save sur view profil
export async function saveProfile(id , saved)
{
    const response = await fetch(`/api/users/${id}/save`, {
        method: saved ? "DELETE" : "POST",
        headers:{
            Authorization: `Bearer ${localStorage.getItem("token")}`
        }
    });

    if(!response.ok)
            throw new Error("Failed to uplate saved profile");
}
