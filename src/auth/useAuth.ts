import { useContext } from "react";
import { AuthContext, AuthContextValue } from "./AuthProvider";

export type { AuthStatus, AuthUser } from "./auth-store";

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return context;
};

export default useAuth;
