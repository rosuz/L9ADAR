# Profile Fields — Frontend Handoff

This document describes backend changes that the frontend team must integrate. No frontend code was changed by the backend implementation.

## Room type

The backend now accepts and returns:

```text
roomType
```

Allowed values:

- `Private room`
- `Shared room`
- `null` when not selected

Example update payload:

```json
{
  "roomType": "Private room"
}
```

Send `null` or omit the field to leave it unset.

## Housing photo: one photo only

`housingPhoto` is now a nullable string, not an array.

Response examples:

```json
{
  "housingPhoto": "/media/housing/housing-user-id-1234567890.jpg"
}
```

or:

```json
{
  "housingPhoto": null
}
```

Frontend requirements:

- Use a single-file input; do not use `multiple`.
- Upload with form field name `housingPhoto`.
- Upload endpoint:

```text
POST /api/users/me/housing-photo
```

- Upload only one file per request.
- Existing additional photos are intentionally removed during migration; the first existing photo is retained.
- Display `housingPhoto` directly as an image URL, not with array indexing or `.map()`.

## Housing description

Use the backend field name exactly:

```text
housingDescription
```

Do not send `description`; it is not an accepted profile field.

## Rent and availability

For profiles with `hasPlace: true`, the backend accepts:

```json
{
  "rent": 2500,
  "availableFrom": "2027-01-01"
}
```

Both fields are nullable.

## Profile setup avatar

The setup page can upload a selected avatar through:

```text
POST /api/users/me/avatar
```

Use the multipart form field name `avatar`.

## Backend validation behavior

- Unknown profile fields are rejected.
- `roomType` must be `Private room` or `Shared room`.
- `housingPhoto` is managed only through the dedicated upload endpoint.
- `rent` and `availableFrom` are stored as profile fields and returned in profile responses.

## Verification

The frontend should verify that:

- `/api/users/me` returns `roomType` as a string or `null`.
- `/api/users/me` returns `housingPhoto` as a string or `null`.
- `/api/friends` returns the same single-string `housingPhoto` shape.
- No frontend code expects `housingPhoto` to be an array.
