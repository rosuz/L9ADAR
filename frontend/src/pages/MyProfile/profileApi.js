export async function getProfile(token)
{
  const response = await fetch("/api/users/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status === 401)
    throw new Error("Please sign in again to view your profile.");
  if (!response.ok)
    throw new Error("Could not load your profile. Please try again.");
  return response.json();
}

export async function updateProfile(token, changes)
{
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

export async function uploadHousingPhoto(token, photo)
{
  const form = new FormData();
  form.append("housingPhoto", photo);
  const response = await fetch("/api/users/me/housing-photo", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  return readSaveResponse(response, "Please sign in again to upload your housing photo.");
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
