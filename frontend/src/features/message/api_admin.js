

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
    const token = localStorage.getItem("token");

    const response = await fetch("/api/users/me", {
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if(!response)
            throw new Error("Failed to load current user");
    return response.json();
}