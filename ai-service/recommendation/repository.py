from .preprocessing import MAX_BUDGET, PREFERENCE_ENCODINGS


def read_preferences(row):
    preferences = {}

    for name in PREFERENCE_ENCODINGS:
        preferences[name] = row[name]

    return preferences


def to_profile(row):
    budget = row["budget"]

    if budget is not None and not 0 <= budget <= MAX_BUDGET:
        budget = None

    return {
        "id": row["id"],
        "budget": budget,
        "preferences": read_preferences(row)
    }


def get_user(connection, user_id):
    return connection.execute(
        """
        SELECT u."id", u."city", u."budget",
               p."cleanliness", p."sociability", p."atmosphere",
               p."smoking", p."guests", p."pets"
        FROM "User" u
        LEFT JOIN "LivingPreferences" p ON p."userId" = u."id"
        WHERE u."id" = %(user_id)s
        """,
        {"user_id": user_id}
    ).fetchone()


def get_candidates(connection, city):
    rows = connection.execute(
        """
        SELECT u."id", u."budget",
               p."cleanliness", p."sociability", p."atmosphere",
               p."smoking", p."guests", p."pets"
        FROM "User" u
        JOIN "LivingPreferences" p ON p."userId" = u."id"
        WHERE LOWER(u."city") = LOWER(%(city)s)
        ORDER BY u."id"
        """,
        {"city": city}
    ).fetchall()

    candidates = []

    for row in rows:
        candidates.append(to_profile(row))

    return candidates


def get_friendships(connection, user_id):
    rows = connection.execute(
        """
        SELECT "requesterId", "addresseeId", "status"
        FROM "Friendship"
        WHERE "requesterId" = %(user_id)s OR "addresseeId" = %(user_id)s
        """,
        {"user_id": user_id}
    ).fetchall()

    friend_ids = []
    pending_ids = []

    for row in rows:
        if row["requesterId"] == user_id:
            other_id = row["addresseeId"]
        else:
            other_id = row["requesterId"]

        if row["status"] == "ACCEPTED":
            friend_ids.append(other_id)
        elif row["status"] == "PENDING":
            pending_ids.append(other_id)

    return friend_ids, pending_ids


def get_history(connection, user_id):
    rows = connection.execute(
        """
        SELECT u."id", actions.action, u."budget",
               p."cleanliness", p."sociability", p."atmosphere",
               p."smoking", p."guests", p."pets"
        FROM (
            SELECT "savedUserId" AS candidate_id, 'save_roommate' AS action
            FROM "SavedRoommate"
            WHERE "saverId" = %(user_id)s

            UNION

            SELECT "receiverId", 'message'
            FROM "Message"
            WHERE "senderId" = %(user_id)s

            UNION

            SELECT "addresseeId", 'friend_request'
            FROM "Friendship"
            WHERE "requesterId" = %(user_id)s

            UNION

            SELECT "requesterId", 'friend_accept'
            FROM "Friendship"
            WHERE "addresseeId" = %(user_id)s AND "status" = 'ACCEPTED'
        ) AS actions
        JOIN "User" u ON u."id" = actions.candidate_id
        JOIN "LivingPreferences" p ON p."userId" = u."id"
        ORDER BY u."id", actions.action
        """,
        {"user_id": user_id}
    ).fetchall()

    history = []
    items_by_id = {}

    for row in rows:
        candidate_id = row["id"]

        if candidate_id not in items_by_id:
            item = {"candidate": to_profile(row), "actions": []}
            items_by_id[candidate_id] = item
            history.append(item)

        items_by_id[candidate_id]["actions"].append(row["action"])

    return history


def get_public_profiles(connection, user_id, candidate_ids):
    rows = connection.execute(
        """
        SELECT u."id", u."name", u."avatar", u."role",
               u."age", u."city", u."profession", u."bio",
               u."languages", u."interests", u."university",
               u."hasPlace", u."budget", u."minBudget", u."moveInDate",
               p."cleanliness", p."sociability", p."atmosphere",
               p."smoking", p."guests", p."pets",
               EXISTS (
                   SELECT 1
                   FROM "SavedRoommate" s
                   WHERE s."saverId" = %(user_id)s
                     AND s."savedUserId" = u."id"
               ) AS saved
        FROM "User" u
        JOIN "LivingPreferences" p ON p."userId" = u."id"
        WHERE u."id" = ANY(%(candidate_ids)s)
        """,
        {"user_id": user_id, "candidate_ids": candidate_ids}
    ).fetchall()

    profiles = []

    for row in rows:
        move_in_date = row["moveInDate"]

        if move_in_date is not None:
            move_in_date = move_in_date.isoformat() + "T00:00:00.000Z"

        profiles.append({
            "id": row["id"],
            "name": row["name"],
            "avatar": row["avatar"],
            "role": row["role"],
            "age": row["age"],
            "city": row["city"],
            "profession": row["profession"],
            "bio": row["bio"],
            "languages": row["languages"],
            "interests": row["interests"],
            "university": row["university"],
            "hasPlace": row["hasPlace"],
            "budget": row["budget"],
            "minBudget": row["minBudget"],
            "moveInDate": move_in_date,
            "preferences": read_preferences(row),
            "saved": row["saved"]
        })

    return profiles
