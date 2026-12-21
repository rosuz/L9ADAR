# Profile Fields — Frontend Handoff

## Avatar fallback

The backend has no default avatar or avatar SVG fallback. When no uploaded avatar exists, API responses contain:

```json
{
  "avatar": null
}
```

The frontend should render its existing `UserRound` icon through `ProfileAvatar.jsx`. Do not request `/media/default-avatar.png`.


## Authentication note

Google OAuth has been removed from the backend. Supported auth endpoints are password signup, password login, and authenticated logout:

- `POST /api/auth/signup`
- `POST /api/auth/login`
- `POST /api/auth/logout`

The frontend must not use `/api/auth/google` or `/api/auth/google/callback`.


This document describes the backend profile contract. No frontend code was changed by this handoff.

## Room type

The backend accepts and returns:

```text
roomType
```

Allowed values:

- `Private room`
- `Shared room`
- `null`

Include `roomType` in profile setup/update payloads when the frontend control is selected:

```json
{
  "roomType": "Private room"
}
```

## Housing photos: maximum 3

`housingPhoto` is a string array, with an empty array when no photos exist:

```json
{
  "housingPhoto": [
    "/media/housing/housing-user-id-1234567890.jpg",
    "/media/housing/housing-user-id-1234567891.jpg"
  ]
}
```

Use this endpoint:

```text
POST /api/users/me/housing-photo
```

Multipart requirements:

- Form field: `housingPhoto`
- Add 1–3 files with the same field name.
- Uploading photos replaces the saved photo array.
- The backend stores a maximum of 3 URLs and rejects requests with no files.
- Frontend may enforce a 3-file limit, but should not expect the backend to append photos.

The frontend should map `housingPhoto` directly to an array and render each URL.

## Housing description

Use the backend field name exactly:

```text
housingDescription
```

Do not send `description`. It is not an accepted profile update field.

## Rent and availability

For profiles with `hasPlace: true`, send:

```json
{
  "rent": 2500,
  "availableFrom": "2027-01-01"
}
```

Both fields are nullable and are returned in self, public, and friend profile responses.

## Profile setup

The setup flow should send:

- `roomType` when selected
- `rent` and `availableFrom` for a housing offer
- `housingDescription` instead of `description`
- Up to 3 `housingPhoto` files through the dedicated upload endpoint

The setup avatar upload UI was removed by the frontend owner; no backend changes are required.

## Backend validation behavior

- Unknown profile fields are rejected.
- `roomType` must be `Private room` or `Shared room`.
- `housingPhoto` accepts 1–3 multipart files.
- Uploading a photo array replaces, rather than appends to, existing photos.
- `housingDescription`, `rent`, and `availableFrom` are stored and returned.

## Frontend compatibility summary

The fetched frontend already:

- Declares `maxHousingPhotos = 3`.
- Sends repeated `housingPhoto` multipart fields.
- Converts backend `housingPhoto` into `housingPhotos` for the profile page.
- Maps `housingPhoto.map(...)` in the detailed profile gallery.
- Sends `rent` and `availableFrom` in setup and profile edits.

Remaining frontend integrations:

- Send `roomType` from the setup form.
- Change the edit field from `description` to `housingDescription` and include it in profile changes.
