import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { onboardingPaths } from "./onboarding.js";
import { LandingPage } from "./pages/LandingPage/LandingPage.jsx";
import { MyProfile } from "./pages/MyProfile/MyProfile.jsx";
import { PrivacyPolicy } from "./pages/PrivacyPolicy.jsx";
import { ProfileSetupPage } from "./pages/ProfileSetupPage/ProfileSetupPage.jsx";
import { SignInPage } from "./pages/SignInPage/SignInPage.jsx";
import { SignUpPage } from "./pages/SignUpPage/SignUpPage.jsx";
import { TermsOfService } from "./pages/TermsOfService.jsx";
import Messages from "./pages/Message.jsx";
import RoommateProfile from "./pages/RommateProfils.jsx";
import Roommates from "./pages/Rommates.jsx";

export function AppRoutes({
  session,
  token,
  setupRequired,
  signIn,
  onProfileSaved,
  onlineUsers,
  friends,
  friendRequests,
  pendingRequests,
  onAddFriend,
})
{
  function updateProfileSession(user)
  {
    onProfileSaved((current) =>
    {
      if (current && current.id === user.id)
      {
        return { ...current, ...user };
      }
      return current;
    });
  }

  let privateRoutes = (
    <Navigate
      to={onboardingPaths.login}
      replace
    />
  );

  if (session)
  {
    privateRoutes = <Outlet />;
  }

  let setupPage = privateRoutes;
  if (setupRequired)
  {
    setupPage = (
      <ProfileSetupPage
        token={token}
        onSaved={onProfileSaved}
      />
    );
  }
  else if (session)
  {
    setupPage = (
      <Navigate
        to={onboardingPaths.roommates}
        replace
      />
    );
  }

  let mainRoutes = <Outlet />;
  if (setupRequired)
  {
    mainRoutes = (
      <Navigate
        to={onboardingPaths.profileSetup}
        replace
      />
    );
  }

  let guestRoutes = <Outlet />;
  if (session)
  {
    guestRoutes = (
      <Navigate
        to={onboardingPaths.roommates}
        replace
      />
    );
  }

  let sessionId;
  if (session)
  {
    sessionId = session.id;
  }

  return (
    <Routes key={sessionId}>
      <Route
        path="/privacy"
        element={<PrivacyPolicy />}
      />
      <Route
        path="/terms"
        element={<TermsOfService />}
      />
      <Route
        path={onboardingPaths.profileSetup}
        element={setupPage}
      />
      <Route element={mainRoutes}>
        <Route
          path="/"
          element={<LandingPage />}
        />
        <Route element={privateRoutes}>
          <Route
            path={onboardingPaths.roommates}
            element={
              <Roommates
                friends={friends}
                friendRequests={friendRequests}
                pendingRequests={pendingRequests}
                onAddFriend={onAddFriend}
              />
            }
          />
          <Route
            path="/rommates"
            element={
              <Roommates
                friends={friends}
                friendRequests={friendRequests}
                pendingRequests={pendingRequests}
                onAddFriend={onAddFriend}
              />
            }
          />
          <Route
            path="/roommates/:id"
            element={
              <RoommateProfile
                friends={friends}
                friendRequests={friendRequests}
                pendingRequests={pendingRequests}
                onAddFriend={onAddFriend}
              />
            }
          />

          <Route
            path="/message"
            element={<Messages onlineUsers={onlineUsers} />}
          />
          <Route
            path={onboardingPaths.myProfile}
            element={
              <MyProfile
                session={session}
                onProfileSaved={updateProfileSession}
              />
            }
          />
          <Route
            path={onboardingPaths.admin}
            element={
              <Navigate
                to="/"
                replace
              />
            }
          />
        </Route>
        <Route element={guestRoutes}>
          <Route
            path={onboardingPaths.login}
            element={<SignInPage onSignIn={signIn} />}
          />
          <Route
            path={onboardingPaths.signup}
            element={<SignUpPage onSignIn={signIn} />}
          />
        </Route>
        <Route
          path="*"
          element={
            <Navigate
              to="/"
              replace
            />
          }
        />
      </Route>
    </Routes>
  );
}
