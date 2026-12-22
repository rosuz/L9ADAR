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
