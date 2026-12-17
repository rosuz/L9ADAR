def filter_candidates(
    user,
    candidates,
    friend_ids=(),
    pending_ids=(),
    rejected_ids=()
):
    excluded_ids = (
        set(friend_ids)
        | set(pending_ids)
        | set(rejected_ids)
    )

    excluded_ids.add(user["id"])

    filtered = []

    for candidate in candidates:

        if candidate["id"] in excluded_ids:
            continue

        if not candidate.get("preferences"):
            continue

        filtered.append(candidate)

    return filtered
