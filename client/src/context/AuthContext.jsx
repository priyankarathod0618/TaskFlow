
import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));

  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }

    api('/auth/me')
      .then(data => setUser(data.user))
      .catch(() => {
        localStorage.removeItem('tf_token');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function signIn(email, password) {
    const data = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });

    localStorage.setItem('tf_token', data.token);
    setUser(data.user);
  }

  async function signUp(name, email, password) {
    const data = await api('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password })
    });

    localStorage.setItem('tf_token', data.token);
    setUser(data.user);
  }

  async function reactivate(email, password) {
    const data = await api('/auth/reactivate', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });

    localStorage.setItem('tf_token', data.token);
    setUser(data.user);

    return data;
  }

  function signOut() {
    localStorage.removeItem('tf_token');
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signIn,
        signUp,
        reactivate,
        signOut
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
