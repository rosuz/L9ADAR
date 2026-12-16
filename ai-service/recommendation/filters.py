def filter_candidates(
    user,
    candidates,
    blocked_ids=(),
    friend_ids=(),
    pending_ids=(),
    same_city=False
):
    excluded_ids = (
        set(blocked_ids)
        | set(friend_ids)
        | set(pending_ids)
    )

    excluded_ids.add(user["id"])

    filtered = []

    for candidate in candidates:

        if candidate["id"] in excluded_ids:
            continue

        if not candidate.get("preferences"):
            continue

        if same_city:
            if candidate.get("city") != user.get("city"):
                continue

        filtered.append(candidate)

    return filtered