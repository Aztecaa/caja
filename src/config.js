const isDev = import.meta.env.MODE === "development";

export const VITE_API_URL = isDev
    ? "http://localhost:3000/api"
    : "https://caja-backend-jonas.onrender.com/api";

export const VITE_SOCKET_URL = isDev
    ? "http://localhost:3000"
    : "https://caja-backend-jonas.onrender.com";
