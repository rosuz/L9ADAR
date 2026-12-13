import { resolveConfig } from "vite";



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