import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { AppRoutes } from "./AppRoutes.jsx";
import { Header } from "./components/Header.jsx";
import Footer from "./components/Foter.jsx";
import { useAuth } from "./useAuth.js";


import { socket } from "./features/message/socket.js";

export function App()
{
  const location = useLocation();
  const { session, setSession, token, setupRequired, signIn, logOut } = useAuth();
  let member = null;
  
  

  const userID = session?.id;


  // la partie socket-client (que chaque clien une seul socket qui connecter par tous les pages)
  
  useEffect(() => {
    
    if(!userId || !token) // si session.id = undefined .. sa vedire ya pas de utilisateur 
        return;
    socket.auth = {token: token}
    socket.connect();

    return () => socket.disconnect();
  
  }, [userID, token])
  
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
        />
      </main>
      <Footer />
    </div>
  );
}
