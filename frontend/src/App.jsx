import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { AdminRoutes } from "./AdminRoutes.jsx";
import { AppRoutes } from "./AppRoutes.jsx";
import { Header } from "./components/Header.jsx";
import Footer from "./components/Foter.jsx";
import { useAuth } from "./useAuth.js";
import { getFriends, getFrindInvetation, sendFriendIvetation, acceptFrindIvetation, deleleFiend } from "./features/friends/api.js";

import { socket } from "./features/message/socket.js";
import { AwardIcon, FunctionSquare } from "lucide-react";
import { getConversations } from "./features/message/api.js";
import { getPendings } from "./features/message/api_admin";


export function App()
{
  const location = useLocation();
  const { session, setSession, token, isAdmin, setupRequired, signIn, logOut } = useAuth();
  let member = null;
  const userID = session?.id;

  const [onlineUsers, setOnlineusers] = useState([]);

  const [friends, setFriends] = useState([]);
  const [friendInvitations, setFriendsInvetations] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  
  // partie de recuperer norifications 
  const [acceptNotifications, setAcceptNotifications]  = useState([]);
  
  // partie message notification
  const [messageNotifications, setMessageNotifications] = useState([]);



  async function loadPendings() 
  {
      try
      {
        const data = await getPendings();
        const array_id_user = data.map((item) => item.addresseeId);
        setPendingRequests(array_id_user);
      }  
      catch(error)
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

        console.log("After filtering:", unreadMessages);

        setMessageNotifications(unreadMessages);
    }
    catch (error)
    {
        console.log(error);
    }
  }


  function handlerMessageNotification()
  {
      loadMessageNotifications();
  }

  function hanlerFriendAccepted(data)
  {
      setAcceptNotifications(previous => [...previous, data]);
      loadFriends();
      loadPendings();
  }

  async function loadFriends()
  {
    try{
      const data = await getFriends();
      setFriends(data);
    }
    catch(error)
    {
      console.log(error);  
    }
  }

  async function loadFriendInveations()
  {
      try {
          const data = await getFrindInvetation();
          setFriendsInvetations(data);
      }
      catch (error)
      {
          console.error(error);
      }
  }

  
  // deux functions handler events back en temp real (socket)

  function handlerFriendIvetation()
  {
      loadFriendInveations();
  }

  // function qui gerer event "online_user" qui vient au back
  function handleOnlineUsers(users)
  {
    setOnlineusers(users);
  }

  // function qui gerer event "user_status"
  function handlerUserstatus(data)
  {
      setOnlineusers((previous) => {
        if(data.online)
            return [...new Set([...previous, data.userId])];
          return previous.filter((id) => id !== data.userId);
      })
  }
  
  // fucntion qui gerer add , envoyer invitation

  async function handleAddFriend(userId)
  {
    try
    {
      await sendFriendIvetation(userId);
      setPendingRequests(previous => [...previous, userId]);
    }
    catch(error)
    {
      console.log(error);
    }
  }

  // partie accept inviatation , et ajouter nouvelle user sur list friends

  async function handleAcceptFriend(userId)
  {
      try {
          await acceptFrindIvetation(userId);
          loadFriends();
          loadFriendInveations();
      }
      catch (error) {
          console.log(error);
      }
  }

  // fucntion pour supprimer user ou invitations

  async function handleDeclineFriend(userId)
  {
      try {
          await deleleFiend(userId);
          loadFriendInveations();
      }
      catch (error) {
          console.log(error);
      }
  }



  // la partie socket-client (que chaque clien une seul socket qui connecter par tous les pages)

  useEffect(() => {
    
    if (isAdmin || !userID || !token)
      return;
    

    socket.on("online_users", handleOnlineUsers);
    socket.on("user_status", handlerUserstatus);
    socket.on("friend_request", handlerFriendIvetation);
    socket.on("friend_accepted", hanlerFriendAccepted);

    socket.on("receive_message", handlerMessageNotification)

    socket.auth = {token: token}
    socket.connect();
    
    return () => {
      
      socket.off("online_users", handleOnlineUsers);
      socket.off("user_status", handlerUserstatus)
      socket.off("friend_request", handlerFriendIvetation);
      socket.off("friend_accepted", hanlerFriendAccepted);
      socket.off("receive_message", handlerMessageNotification);

      socket.disconnect();
      setOnlineusers([]);
      }
  
  }, [isAdmin, userID, token])
  

  useEffect(() => {
      if (isAdmin || !userID || !token)
      {
          setFriends([]);
          setFriendsInvetations([]);
          setPendingRequests([]);
          setAcceptNotifications([]);
          setMessageNotifications([]);
          return;
      }

      loadFriends();
      loadFriendInveations();
      loadMessageNotifications();
      loadPendings();

  }, [isAdmin, userID, token]);

  if (session === undefined)
    return null;
  if (isAdmin)
  {
    return (
      <AdminRoutes onLogOut={logOut} />
    );
  }

  if (session)
  {
    member = { name: session.name, 
              email: session.email,
              id: session.id,};
  }

  console.log("Pending requests:", pendingRequests);
  return (
    <div className="flex min-h-dvh flex-col">
      <Header member={member} onLogOut={logOut} setupRequired={setupRequired}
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
