import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { AdminRoutes } from "./AdminRoutes.jsx";
import { AppRoutes } from "./AppRoutes.jsx";
import { Header } from "./components/Header.jsx";
import Footer from "./components/Foter.jsx";
import { useAuth } from "./useAuth.js";
import {
  getFriends,
  getFrindInvetation,
  sendFriendIvetation,
  acceptFrindIvetation,
  deleleFiend,
} from "./features/friends/api.js";

import { socket } from "./features/message/socket.js";
import { getConversations } from "./features/message/api.js";
import { getPendings } from "./features/message/api_admin";


export function App()
{
  const location = useLocation();
  const previousPathname = useRef(location.pathname);
  const { session, setSession, token, isAdmin, setupRequired, signIn, logOut } = useAuth();
  let member = null;
  let userID;
  if (session)
  {
    userID = session.id;
  }

  const [onlineUsers, setOnlineUsers] = useState([]);

  const [friends, setFriends] = useState([]);
  const [friendInvitations, setFriendInvitations] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);

  const [acceptNotifications, setAcceptNotifications] = useState([]);

  const [messageNotifications, setMessageNotifications] = useState([]);

  async function loadPendings()
  {
    try
    {
      const data = await getPendings();
      setPendingRequests(data.map((item) => item.addresseeId));
    }
    catch (error)
    {
      console.log(error);
    }
  }

  async function loadMessageNotifications()
  {
    try
    {
      const data = await getConversations();
      const unreadMessages = [];

      for (let i = 0; i < data.length; i++)
      {
        if (data[i].unreadCount > 0)
        {
          unreadMessages.push(data[i]);
        }
      }

      setMessageNotifications(unreadMessages);
    }
    catch (error)
    {
      console.log(error);
    }
  }

  function handleFriendAccepted(data)
  {
    setAcceptNotifications((previous) => previous.concat([data]));
    loadFriends();
    loadPendings();
  }

  async function loadFriends()
  {
    try
    {
      const data = await getFriends();
      setFriends(data);
    }
    catch (error)
    {
      console.log(error);
    }
  }

  async function loadFriendInvitations()
  {
    try
    {
      const data = await getFrindInvetation();
      setFriendInvitations(data);
    }
    catch (error)
    {
      console.error(error);
    }
  }

  function handleOnlineUsers(users)
  {
    setOnlineUsers(users);
  }

  function handleUserStatus(data)
  {
    setOnlineUsers(function updateOnlineUsers(previous)
    {
      if (data.online)
      {
        const users = new Set(previous);
        users.add(data.userId);
        return Array.from(users);
      }
      return previous.filter((id) => id !== data.userId);
    });
  }

  async function handleAddFriend(userId)
  {
    try
    {
      await sendFriendIvetation(userId);
      setPendingRequests((previous) => previous.concat([userId]));
    }
    catch (error)
    {
      console.log(error);
    }
  }

  async function handleAcceptFriend(userId)
  {
    try
    {
      await acceptFrindIvetation(userId);
      loadFriends();
      loadFriendInvitations();
    }
    catch (error)
    {
      console.log(error);
    }
  }

  async function handleDeclineFriend(userId)
  {
    try
    {
      await deleleFiend(userId);
      loadFriendInvitations();
    }
    catch (error)
    {
      console.log(error);
    }
  }

  useEffect(function connectSocket()
  {
    if (isAdmin || !userID || !token)
    {
      return;
    }

    socket.on("online_users", handleOnlineUsers);
    socket.on("user_status", handleUserStatus);
    socket.on("friend_request", loadFriendInvitations);
    socket.on("friend_accepted", handleFriendAccepted);

    socket.on("receive_message", loadMessageNotifications);

    socket.auth = { token: token };
    socket.connect();

    return function disconnectSocket()
    {
      socket.off("online_users", handleOnlineUsers);
      socket.off("user_status", handleUserStatus);
      socket.off("friend_request", loadFriendInvitations);
      socket.off("friend_accepted", handleFriendAccepted);
      socket.off("receive_message", loadMessageNotifications);

      socket.disconnect();
      setOnlineUsers([]);
    };
  }, [isAdmin, userID, token]);

  useEffect(function loadAccountData()
  {
    if (isAdmin || !userID || !token)
    {
      setFriends([]);
      setFriendInvitations([]);
      setPendingRequests([]);
      setAcceptNotifications([]);
      setMessageNotifications([]);
      return;
    }

    loadFriends();
    loadFriendInvitations();
    loadMessageNotifications();
    loadPendings();
  }, [isAdmin, userID, token]);

  useEffect(function refreshFriendsOnProfileReturn()
  {
    const returnedFromProfile =
      previousPathname.current.startsWith("/roommates/") &&
      location.pathname === "/roommates";
    previousPathname.current = location.pathname;

    if (returnedFromProfile && !isAdmin && userID && token)
    {
      loadFriends();
    }
  }, [location.pathname, isAdmin, userID, token]);

  if (session === undefined)
  {
    return null;
  }
  if (isAdmin)
  {
    return <AdminRoutes onLogOut={logOut} />;
  }

  if (session)
  {
    member = { name: session.name, email: session.email, id: session.id };
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <Header
        member={member}
        onLogOut={logOut}
        setupRequired={setupRequired}
        friendInvitations={friendInvitations}
        onAcceptFriend={handleAcceptFriend}
        onDeclineFriend={handleDeclineFriend}
        acceptedNotifications={acceptNotifications}
        messageNotifications={messageNotifications}
      />
      <main className="flex flex-1 flex-col">
        <AppRoutes
          session={session}
          member={member}
          token={token}
          setupRequired={setupRequired}
          signIn={signIn}
          onProfileSaved={setSession}
          onlineUsers={onlineUsers}
          friends={friends}
          friendRequests={friendInvitations}
          pendingRequests={pendingRequests}
          onAddFriend={handleAddFriend}
        />
      </main>
      <Footer />
    </div>
  );
}
