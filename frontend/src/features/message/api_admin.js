import { AuthSubmitButton } from "../../components/AuthForm";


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

    if(!response.ok)
            throw new Error("Failed to load current user");
    return response.json();
}

export async function getRecommendations(city="") 
{
    const token = localStorage.getItem("token");

    let url = "/api/users/recommendations";

    if(city !== "")
        url += "?city=" + city;

    const response = await fetch(url, {
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if(response.status === 401)
        throw new Error("Authentication required");
    if(response.status === 409)
        throw new Error("Please check your roommate profile");
    if(response.status === 503)
        throw new Error("Recommendations temporarily unavailable");
    if(!response.ok)
        throw new Error("Failled to loed rocommendations");

    return response.json();
}

export async  function getSaveProfiles()
{
    const token = localStorage.getItem("token");

    const response = await fetch("/api/users/saved", {
        headers:{
            Authorization: `Bearer ${token}`
        }
    });

    if(!response.ok)
        throw new Error("Failled data Saveprofiles");
    return response.json();
}

export async function getPendings()
{
    const token = localStorage.getItem("token");

    const response = await fetch("/api/friends/requests/sent",{
        headers :{
            Authorization:  `Bearer ${token}`
        }
    });

    if(!response.ok)
        throw new Error("Failed to load pending requests");
    return response.json();
}

export async function deleteUser(id) 
{
    const token = localStorage.getItem("token");
    const response = await fetch(`/api/users/${id}`, 
        {
            headers:{Authorization: `Bearer ${token}`}
        }
    );

    if(!response.ok)
        throw new Error("Failed to delete use"); 
}