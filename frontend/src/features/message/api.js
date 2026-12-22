export async function getConversations()
{
    const token = localStorage.getItem("token");

    const response = await fetch("/api/messages/conversations", {
        headers:{
            Authorization: `Bearer ${token}`
        }
    });

    if(!response.ok)
        throw new Error("Failed to load conversation");
    
    return response.json();
}

export async function getMessages(userId)
{
    const token = localStorage.getItem("token");

    const response = await fetch(`/api/messages/${userId}`, {
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if(!response.ok)
            throw new Error("Failed to load messages");
    
    return response.json();
}

export async function getUserconect()
{
    const token = localStorage.getItem("token");

    const response = await fetch("/api/users/me", {
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if(!response.ok)
            throw new Error("Failed to lead current user");

    return response.json();
}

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


export async function sendAddfriend(id) 
{    
    const response = await fetch(`/api/friends/request/${id}`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`
        }
    });

    if(!response.ok)
            throw new Error("Failed to send friend request");
    return response.json();
}

export async function removeFriend(id)
{
    const response = await fetch(`/api/friends/${id}`, {
        method: "DELETE",
        headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`
        }
    });

    if (!response.ok)
        throw new Error("Failed to remove friend");
}