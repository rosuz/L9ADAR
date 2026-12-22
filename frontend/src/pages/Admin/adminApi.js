import { getCurrentUser } from "../Message/messageApi.js";

export async function getUsers()
{
    const token = localStorage.getItem("token");

    const reponse = await fetch("/api/users", {
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if(!reponse.ok)
            throw new Error("Failed to load users");
    return reponse.json();
}


// function pour recuperer user connecter et virifeir leur role si user ou admin 
export async function getMe()
{
    return getCurrentUser("Failed to load current user");
}

export async function deleteUser(id) 
{
    const token = localStorage.getItem("token");
    const response = await fetch(`/api/users/${id}`, 
        {
            methode: "DELETE",
            headers:{Authorization: `Bearer ${token}`}
        }
    );

    if(!response.ok)
        throw new Error("Failed to delete use"); 
}