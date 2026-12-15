import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";

const SessionContext = createContext(null);

// Who is signed in, as far as the server's sign-in cookie says. Scripts can't read that cookie,
// so the app asks the server once when it starts.
export const SessionProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .me()
      .then(setUser, () => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  // For when the server says the session is over, such as after a guest's copy is deleted
  const expire = useCallback(() => setUser(null), []);

  const value = useMemo(
    () => ({
      user,
      loading,
      expire,
      signIn: async (email, password) => setUser(await api.signIn(email, password)),
      signUp: async (details) => setUser(await api.signUp(details)),
      guest: async (role) => setUser(await api.guest(role)),
      // details: { businessName, email, phone }, after a first sign-in with Google, X or GitHub
      completeExternal: async (details) => setUser(await api.completeExternal(details)),
      // details: { email, token, password }, from an invite link
      join: async (details) => setUser(await api.join(details)),
      // details: { email, token, password }, from an emailed reset link
      resetPassword: async (details) => setUser(await api.resetPassword(details)),
      signOut: async () => {
        try {
          await api.signOut();
        } finally {
          setUser(null);
        }
      },
    }),
    [user, loading, expire],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
};

export const useSession = () => useContext(SessionContext);

// Signs out on the server, then goes to the sign-in page
export const useLogOut = () => {
  const { signOut } = useSession();
  const navigate = useNavigate();
  return async () => {
    await signOut();
    navigate("/signin", { replace: true });
  };
};
