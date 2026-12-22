export const maxHousingPhotos = 3;

export async function getProfile(token, id)
{
  let url = "/api/users/me";

  if(id)
      url = `/api/users/${id}`;
  
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status === 401)
    throw new Error("Please sign in again to view your profile.");
  if (!response.ok)
    throw new Error("Could not load your profile. Please try again.");
  return response.json();
}

export async function updateProfile(token, changes, id)
{
  let url = "/api/users/me";
  
  if(id)
    url = `/api/users/${id}`;

  const response = await fetch("/api/users/me", {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  });
  return readSaveResponse(response, "Please sign in again to save your profile.");
}

export async function uploadProfilePhoto(token, photo)
{
  const form = new FormData();
  form.append("avatar", photo);
  const response = await fetch("/api/users/me/avatar", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  return readSaveResponse(response, "Please sign in again to upload your photo.");
}

export async function uploadHousingPhotos(token, photos)
{
  const form = new FormData();
  for (let i = 0; i < photos.length; i++)
  {
    form.append("housingPhoto", photos[i]);
  }
  const response = await fetch("/api/users/me/housing-photo", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  return readSaveResponse(response, "Please sign in again to upload your housing photos.");
}

export async function removeHousingPhotos(token, photos)
{
  const response = await fetch("/api/users/me/housing-photo", {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ photos }),
  });
  return readSaveResponse(response, "Please sign in again to remove your housing photos.");
}

async function readSaveResponse(response, expiredMessage)
{
  if (response.status === 401)
    throw new Error(expiredMessage);
  const user = await response.json();
  if (!response.ok)
  {
    const details = user.details;
    let message;
    if (Array.isArray(details) && details.length > 0)
    {
      message = details[0].message;
    }
    throw new Error(message || user.error);
  }
  return user;
}
