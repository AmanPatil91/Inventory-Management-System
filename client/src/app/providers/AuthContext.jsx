import React from 'react';

const AuthContext = React.createContext(null);

export const AuthProvider = ({ children }) => {
  return <AuthContext.Provider value={{ isAuthenticated: true, user: null }}>{children}</AuthContext.Provider>;
};

export default AuthContext;
