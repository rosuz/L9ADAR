import Footer from "./components/Footer.jsx";
import { Header } from "./components/Header.jsx";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { AdminRoutes } from "./AdminRoutes.jsx";
import { AppRoutes } from "./AppRoutes.jsx";
import { useAuth } from "./useAuth.js";
import {
  getFriends,
  getFrindInvetation,
  sendFriendIvetation,
  acceptFrindIvetation,
  removeFriend,
  getPendings,
} from "./pages/Roommates/friendsApi.js";

import { socket } from "./pages/Message/socket.js";
import { getConversations } from "./pages/Message/messageApi.js";


export function App()
{
  const location = useLocation();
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
        const pendingIds = [];

        for (let i = 0; i < data.length; i++)
        {
            pendingIds.push(data[i].addresseeId);
        }

        setPendingRequests(pendingIds);
    }
    catch (error)
    {
        console.error(error);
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

  function handleFriendAccepted(data)
  {
      function updateNotifications(previous)
      {
          const notifications = [...previous, data];
          return notifications;
      }

      setAcceptNotifications(updateNotifications);

      loadFriends();
      loadPendings();
  }

  function handleOnlineUsers(users)
  {
    setOnlineUsers(users);
  }

  function handleUserStatus(data)
  {
      function updateUsers(previous)
      {
          const users = [];

          for (let i = 0; i < previous.length; i++)
          {
              if (previous[i] !== data.userId)
                  users.push(previous[i]);
          }

          if (data.online)
              users.push(data.userId);

          return users;
      }

      setOnlineUsers(updateUsers);
  }

  async function handleAddFriend(userId)
  {
    try
    {
        await sendFriendIvetation(userId);
        await loadPendings();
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
        await loadFriends();
        await loadFriendInvitations();
        await loadPendings();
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
      await removeFriend(userId);
      loadFriendInvitations();
    }
    catch (error)
    {
      console.log(error);
    }
  }

  useEffect(() => {
      if (isAdmin || !userID || !token)
          return;

      socket.on("online_users", handleOnlineUsers);
      socket.on("user_status", handleUserStatus);
      socket.on("friend_request", loadFriendInvitations);
      socket.on("friend_accepted", handleFriendAccepted);
      socket.on("receive_message", loadMessageNotifications);

      socket.auth = { token: token };
      socket.connect();

      return () => {
          socket.off("online_users", handleOnlineUsers);
          socket.off("user_status", handleUserStatus);
          socket.off("friend_request", loadFriendInvitations);
          socket.off("friend_accepted", handleFriendAccepted);
          socket.off("receive_message", loadMessageNotifications);

          socket.disconnect();
          setOnlineUsers([]);
      };

  }, [isAdmin, userID, token]);

  useEffect(() => {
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

    useEffect(() => {
      if (location.pathname === "/roommates" && !isAdmin && userID && token)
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
