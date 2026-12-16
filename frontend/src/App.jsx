import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { AppRoutes } from "./AppRoutes.jsx";
import { Header } from "./components/Header.jsx";
import Footer from "./components/Foter.jsx";
import { useAuth } from "./useAuth.js";
import { getFriends, getFrindInvetation, sendFriendIvetation, acceptFrindIvetation, deleleFiend } from "./features/friends/api.js";

import { socket } from "./features/message/socket.js";
import { AwardIcon } from "lucide-react";

export function App()
{
  const location = useLocation();
  const { session, setSession, token, setupRequired, signIn, logOut } = useAuth();
  let member = null;
  
  const userID = session?.id;
  
  
  const [onlineUsers, setOnlineusers] = useState([]);
  
  // Partie Friends, gerer states.. 

  const [friends, setFriends] = useState([]);
  const [friendInvitations, setFriendsInvetations] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);

  async function loadFriends()
  {
    try{
      const data = await getFriends();
      setFriends(data);
    }
    catch
    {
      console.log(console.error());  
    }
  }

  async function loadFriendInveations() 
  {
    try{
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

  function hanlerFriendAccepted()
  {
      loadFriends();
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
    
    if(!userID || !token) // si session.id = undefined .. sa vedire ya pas de utilisateur 
      return;
    

    socket.on("online_users", handleOnlineUsers);
    socket.on("user_status", handlerUserstatus);
    socket.on("friend_request", handlerFriendIvetation);
    socket.on("friend_accepted", hanlerFriendAccepted);

    socket.auth = {token: token}
    socket.connect();
    
    return () => {
      
      socket.off("online_users", handleOnlineUsers);
      socket.off("user_status", handlerUserstatus)
      socket.off("friend_request", handlerFriendIvetation);
      socket.off("friend_accepted", hanlerFriendAccepted);

      socket.disconnect();
      setOnlineusers([]);
      }
  
  }, [userID, token])
  

  useEffect(() => {
      if (!userID || !token)
      {
          setFriends([]);
          setFriendsInvetations([]);
          setPendingRequests([]);
          return;
      }

      loadFriends();
      loadFriendInveations();

  }, [userID, token]);

  if (session)
  {
    member = { name: session.name, email: session.email };
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <Header member={member} onLogOut={logOut} setupRequired={setupRequired} />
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
