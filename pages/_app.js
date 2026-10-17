// pages/_app.js
//
// Ponto de entrada do Next.js (Pages Router). Envolve toda a aplicação com
// o AuthProvider, então `useAuth()` fica disponível em qualquer página.

import Head from "next/head";
import "../styles/globals.css";
import { AuthProvider } from "../src/contexts/AuthContext";

export default function App({ Component, pageProps }) {
  return (
    <AuthProvider>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
        <link rel="icon" href="/logo-icon.png" type="image/png" />
        <title>EnemFlow</title>
      </Head>
      <Component {...pageProps} />
    </AuthProvider>
  );
}