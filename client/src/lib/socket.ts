/**
 * EXPLICAÇÃO DIDÁTICA — client/src/lib/socket.ts
 * O que é: Conexão em tempo real (Socket.IO) com o servidor.
 * ⚠️ CUIDADO: origem fechada por segurança.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(window.location.origin, {
      path: "/socket.io",
      transports: ["websocket", "polling"],
    });
  }
  return socket;
}
