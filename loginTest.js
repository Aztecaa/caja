// loginTest.js
import fetch from "node-fetch"; // si usás Node 18+, fetch ya viene incorporado
import dotenv from "dotenv";

dotenv.config();

// URL del backend en Render
const BASE_URL = process.env.VITE_API_URL || "https://caja-backend.onrender.com";

// Datos de prueba (pueden venir de tu .env también)
const loginData = {
  userName: process.env.USER1_USERNAME || "supervisor",
  password: process.env.USER1_PASSWORD || "1234",
};

async function testLogin() {
  try {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(loginData),
    });

    const data = await res.json();
    console.log("Status:", res.status);
    console.log("Response:", data);
  } catch (err) {
    console.error("Error al conectar con backend:", err.message);
  }
}

testLogin();
