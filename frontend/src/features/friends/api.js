

export async function getFriends()
{
    const token = localStorage.getItem("token");

    const response = await fetch("/api/friends", {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`
        } 
    });

    if(!response.ok)
        throw new Error("Failed to get friends");
    return await response.json();
}


// recuperer invitation recues 
export async function getFrindInvetation()
{
    const token = localStorage.getItem("token");

    const response = await fetch("/api/friends/requests", {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`
        }
    });
    
    if(!response.ok)
            throw new Error("Failed to get friend requests");
    
    return await response.json();
}

// envoyer invitatio
export async function sendFriendIvetation(userId)
{
    const token = localStorage.getItem("token");

    const response = await fetch(`/api/friends/request/${userId}`, {
        method: "POST",
        headers:{
            Authorization: `Bearer ${token}`
        }
    });

    if(!response.ok)
        throw new Error("Failed to send friend request");
    return await response.json();
}


// accept invitation 
export async function acceptFrindIvetation(userId)
{
    const token = localStorage.getItem("token");

    const data = await fetch(`/api/friends/accept/${userId}`,{
        method: "PATCH",
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if(!data.ok)
        throw new Error("Failed to accept friend request");
    
    return await data.json();
}

// supprimer relation ou invitation 

export async function deleleFiend(userId)
{
    const token = localStorage.getItem("token");

    const data = await fetch(`/api/friends/${userId}`, {
        method: "DELETE",
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if(!data.ok)
        throw new Error("Failed to remove friendship");
}

