# Listing Removal — Frontend Handoff

## Objective

Remove frontend dependencies on `profile.listings` because listings are no
longer part of the roommate profile implementation.

## Main file

Update:

```text
frontend/src/pages/RommateProfils.jsx
```

## Remove listing-specific code

Delete the block that searches for an active listing:

```js
const listing = profile.listings.find((item) => {
  return item.available === true;
});
```

Remove the use of `listing.city` from the profile heading. Keep the heading
without a listing city.

Replace listing fields with profile housing fields:

```text
listing.price       -> profile.rent
listing.address     -> profile.neighborhood
listing.description -> profile.housingDescription
listing.city        -> profile.city
```

Examples:

```jsx
{profile.rent != null ? `${profile.rent} MAD` : "Not specified"}
```

```jsx
{profile.neighborhood || "Not specified"}
```

```jsx
{profile.housingDescription || "No description available"}
```

Change this status text:

```jsx
{profile.hasPlace ? "Has a place" : "No available listing"}
```

To:

```jsx
{profile.hasPlace ? "Has a place" : "Looking for a place"}
```

## Do not remove

Keep the housing profile fields:

- rent per person;
- available date;
- neighborhood;
- current residents;
- available spots;
- housing description;
- housing photos.

## Verification

Run:

```bash
rg "profile\\.listings|listing\\.price|listing\\.address|listing\\.description" frontend/src
```

The command should return no results.
