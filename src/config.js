const isDev = import.meta.env.MODE === "development";

export const API_URL = isDev
    ? "http://localhost:3000/api"  // lo que uses en local
    : "https://caja-backend-jonas.onrender.com/api";